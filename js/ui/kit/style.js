const loaded = new Map();
export function loadStyle(href) {
    const known = loaded.get(href);
    if (known)
        return known;
    const p = new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.addEventListener('load', () => resolve());
        link.addEventListener('error', () => resolve());
        document.head.append(link);
    });
    loaded.set(href, p);
    return p;
}
