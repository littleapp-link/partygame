/**
 * Party Game room relay (PG-06 v0.1, PG-11 v0.2). Game-agnostic: stores opaque JSON, never interprets it.
 * Host-authoritative: only the host token writes public/private/snapshot. Players write intents to the inbox.
 * Protocol: docs/BACKEND_PROTOCOL.md. Deploy as a Web app bound to a Google Sheet (Execute as: Me, Access: Anyone).
 *
 * Storage v0.1: one row per room in the "Rooms" tab, room JSON chunked over cells (see sheetDb).
 * Swappable behind the `db` interface (getRoom/putRoom/deleteRoom/listRooms/withLock) after the PG-04 spike.
 *
 * Updating: after pasting a new version of this file, use Deploy > Manage deployments > Edit (pencil) >
 * Version: New version > Deploy, so the /exec URL stays the same. Rooms created by an older version keep working.
 * v0.2.0 (PG-11, D-020): claimHost (seated players only, snapshot resume when the host is gone), leave; room.hostId,
 * room.seats; host poll withSnapshot; PIN hashed here (SHA-256 of roomId:pin); per-player dedupe window;
 * hostWrite skips private blobs for players who left.
 * v0.3.0: saveLines, loadLines: a player's own text lines, one row each in the "Custom" tab (never expire).
 * v0.4.0: room.maxPlayers (createRoom / hostWrite, 2..12; join over it is ROOM_FULL); kick (host removes a player;
 *   that phone's token then gets REMOVED, it can rejoin by link while there is room).
 * v0.2.1: room.hostSeen (host presence = host-token polls + hostWrites only), seats [] clears; PIN lockout steps.
 */
var VERSION = '0.4.0';
var APP = 'partygame';
var LIMITS = {
  MAX_PLAYERS: 12,
  NAME_MAX: 24,
  GAME_MAX: 40,
  PAYLOAD_MAX: 30000,      // chars of JSON per public/private blob (host-written)
  INTENT_MAX: 2000,        // chars of JSON per player intent (game intents are tiny)
  ROOM_MAX: 380000,        // chars of JSON per whole room (chunk cells)
  INBOX_MAX: 100,          // pending intents per room
  RATE_COUNT: 20,          // intents per player ...
  RATE_WINDOW_MS: 10000,   // ... per window
  PRESENCE_MS: 5000,       // poll persists lastSeen (a Sheet write) at most this often per player
  TTL_MS: 6 * 3600 * 1000, // idle expiry
  MAX_ROOMS: 300,          // live rooms in this Sheet (anti-spam)
  PIN_FAILS: 10,           // wrong PIN attempts before a lockout ...
  PIN_LOCK_MS: [60000, 300000, 900000], // ... of this long: 1st, 2nd, 3rd and later lockouts
  CLIENT_ID_MAX: 40,
  HOST_TIMEOUT_MS: 150000, // a seated player may claimHost once the host has not been seen for this long
  DEDUPE_PER_PLAYER: 50,   // clientIds remembered per player for send idempotency
  PIN_MAX: 32,
  CHUNK: 40000,
  CHUNKS: 10,
  CODE_MIN: 8,             // sync code for saved lines
  CODE_MAX: 64,
  LISTS_MAX: 16,           // lists per save
  TOTAL_LINES_MAX: 800,    // lines per save, all lists together
  LINES_MAX: 100,          // lines per list
  LINE_MAX: 200,           // chars per line
  CODES_MAX: 20            // different sync codes in one Sheet (anti-spam: the URL travels in room links)
};

// ---------- entry points (Apps Script) ----------

function doPost(e) {
  var out;
  try {
    var body = JSON.parse(e.postData.contents);
    out = handle(body, { db: sheetDb(), now: Date.now(), clock: Date.now, uuid: function () { return Utilities.getUuid(); }, sha256: sha256Hex_ });
  } catch (err) {
    out = { ok: false, error: 'BAD_REQUEST' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, data: { app: APP, version: VERSION } }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to create the Rooms tab (also called lazily). Attach a time trigger to purgeExpired. */
function setup() {
  roomsSheet_();
}

function purgeExpired() {
  var db = sheetDb();
  try {
    db.withLock(function () { purgeExpired_(db, Date.now()); });
  } catch (e) { /* BUSY: the next trigger run will retry */ }
}

/** Deletes expired rooms using only the id/expiresAt columns (survives corrupt room cells). Returns rooms left. */
function purgeExpired_(db, now) {
  var rooms = db.listRooms();
  for (var i = rooms.length - 1; i >= 0; i--) {
    if (!(rooms[i].expiresAt >= now)) { db.deleteRoom(rooms[i].id); rooms.splice(i, 1); }
  }
  return rooms.length;
}

// ---------- request handling (pure over ctx: testable in Node) ----------

/** SHA-256 hex of a UTF-8 string (Apps Script). Tests inject ctx.sha256 instead. */
function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { var v = (b < 0 ? b + 256 : b).toString(16); return v.length === 1 ? '0' + v : v; }).join('');
}

