// Inline SVG icon set (Fluent-style, 24px grid, currentColor stroke).
// Returning markup strings keeps the shell dependency-free.

const P: Record<string, string> = {
  logo: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17l3 3v8.5A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z"/><path d="M8 9.5h6M8 13h8"/>',
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9h5v-5h4v5h5v-9"/>',
  docs: '<path d="M7 3h7l4 4v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M13 3v5h5"/><path d="M9 13h6M9 16h6"/>',
  file: '<path d="M7 3h7l4 4v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M13 3v5h5"/>',
  activity: '<path d="M3 12h4l2.5 7 4-15L16 12h5"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16 5.6a3 3 0 0 1 0 5.6M16.5 13.5a5.5 5.5 0 0 1 4 5.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.4 2.4 0 1 1 3.4 2.2c-.8.4-1 .8-1 1.6"/><path d="M12 17h.01"/>',
  share: '<circle cx="18" cy="6" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M8.3 10.8 15.7 7.2M8.3 13.2l7.4 3.6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.5M4 5v3.5h3.5"/><path d="M4 13a8 8 0 0 0 14.3 4.5M20 19v-3.5h-3.5"/>',
  edit: '<path d="M4 20h4L19 9a2 2 0 0 0-3-3L5 17z"/><path d="M14.5 6.5 17.5 9.5"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 4l.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6z"/>',
  link: '<path d="M9.5 14.5 14.5 9.5"/><path d="M8 12 6 14a3.5 3.5 0 0 0 5 5l2-2"/><path d="M16 12l2-2a3.5 3.5 0 0 0-5-5l-2 2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  check: '<path d="M5 12.5 10 17.5 19 7"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  rocket: '<path d="M12 3c3.5 1.5 5.5 4.5 5.5 8 0 1.6-.4 3-1 4l-4.5 2-4.5-2c-.6-1-1-2.4-1-4 0-3.5 2-6.5 5.5-8z"/><circle cx="12" cy="9.5" r="1.8"/><path d="M8 17c-2 .5-3 2-3 4 2 0 3.5-1 4-3M16 17c2 .5 3 2 3 4-2 0-3.5-1-4-3"/>',
  disk: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v5h7V4"/><rect x="9" y="13" width="6" height="5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18"/>',
  bot: '<rect x="5" y="8" width="14" height="11" rx="2.5"/><path d="M12 5v3M9 13h.01M15 13h.01M9.5 16h5"/><path d="M3 12v3M21 12v3"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>',
  hash: '<path d="M9 3 7 21M17 3l-2 18M4 8h16M3 16h16"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};

export function icon(name: keyof typeof P | string, size = 20): string {
  const body = P[name] ?? P.file;
  return (
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" ` +
    `stroke="currentColor" stroke-width="1.7" stroke-linecap="round" ` +
    `stroke-linejoin="round" aria-hidden="true">${body}</svg>`
  );
}
