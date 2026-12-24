const eyes = '<circle cx="19" cy="28" r="1.6" fill="currentColor" stroke="none"/><circle cx="29" cy="28" r="1.6" fill="currentColor" stroke="none"/>';
const nose = '<path d="M22 32h4l-2 2.4z" fill="currentColor" stroke="none"/>';
export const ANIMALS = [
    { id: 'bunny', en: 'Bunny', zh: '小兔', art: `<ellipse cx="17" cy="11" rx="3.6" ry="8.5"/><ellipse cx="31" cy="11" rx="3.6" ry="8.5"/><circle cx="24" cy="30" r="12.5"/>${eyes}${nose}` },
    { id: 'bear', en: 'Bear', zh: '小熊', art: `<circle cx="12" cy="16" r="5"/><circle cx="36" cy="16" r="5"/><circle cx="24" cy="27" r="14"/><ellipse cx="24" cy="32" rx="5.5" ry="4"/>${eyes.replace(/cy="28"/g, 'cy="25"')}<path d="M22 30.5h4l-2 2z" fill="currentColor" stroke="none"/>` },
    { id: 'kitty', en: 'Kitty', zh: '小貓', art: `<path d="M11 22L13 6l10 8M37 22L35 6l-10 8"/><circle cx="24" cy="29" r="13"/>${eyes}${nose}<path d="M9 28l8 1M9 33l8-1M39 28l-8 1M39 33l-8-1"/>` },
    { id: 'fox', en: 'Fox', zh: '小狐狸', art: `<path d="M8 8l11 8h10l11-8-2 22-14 11-14-11z"/>${eyes}<path d="M21 34h6l-3 3z" fill="currentColor" stroke="none"/>` },
    { id: 'panda', en: 'Panda', zh: '熊貓', art: `<circle cx="12" cy="16" r="5" fill="currentColor"/><circle cx="36" cy="16" r="5" fill="currentColor"/><circle cx="24" cy="27" r="14"/><ellipse cx="18" cy="26" rx="3.6" ry="4.6" fill="currentColor" transform="rotate(20 18 26)"/><ellipse cx="30" cy="26" rx="3.6" ry="4.6" fill="currentColor" transform="rotate(-20 30 26)"/>${nose}` },
    { id: 'froggy', en: 'Froggy', zh: '小青蛙', art: '<circle cx="15" cy="15" r="6"/><circle cx="33" cy="15" r="6"/><circle cx="15" cy="15" r="1.8" fill="currentColor" stroke="none"/><circle cx="33" cy="15" r="1.8" fill="currentColor" stroke="none"/><path d="M8 30c0-8 8-12 16-12s16 4 16 12-8 11-16 11-16-3-16-11z"/><path d="M15 33c5 4 13 4 18 0"/>' },
];
export const animalByName = (name) => ANIMALS.find((a) => a.en === name || a.zh === name);
export const animalName = (a) => a.en;