/** The PIN arrives in plain text over TLS and is stored only as SHA-256(roomId + ':' + pin). */
function pinHash_(ctx, roomId, pin) {
  return (ctx.sha256 || sha256Hex_)(roomId + ':' + pin);
}

function fail_(code) { return { ok: false, error: code }; }
function ok_(data) { return { ok: true, data: data }; }

function handle(body, ctx) {
  if (!body || typeof body !== 'object' || typeof body.action !== 'string') return fail_('BAD_REQUEST');
  if (body.action === 'ping') return ok_({ app: APP, version: VERSION });
  var handlers = {
    createRoom: createRoom_, join: join_, poll: poll_, send: send_,
    hostWrite: hostWrite_, closeRoom: closeRoom_, claimHost: claimHost_, leave: leave_, kick: kick_,
    saveLines: saveLines_, loadLines: loadLines_
  };
  var fn = handlers[body.action];
  if (!fn || !Object.prototype.hasOwnProperty.call(handlers, body.action)) return fail_('UNKNOWN_ACTION');
  try {
    if (body.action === 'poll') {
      var fast = pollFast_(body, ctx);
      if (fast) return fast;
    }
    return ctx.db.withLock(function () {
      if (ctx.clock) ctx.now = ctx.clock(); // time is taken after the lock wait, not before
      return fn(body, ctx);
    });
  } catch (err) {
    if (err && err.code) return fail_(err.code);
    return fail_('SERVER_ERROR');
  }
}

function err_(code) { var e = new Error(code); e.code = code; return e; }

function str_(v, max, code) {
  if (typeof v !== 'string') throw err_(code || 'BAD_REQUEST');
  var s = v.trim();
  if (!s || s.length > max) throw err_(code || 'BAD_REQUEST');
  return s;
}

function jsonSize_(v) {
  var s = JSON.stringify(v === undefined ? null : v);
  return s.length;
}

function checkPayload_(v) {
  if (jsonSize_(v) > LIMITS.PAYLOAD_MAX) throw err_('PAYLOAD_TOO_LARGE');
}

function randomCode_(ctx, n) {
  var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var raw = ctx.uuid().replace(/-/g, '');
  var out = '';
  for (var i = 0; i < n; i++) out += alphabet.charAt(parseInt(raw.substr(i * 2, 2), 16) % alphabet.length);
  return out;
}

function loadRoom_(ctx, roomId) {
  if (typeof roomId !== 'string') throw err_('ROOM_NOT_FOUND');
  var room = ctx.db.getRoom(roomId);
  if (!room) throw err_('ROOM_NOT_FOUND');
  if (room.expiresAt < ctx.now) { ctx.db.deleteRoom(roomId); throw err_('ROOM_NOT_FOUND'); }
  return room;
}

function save_(ctx, room) {
  room.updatedAt = ctx.now;
  room.expiresAt = ctx.now + LIMITS.TTL_MS;
  ctx.db.putRoom(room);
}

function findByToken_(room, token) {
  if (typeof token !== 'string' || !token) return null;
  for (var i = 0; i < room.players.length; i++) if (room.players[i].token === token) return room.players[i];
  return null;
}

/** Optional room size limit set by the host (a number only: Code.gs knows nothing of the game). */
function maxPlayers_(v) {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'number' || v !== Math.floor(v) || v < 2 || v > LIMITS.MAX_PLAYERS) throw err_('BAD_REQUEST');
  return v;
}

/** A token the host removed: polls and rejoins with it get REMOVED (the phone shows "removed by the host"). */
function wasKicked_(room, token) {
  return typeof token === 'string' && !!token && Array.isArray(room.kicked) && room.kicked.indexOf(token) >= 0;
}

