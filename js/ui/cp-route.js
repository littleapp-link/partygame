export const CP_HASH = '#/p';
export const inCp = (hash) => /^#\/p(\/|$|\?)/.test(hash ?? '');
