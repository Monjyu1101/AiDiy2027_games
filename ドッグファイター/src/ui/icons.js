const icons={
  jet:'<path d="M13.4 4.1 14 9l7.2 5v2L14 14l-.5 5 2.4 2v1L12 21l-3.9 1v-1l2.4-2-.5-5-7.2 2v-2L10 9l.6-4.9Q12-.4 13.4 4.1Z"/>',
  target:'<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1.4"/>',
  horizon:'<path d="M2 9a10.48 10.48 0 0 1 20 0M2.5 12H8l4 4 4-4h5.5M8 20h8M12 3v3"/><path d="m5.2 5.5 1.7 2m11.9-2-1.7 2"/>',
  book:'<path d="M12 6c-2-1.9-6-2.8-10-2v14c4-.8 8 .1 10 2 2-1.9 6-2.8 10-2V4c-4-.8-8 .1-10 2Zm0 0v14"/>',
  settings:'<path d="M2 5h7m4 0h9M2 12h12m5 0h3M2 19h3m5 0h12"/><circle cx="11" cy="5" r="2.2"/><circle cx="16.5" cy="12" r="2.2"/><circle cx="7.5" cy="19" r="2.2"/>',
  gamepad:'<path d="M7 6h10c2.2 0 3.6 1 4.2 4l1 5.3c.8 4.2-2.6 5.5-4.6 3.3L15 16H9l-2.6 2.6c-2 2.2-5.4.9-4.6-3.3l1-5.3C3.4 7 4.8 6 7 6ZM5 11h5M7.5 8.5v5M17 10v.2M15 12v.2"/>',
  record:'<path d="M4 19V9m5 10V4m6 15v-7m5 7V7M2 22h20"/>',
  demo:'<circle cx="12" cy="12" r="9"/><path d="M10 8v8l6-4Z" fill="currentColor" stroke="none"/>',
  exit:'<path d="M8.4 3.9a9 9 0 1 0 7.2 0M12 2v11"/>',
  back:'<path d="M21 12H4m7-7-7 7 7 7"/>',
  next:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>',
  restart:'<path d="M3 4v6h6m-6-.5a9.2 9.2 0 1 1 1 7"/>',
  home:'<path d="m2 11 10-9 10 9M4 10v11h6v-7h4v7h6V10"/>',
  play:'<path d="M6 3v18l15-9z" fill="currentColor" stroke="none"/>',
  speaker:'<path d="M3 9h4l6-5v16l-6-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  crop:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  camera:'<path d="M2 7h5l1.5-3h7L17 7h5v13H2z"/><circle cx="12" cy="13" r="4"/>',
  medal:'<path d="M7 3v5a5 5 0 0 0 10 0V3zM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 1v6m-4 2h8"/>',
  check:'<path d="m3 12 6 6L21 5"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  stars:'<path d="m12 2 3.3 6.2 6.7 1-4.9 5 .99 6.8L12 18l-6.1 3 1-6.8L2 9.2l6.7-1Z"/>',
  map:'<path d="m3 4 6-2 6 3 6-2v17l-6 2-6-3-6 2zm6-2v17m6-14v17"/>',
  gate:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>',
  weather:'<path d="M7 12a5 5 0 1 1 9 2M12 1v3M2 12h2m16 0h2M4 4l2 2m14-2-2 2M6 21a3 3 0 1 1 1-6 5 5 0 0 1 9 1 2.7 2.7 0 1 1 1 5Z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
}
export function icon(name) {
  if(!icons[name])return ''
  return '<svg class="icon i-'+name+'" viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>'
}
export const insignia='<svg class="insignia" viewBox="0 0 92 50" aria-hidden="true"><path fill="currentColor" d="M46 0 92 42 61 30 46 13 31 30 0 42Z"/><path fill="#ff6033" d="m46 22 11 12-11 15-11-15z"/></svg>'