function requireHost_(room, token) {
  if (typeof token !== 'string' || !token || token !== room.hostToken) throw err_('NOT_HOST');
}

/**
 * When the host was last present: host-token polls and hostWrites only (room.hostSeen), so the host's device
 * polling with its player token does not count. Rooms without hostSeen fall back to the host row's lastSeen.
 */
function hostSeen_(room) {
  if (typeof room.hostSeen === 'number') return room.hostSeen;
  var h = hostPlayer_(room);
  return h ? h.lastSeen : 0;
}

/** The host's player row (rooms from v0.1 have no hostId: the host is p1). Null after the host left. */
function hostId_(room) { return typeof room.hostId === 'string' ? room.hostId : 'p1'; }
function hostPlayer_(room) {
  var id = hostId_(room);
  for (var i = 0; i < room.players.length; i++) if (room.players[i].id === id) return room.players[i];
  return null;
}

/**
 * Lock-free poll for the common "nothing changed" case. A room row is written in one setValues call,
 * so an unlocked read sees a complete old or new room. Anything else (changes, stale presence,
 * expiry, bad tokens) falls through to the locked path.
 */
function pollFast_(body, ctx) {
  try {
    var room = typeof body.roomId === 'string' ? ctx.db.getRoom(body.roomId) : null;
    if (!room || room.expiresAt < ctx.now) return null;
    var isHost = typeof body.token === 'string' && body.token === room.hostToken;
    var player = isHost ? hostPlayer_(room) : findByToken_(room, body.token);
    if (!player || ctx.now - player.lastSeen > LIMITS.PRESENCE_MS) return null;
    if (isHost && ctx.now - hostSeen_(room) > LIMITS.PRESENCE_MS) return null;
    if (room.version !== body.sinceVersion) return null;
    var sinceSeq = typeof body.sinceSeq === 'number' ? body.sinceSeq : 0;
    if (isHost && room.inbox.some(function (m) { return m.seq > sinceSeq; })) return null;
    return ok_({ version: room.version });
  } catch (e) {
    return null;
  }
}

function createRoom_(body, ctx) {
  var name = str_(body.name, LIMITS.NAME_MAX, 'BAD_NAME');
  var game = str_(body.game, LIMITS.GAME_MAX, 'BAD_REQUEST');
  var pin = null;
  if (body.pin !== undefined && body.pin !== null && body.pin !== '') pin = str_(body.pin, LIMITS.PIN_MAX, 'BAD_REQUEST');
  if (purgeExpired_(ctx.db, ctx.now) >= LIMITS.MAX_ROOMS) throw err_('TOO_MANY_ROOMS');
  var roomId = randomCode_(ctx, 5);
  for (var tries = 0; ctx.db.getRoom(roomId) && tries < 5; tries++) roomId = randomCode_(ctx, 5);
  if (ctx.db.getRoom(roomId)) throw err_('SERVER_ERROR');
  var pinHash = pin === null ? null : pinHash_(ctx, roomId, pin);
  var hostPlayer = { id: 'p1', name: name, token: ctx.uuid(), joinedAt: ctx.now, lastSeen: ctx.now };
  var room = {
    id: roomId, hostToken: ctx.uuid(), joinToken: ctx.uuid(), pinHash: pinHash, game: game, hostId: 'p1', hostSeen: ctx.now,
    version: 0, public: null, snapshot: null, private: {}, players: [hostPlayer],
    inbox: [], nextSeq: 1, nextPlayer: 2, seats: null, createdAt: ctx.now, maxPlayers: maxPlayers_(body.maxPlayers)
  };
  save_(ctx, room);
  return ok_({ roomId: roomId, joinToken: room.joinToken, hostToken: room.hostToken, playerId: 'p1', playerToken: hostPlayer.token });
}

