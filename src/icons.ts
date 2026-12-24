const paths: Record<string, string> = {
  language: '<path d="M2 5h12M8 2v3M12 5c-1 6-5 10-10 12M5 8c1.3 3 3.4 5 6 6.4M12 21l5-12 5 12M14 17h6"/>',
  map: '<path d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zM9 3v15.4M15 5.5V21"/>',
  camera:
    '<path d="M8.5 5.5 10 3.7h4l1.5 1.8H19a2.4 2.4 0 0 1 2.4 2.4v9A2.4 2.4 0 0 1 19 19.3H5a2.4 2.4 0 0 1-2.4-2.4v-9A2.4 2.4 0 0 1 5 5.5z"/><circle cx="12" cy="12.3" r="4.15"/><path d="M18.2 8h.2"/>',
  audio: '<path d="M3 9v6h4l5 4V5L7 9H3Zm12.5.1a4 4 0 0 1 0 5.8M18 6.4a7.9 7.9 0 0 1 0 11.2"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9H3Zm13.5 1 5 5m0-5-5 5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  play: '<path d="m8 5 11 7-11 7z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2.8" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  cross: '<path d="m6 6 12 12M6 18 18 6"/>',
  save: '<path d="M4 15v4.7h16V15M12 3v12m-4-4 4 4 4-4"/>',
  enter: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit: '<path d="M4 10h6V4m4 0v6h6m0 4h-6v6m-4 0v-6H4"/>',
  tick: '<path d="m4.5 12.2 4.8 4.9 10.3-10.5"/>',
  mouse: '<rect x="6" y="2" rx="6" ry="6" width="12" height="20"/><path d="M12 6v4"/>',
  run: '<circle cx="15.7" cy="4.1" r="1.7"/><path d="m5.2 9.9 3-3 4 .8 3.8 4.5 4-1M12 8l-3 6.4 5.5 2.1-1.7 5.1M9.5 13 6 18H2.4"/>',
  person: '<circle cx="12" cy="6.2" r="3.2"/><path d="M5.2 20v-1.4a6.8 6.8 0 0 1 13.6 0V20"/>',
  boat: '<path d="m2 13 10-3 10 3-3 5a6 6 0 0 1-5-.4 4.3 4.3 0 0 1-4 0A6 6 0 0 1 5 18zM6 11V6h12v5M4 6h16M3 21h18"/>',
  seat: '<path d="M4 11V6h16v5H4Zm-2 4h20M5 11v9m14-9v9"/>',
  tunnel:
    '<path d="M2 20v-8a10 10 0 0 1 20 0v8M6 20v-8a6 6 0 0 1 12 0v8M2 20h4l4-6h4l4 6h4M12 2v4M4.5 5.5 7.3 8M19.5 5.5 16.7 8"/>',
  bridge: '<path d="M2 6h20M3 4v15M21 4v15M3 17a9 9 0 0 1 18 0M8 18h8m-11 3h14"/>',
  cup: '<path d="M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6V9Zm14 1h2a2.5 2.5 0 0 1 0 5h-2M7 3v2m4-3v3m4-2v2"/>',
  book: '<path d="M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v14"/>',
  pottery: '<path d="M8 3h8l-1 4q7 5 1 13H8Q2 12 9 7zM6.5 13h11m-11 3h11"/>',
  pastry: '<path d="M8 15q-2-5 0-9a9 9 0 0 1 8 0q2 4 0 9zM7 8Q.5 9 3 18l5-3m9-7q6 1 4 10l-5-3M11 5l.4 9"/>',
  leaf: '<path d="M5 18C1 7 11 4 20 3 21 15 13 22 5 18Zm-2 3L16 8m-6 6v-4m0 4h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m8-1-2.5 3M23 12h-3m0 8-2.5-2.5M12 23v-3m-8 0 2.5-2.5M1 12h3M4 4l2.5 2.5"/>',
  pin: '<path d="M19 10c0 4-7 11-7 11S5 14 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.1"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  reset: '<path d="M3 5v6h6M3 11a9 9 0 1 1 .7 5"/>',
  lens: '<circle cx="10" cy="10" r="6"/><path d="m14 14 6 6"/>',
  ring: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5.1"/>',
}
export const art = (name: string) => paths[name] || ''
export const icon = (name: string, size = 22) =>
  '<svg viewBox="0 0 24 24" width="' +
  size +
  '" height="' +
  size +
  '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
  art(name) +
  '</svg>'
export const crest = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <circle cx="32" cy="32" r="28" stroke-width="1.15"/><path d="M32 .6v6M32 57v6M.6 32h6M57 32h6"/>
  <path stroke-width="1.65" d="m10.9 36 12.4-19L32 30l6-8 14.8 14M18 35l6.2-9.6L29 32l-3.7 4M12 38q6-2 12 0t12 0 13 0m-31 5q4-1.5 9 0c5 2 9-1 16-1m-20 5q4-1 8 0t8 0"/>
  <circle fill="var(--gold)" stroke="none" cx="32.7" cy="17.4" r="3.3"/></svg>`