function join_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  // Rejoin with an existing player token.
  var existing = findByToken_(room, body.playerToken);
  if (existing) {
    existing.lastSeen = ctx.now;
    save_(ctx, room);
    return ok_({ playerId: existing.id, playerToken: existing.token });
  }
  if (body.joinToken !== room.joinToken) throw err_('BAD_JOIN_TOKEN');
  if (room.pinHash) {
    if (room.pinLockUntil && room.pinLockUntil > ctx.now) throw err_('PIN_LOCKED');
    if (typeof body.pin !== 'string' || !body.pin) throw err_('PIN_REQUIRED');
    if (body.pin.length > LIMITS.PIN_MAX || pinHash_(ctx, room.id, body.pin.trim()) !== room.pinHash) {
      room.pinFails = (room.pinFails || 0) + 1;
      if (room.pinFails >= LIMITS.PIN_FAILS) {
        var locks = room.pinLocks || 0;
        room.pinFails = 0;
        room.pinLockUntil = ctx.now + LIMITS.PIN_LOCK_MS[Math.min(locks, LIMITS.PIN_LOCK_MS.length - 1)];
        room.pinLocks = locks + 1;
      }
      ctx.db.putRoom(room); // persist the failure count, but wrong PINs must not keep an idle room alive (no save_)
      throw err_('PIN_WRONG');
    }
    room.pinFails = 0;
    room.pinLocks = 0;
  }
  var name = str_(body.name, LIMITS.NAME_MAX, 'BAD_NAME');
  if (room.players.length >= (room.maxPlayers || LIMITS.MAX_PLAYERS)) throw err_('ROOM_FULL');
  if (wasKicked_(room, body.playerToken)) room.kicked = room.kicked.filter(function (t) { return t !== body.playerToken; }); // rejoins as new
  var player = { id: 'p' + room.nextPlayer, name: name, token: ctx.uuid(), joinedAt: ctx.now, lastSeen: ctx.now };
  room.nextPlayer += 1;
  room.players.push(player);
  room.version += 1;
  save_(ctx, room);
  return ok_({ playerId: player.id, playerToken: player.token });
}

function poll_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  var isHost = typeof body.token === 'string' && body.token === room.hostToken;
  var player = isHost ? hostPlayer_(room) : findByToken_(room, body.token);
  if (!player && wasKicked_(room, body.token)) throw err_('REMOVED');
  if (!player) throw err_('BAD_TOKEN');
  // Presence only: never bumps version, and is only persisted when stale (saves Sheet writes).
  var stale = ctx.now - player.lastSeen > LIMITS.PRESENCE_MS;
  if (stale) player.lastSeen = ctx.now;
  if (isHost && ctx.now - hostSeen_(room) > LIMITS.PRESENCE_MS) { room.hostSeen = ctx.now; stale = true; }
  var sinceVersion = typeof body.sinceVersion === 'number' ? body.sinceVersion : -1;
  var sinceSeq = typeof body.sinceSeq === 'number' ? body.sinceSeq : 0;
  var newInbox = isHost ? room.inbox.filter(function (m) { return m.seq > sinceSeq; }) : [];
  var changed = room.version !== sinceVersion;
  if (stale) save_(ctx, room);
  if (!changed && newInbox.length === 0) return ok_({ version: room.version });
  var out = {
    version: room.version,
    public: room.public,
    private: Object.prototype.hasOwnProperty.call(room.private, player.id) ? room.private[player.id] : null,
    players: room.players.map(function (p) { return { id: p.id, name: p.name, lastSeen: p.lastSeen }; }),
    game: room.game,
    hostId: room.hostGone ? null : hostId_(room)
  };
  if (isHost && body.withSnapshot === true) out.snapshot = room.snapshot; // host page reload: resume from its own snapshot
  if (isHost) out.inbox = newInbox.map(function (m) { return { seq: m.seq, playerId: m.playerId, intent: m.intent, clientId: m.clientId }; });
  return ok_(out);
}

function send_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  var player = findByToken_(room, body.token);
  if (!player) throw err_('BAD_TOKEN');
  var clientId = str_(body.clientId, LIMITS.CLIENT_ID_MAX, 'BAD_REQUEST');
  if (jsonSize_(body.intent) > LIMITS.INTENT_MAX) throw err_('PAYLOAD_TOO_LARGE');
  // Dedupe window per player (so one chatty player cannot push another's retries out of it).
  var recent = player.recent || (player.recent = {});
  var rkey = 'c:' + clientId; // prefixed: a clientId like "__proto__" must stay an ordinary key
  if (Object.prototype.hasOwnProperty.call(recent, rkey)) return ok_({ seq: recent[rkey], duplicate: true });
  var legacy = room.recent && room.recent[player.id + ':' + clientId]; // v0.1 rooms
  if (typeof legacy === 'number') return ok_({ seq: legacy, duplicate: true });
  // per-player rate limit over a sliding window (kept on the player, so host acks don't reset it)
  var since = ctx.now - LIMITS.RATE_WINDOW_MS;
  var times = (player.sendTimes || []).filter(function (t) { return t > since; });
  if (times.length >= LIMITS.RATE_COUNT) throw err_('RATE_LIMITED');
  times.push(ctx.now);
  player.sendTimes = times;
  if (room.inbox.length >= LIMITS.INBOX_MAX) throw err_('INBOX_FULL');
  var seq = room.nextSeq;
  room.nextSeq += 1;
  room.inbox.push({ seq: seq, playerId: player.id, intent: body.intent === undefined ? null : body.intent, clientId: clientId, createdAt: ctx.now });
  recent[rkey] = seq;
  var keys = Object.keys(recent);
  if (keys.length > LIMITS.DEDUPE_PER_PLAYER) keys.slice(0, keys.length - LIMITS.DEDUPE_PER_PLAYER).forEach(function (k) { delete recent[k]; });
  player.lastSeen = ctx.now;
  if (jsonSize_(room) > LIMITS.ROOM_MAX) throw err_('PAYLOAD_TOO_LARGE'); // never save an over-size room
  save_(ctx, room);
  return ok_({ seq: seq });
}

function hostWrite_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  requireHost_(room, body.hostToken);
  checkPayload_(body.public);
  checkPayload_(body.snapshot);
  var isMember = function (pid) { return room.players.some(function (p) { return p.id === pid; }); };
  var priv = body.private;
  if (priv !== undefined && priv !== null) {
    if (typeof priv !== 'object' || Array.isArray(priv)) throw err_('BAD_REQUEST');
    // Blobs for unknown ids (a player left while the host was writing) are skipped, not stored.
    Object.keys(priv).forEach(function (pid) { if (isMember(pid)) checkPayload_(priv[pid]); });
  }
  var seats;
  if (body.seats !== undefined && body.seats !== null) {
    if (!Array.isArray(body.seats) || body.seats.length > LIMITS.MAX_PLAYERS) throw err_('BAD_REQUEST');
    // ids not in the room (left meanwhile) are ignored, like private blobs; non-strings are a bad request
    body.seats.forEach(function (id) { if (typeof id !== 'string') throw err_('BAD_REQUEST'); });
    seats = body.seats.filter(function (id, i) { return isMember(id) && body.seats.indexOf(id) === i; });
  }
  if (body.public !== undefined) room.public = body.public;
  if (body.snapshot !== undefined) room.snapshot = body.snapshot; // null clears it (nothing to resume)
  if (priv) Object.keys(priv).forEach(function (pid) { if (isMember(pid)) room.private[pid] = priv[pid]; });
  if (seats) room.seats = seats.length ? seats : null; // [] clears: no game running, nobody is seated
  if (body.game !== undefined) room.game = str_(body.game, LIMITS.GAME_MAX, 'BAD_REQUEST');
  if (body.maxPlayers !== undefined) room.maxPlayers = maxPlayers_(body.maxPlayers);
  if (typeof body.ackSeq === 'number') room.inbox = room.inbox.filter(function (m) { return m.seq > body.ackSeq; });
  var hp = hostPlayer_(room);
  if (hp) hp.lastSeen = ctx.now;
  room.hostSeen = ctx.now; // writing is host presence too
  room.version += 1;
  if (jsonSize_(room) > LIMITS.ROOM_MAX) throw err_('PAYLOAD_TOO_LARGE');
  save_(ctx, room);
  return ok_({ version: room.version });
}

/**
 * PG-11: a player takes over as host when the host left or has not been seen for HOST_TIMEOUT_MS.
 * Once the host has written `seats` (game started), only seated players may claim (else NOT_SEATED).
 * Rotates the host token (the old host gets NOT_HOST from now on) and returns the last snapshot, so the
 * new host's device can resume the game. The snapshot is opaque and may hold the full game state:
 * the claimer's device can then read it (same trust as the original host, see the protocol doc).
 */
function claimHost_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  var player = findByToken_(room, body.token);
  if (!player) throw err_('BAD_TOKEN');
  // Only a player with a seat in the running game may take over (D-020): a late joiner must not get the snapshot.
  if (Array.isArray(room.seats) && room.seats.indexOf(player.id) < 0) throw err_('NOT_SEATED');
  var host = hostPlayer_(room);
  if (!room.hostGone) {
    // The host's own device may reclaim with its player token (lost host token) under the same timeout rule.
    if (host && ctx.now - hostSeen_(room) <= LIMITS.HOST_TIMEOUT_MS) throw err_('HOST_ACTIVE');
  }
  room.hostId = player.id;
  room.hostGone = false;
  room.hostToken = ctx.uuid();
  room.hostSeen = ctx.now;
  player.lastSeen = ctx.now;
  room.version += 1;
  save_(ctx, room);
  return ok_({ hostToken: room.hostToken, playerId: player.id, snapshot: room.snapshot, version: room.version });
}

/**
 * A player (player token) or the host (host token or host's player token) leaves the room for good.
 * The row and its private blob are removed and the token stops working. When the host leaves, the host
 * token is rotated away and any remaining player may claimHost at once. An empty room is deleted.
 */
function leave_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  var isHostToken = typeof body.token === 'string' && body.token === room.hostToken;
  var player = isHostToken ? hostPlayer_(room) : findByToken_(room, body.token);
  if (!player) throw err_('BAD_TOKEN');
  room.players = room.players.filter(function (p) { return p.id !== player.id; });
  delete room.private[player.id];
  if (player.id === hostId_(room) && !room.hostGone) {
    room.hostGone = true;
    room.hostToken = ctx.uuid(); // nobody holds this token
  }
  if (room.players.length === 0) { ctx.db.deleteRoom(room.id); return ok_({ left: true, closed: true }); }
  room.version += 1;
  save_(ctx, room);
  return ok_({ left: true });
}

/** Host only: remove another player (an old joiner, a phone that left without leaving). Never the host's own row. */
function kick_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  requireHost_(room, body.hostToken);
  var pid = str_(body.playerId, 16, 'BAD_REQUEST');
  if (pid === hostId_(room)) throw err_('BAD_REQUEST');
  var player = null;
  for (var i = 0; i < room.players.length; i++) if (room.players[i].id === pid) player = room.players[i];
  if (!player) return ok_({ kicked: false }); // already gone: nothing to do
  room.players = room.players.filter(function (p) { return p.id !== pid; });
  delete room.private[pid];
  room.inbox = room.inbox.filter(function (m) { return m.playerId !== pid; });
  room.kicked = (Array.isArray(room.kicked) ? room.kicked : []).concat([player.token]).slice(-LIMITS.MAX_PLAYERS);
  room.version += 1;
  save_(ctx, room);
  return ok_({ kicked: true });
}

function closeRoom_(body, ctx) {
  var room = loadRoom_(ctx, body.roomId);
  requireHost_(room, body.hostToken);
  ctx.db.deleteRoom(room.id);
  return ok_({ closed: true });
}

// ---------- saved lines (v0.3): opaque text lists, keyed by a hash of the player's sync code ----------

/** The backend URL travels in room links, so saved lines also need a code only their owner knows. */
function linesKey_(ctx, code) {
  var c = str_(code, LIMITS.CODE_MAX, 'BAD_REQUEST');
  if (c.length < LIMITS.CODE_MIN) throw err_('BAD_REQUEST');
  return (ctx.sha256 || sha256Hex_)('lines:' + c);
}

/** Replaces everything saved under this code with `lists` ({name: [line, ...]}). */
function saveLines_(body, ctx) {
  var key = linesKey_(ctx, body.code);
  var lists = body.lists;
  if (!lists || typeof lists !== 'object' || Array.isArray(lists)) throw err_('BAD_REQUEST');
  var names = Object.keys(lists);
  if (names.length > LIMITS.LISTS_MAX) throw err_('PAYLOAD_TOO_LARGE');
  var total = 0;
  var rows = [];
  names.forEach(function (name) {
    var lines = lists[name];
    if (!/^[a-z][a-z-]{0,29}$/.test(name) || !Array.isArray(lines)) throw err_('BAD_REQUEST');
    if (lines.length > LIMITS.LINES_MAX) throw err_('PAYLOAD_TOO_LARGE');
    total += lines.length;
    if (total > LIMITS.TOTAL_LINES_MAX) throw err_('PAYLOAD_TOO_LARGE');
    lines.forEach(function (line) { rows.push([name, str_(line, LIMITS.LINE_MAX, 'BAD_REQUEST')]); });
  });
  if (rows.length && ctx.db.otherCodes(key) >= LIMITS.CODES_MAX) throw err_('PAYLOAD_TOO_LARGE');
  ctx.db.putLines(key, rows);
  return ok_({ saved: rows.length });
}

function loadLines_(body, ctx) {
  var lists = {};
  ctx.db.getLines(linesKey_(ctx, body.code)).forEach(function (r) { (lists[r[0]] || (lists[r[0]] = [])).push(r[1]); });
  return ok_({ lists: lists });
}

// ---------- storage: Google Sheet (v0.1) ----------

function roomsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Rooms');
  if (!sh) {
    sh = ss.insertSheet('Rooms');
    sh.getRange(1, 1, 1, 2).setValues([['id', 'expiresAt']]);
  }
  return sh;
}

function chunk_(text) {
  var out = [];
  for (var i = 0; i < text.length; i += LIMITS.CHUNK) out.push(text.substr(i, LIMITS.CHUNK));
  if (out.length > LIMITS.CHUNKS) throw err_('PAYLOAD_TOO_LARGE');
  return out;
}

function sheetDb() {
  var sh = roomsSheet_();
  function rowOf(id) {
    var last = sh.getLastRow();
    if (last < 2) return -1;
    var ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
    return -1;
  }
  /** The "Custom" tab, created on first save: key, list, line. */
  function custom(create) {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tab = ss.getSheetByName('Custom');
    if (!tab && create) {
      tab = ss.insertSheet('Custom');
      tab.getRange(1, 1, 1, 3).setValues([['key', 'list', 'line']]);
    }
    return tab;
  }
  function savedRows() {
    var tab = custom(false);
    var last = tab ? tab.getLastRow() : 0;
    if (last < 2) return [];
    return tab.getRange(2, 1, last - 1, 3).getValues().map(function (x) { return [String(x[0]), String(x[1]), String(x[2])]; });
  }
  return {
    getLines: function (key) {
      return savedRows().filter(function (x) { return x[0] === key; }).map(function (x) { return [x[1], x[2]]; });
    },
    /** How many other sync codes have lines here. */
    otherCodes: function (key) {
      var seen = {};
      savedRows().forEach(function (x) { if (x[0] && x[0] !== key) seen[x[0]] = true; });
      return Object.keys(seen).length;
    },
    putLines: function (key, rows) {
      var tab = custom(true);
      var all = savedRows().filter(function (x) { return x[0] !== key; })
        .concat(rows.map(function (r) { return [key, r[0], r[1]]; }));
      var old = tab.getLastRow() - 1;
      // Write first, then clear what is left over, so a failed write does not empty the tab.
      if (all.length) {
        var short = all.length + 1 - tab.getMaxRows(); // a new tab has 1000 rows and getRange does not add more
        if (short > 0) tab.insertRowsAfter(tab.getMaxRows(), short);
        var range = tab.getRange(2, 1, all.length, 3);
        range.setNumberFormat('@'); // text: a line starting with "=" must never become a formula
        range.setValues(all);
      }
      if (old > all.length) tab.getRange(all.length + 2, 1, old - all.length, 3).clearContent();
    },
    withLock: function (fn) {
      var lock = LockService.getScriptLock();
      try { lock.waitLock(10000); } catch (e) { throw err_('BUSY'); }
      try { return fn(); } finally { lock.releaseLock(); }
    },
    getRoom: function (id) {
      var r = rowOf(id);
      if (r < 0) return null;
      var cells = sh.getRange(r, 3, 1, LIMITS.CHUNKS).getValues()[0];
      return JSON.parse(cells.join(''));  // throws on a corrupt row; callers treat that as SERVER_ERROR
    },
    putRoom: function (room) {
      var parts = chunk_(JSON.stringify(room));
      var row = [room.id, room.expiresAt];
      for (var i = 0; i < LIMITS.CHUNKS; i++) row.push(i < parts.length ? parts[i] : '');
      var r = rowOf(room.id);
      if (r < 0) r = Math.max(sh.getLastRow(), 1) + 1;
      var range = sh.getRange(r, 1, 1, row.length);
      range.setNumberFormat('@'); // text: stop Sheets turning ids into numbers or chunks starting with "=" into formulas
      range.setValues([row]);
    },
    deleteRoom: function (id) {
      var r = rowOf(id);
      if (r > 0) sh.deleteRow(r);
    },
    listRooms: function () {
      var last = sh.getLastRow();
      if (last < 2) return [];
      return sh.getRange(2, 1, last - 1, 2).getValues().map(function (x) { return { id: String(x[0]), expiresAt: Number(x[1]) }; });
    }
  };
}
