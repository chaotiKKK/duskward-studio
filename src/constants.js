import { SUGGESTIONS } from './creatures/recipe.js';

export const PUBLIC_URL = 'https://chaotikkk.github.io/duskward-studio/';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const LOGO = `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><defs><linearGradient id="dwLogoGrad" x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse"><stop stop-color="#ffb066"/><stop offset="1" stop-color="#ff6a1f"/></linearGradient></defs><path d="M16 2.6c1.2 4.6 6.8 6.6 9.3 11.2 2.4 4.4 1 9.9-3 12.9-3.6 2.7-8.8 2.7-12.5.1C6 23.8 4.6 19.6 6 15.7c1-2.8 3.2-4.4 4.6-6.7.5 2 1.6 3.3 3 4.1C13.2 9.4 14.1 5.6 16 2.6Z" fill="url(#dwLogoGrad)"/><path d="M16.4 15.2c1.7 2.3 3.9 3.6 3.9 6.4a4.1 4.1 0 0 1-8.2.2c0-1.7.9-2.8 2-3.9.3 1.3 1 2 2 2.4-.4-1.8-.3-3.5.3-5.1Z" fill="#160b04" opacity=".85"/></svg>`;

export const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M4.5 12.6l5 5L19.5 6.8" stroke-width="2.6"/>',
  arrowUp: '<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5" stroke-width="2.2"/>',
  expand: '<path d="M4.5 9.5v-5h5M19.5 9.5v-5h-5M4.5 14.5v5h5M19.5 14.5v5h-5"/>',
  paw: '<circle cx="7" cy="9" r="1.7"/><circle cx="12" cy="6.4" r="1.7"/><circle cx="17" cy="9" r="1.7"/><path d="M8.2 15.2c0-2.3 1.7-4 3.8-4s3.8 1.7 3.8 4c0 1.5-1 2.3-2.2 2.3-.8 0-1.1-.4-1.6-.4s-.8.4-1.6.4c-1.2 0-2.2-.8-2.2-2.3Z"/>',
  arch: '<path d="M4 20V10a8 8 0 0 1 16 0v10M8 20v-9a4 4 0 0 1 8 0v9M2.5 20h19"/>',
  play: '<path d="M7 4.8v14.4L19.5 12 7 4.8Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="2.6"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2" stroke-width="2"/>',
  cube: '<path d="M12 2.6l8.2 4.6v9.6L12 21.4l-8.2-4.6V7.2L12 2.6Z"/><path d="M3.8 7.2L12 11.9l8.2-4.7M12 11.9v9.5"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
  film: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M7.5 5.5v13M16.5 5.5v13M3 10h4.5M3 14h4.5M16.5 10H21M16.5 14H21"/>',
  bulb: '<path d="M9.2 17.5h5.6M10.2 20.5h3.6M12 3.2a6 6 0 0 0-3.8 10.6c.7.6 1.1 1.3 1.2 2.2h5.2c.1-.9.5-1.6 1.2-2.2A6 6 0 0 0 12 3.2Z"/>',
  bone: '<path d="M7.2 9.4a2.1 2.1 0 1 1 2.6-3 2.1 2.1 0 1 1 3 2.6l3.2 3.2a2.1 2.1 0 1 1 3 2.6 2.1 2.1 0 1 1-2.6 3l-3.2-3.2a2.1 2.1 0 1 1-3-2.6L7.2 9.4Z"/>',
  heat: '<path d="M12 3c1.2 3.1 4.2 4.6 4.2 8.2a4.2 4.2 0 0 1-8.4 0c0-1.5.5-2.7 1.4-3.8.3 1.3 1 2.1 2 2.5C11 7.9 11.2 5.3 12 3Z"/><path d="M12 14.5c.9 1 1.8 1.8 1.8 3a1.8 1.8 0 0 1-3.6 0c0-1.2.9-2 1.8-3Z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  orbit: '<circle cx="12" cy="12" r="2.4"/><ellipse cx="12" cy="12" rx="9.4" ry="4.2" transform="rotate(-28 12 12)"/><circle cx="19.2" cy="7.8" r="1.4" fill="currentColor" stroke="none"/>',
  spark: '<path d="M12 2.6l2.3 6.6 6.7 2.4-6.7 2.4L12 20.6l-2.3-6.6L3 11.6l6.7-2.4L12 2.6Z" fill="currentColor" stroke="none"/>',
  wave: '<path d="M3 12c2.2 0 2.2-4.2 4.5-4.2S9.7 12 12 12s2.2-4.2 4.5-4.2S18.8 12 21 12"/>',
  walk: '<path d="M5 12h13M13 7l5 5-5 5"/>',
  bolt: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6l1-8Z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  wind: '<path d="M3 8.5h10.5a2.8 2.8 0 1 0-2.8-2.8M3 12.5h15.5a2.8 2.8 0 1 1-2.8 2.8M3 16.5h7.5"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v4"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  layers: '<path d="M12 3.2l9 4.8-9 4.8-9-4.8 9-4.8Z"/><path d="M3 12.4l9 4.8 9-4.8M3 16.6l9 4.8 9-4.8"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4 9.5M4 4.5v5h5"/>',
  camera: '<path d="M4 8.5h3l1.6-2.4h6.8L17 8.5h3A1.5 1.5 0 0 1 21.5 10v7.5A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 4 8.5Z"/><circle cx="12" cy="13.5" r="3.2"/>',
  link: '<path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
};
export const ico = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

export const TOOL_DEFS = [
  { id: 'perspective', label: 'Perspective', icon: 'cube' },
  { id: 'lit', label: 'Lit', icon: 'sun' },
  { id: 'cinema', label: 'Cinema', icon: 'film' },
  { id: 'light', label: 'Light', icon: 'bulb' },
  { id: 'skeleton', label: 'Skeleton', icon: 'bone' },
  { id: 'weights', label: 'Weights', icon: 'heat' },
  { id: 'grid', label: 'Grid', icon: 'grid' },
  { id: 'follow', label: 'Follow', icon: 'orbit' },
];

export const HERO_CARDS = [
  { title: 'Snow leopard', sub: 'Thick winter coat on a full IK rig', prompt: SUGGESTIONS[0], icon: 'paw' },
  { title: 'Field mouse', sub: 'A tiny rodent with a scaly tail', prompt: SUGGESTIONS[1], icon: 'mouse' },
  { title: 'Grey cat', sub: 'White socks, blue eyes, long fur', prompt: SUGGESTIONS[2], icon: 'paw' },
  { title: 'Dragon', sub: 'Hand-coded spine, wings & fire breath', prompt: SUGGESTIONS[3], icon: 'spark' },
  { title: 'Rusty robot dog', sub: 'Riveted plates, hydraulics & steam', prompt: SUGGESTIONS[4], icon: 'bolt' },
  { title: 'Sunset ruins', sub: 'A playable forest path in three.js', prompt: SUGGESTIONS[9], icon: 'arch' },
];

export const LEVEL_ROW_DEFS = [
  { label: 'Terrain', value: 'Heightfield' },
  { label: 'Stone path', value: '574 flagstones' },
  { label: 'Ruined arches', value: '4 arches · 600 blocks' },
  { label: 'Forest', value: '300 conifers' },
  { label: 'Atmosphere', value: 'Pond · light · particles' },
];

export const FX_PRESETS = {
  subtle: { embers: false, fireflies: false, mist: true, halo: false, bloom: 0.26, fog: 0.022 },
  cinematic: { embers: true, fireflies: true, mist: true, halo: true, bloom: 0.62, fog: 0.044 },
  clear: { embers: false, fireflies: false, mist: false, halo: false, bloom: 0.18, fog: 0.01 },
};

export const GIZMO = `<svg viewBox="0 0 68 68" fill="none" aria-hidden="true">
  <circle cx="34" cy="35" r="24" stroke="rgba(255,255,255,0.07)" stroke-width="1"/>
  <line x1="34" y1="35" x2="58" y2="43" stroke="#ff7d63" stroke-width="1.6" stroke-linecap="round"/>
  <line x1="34" y1="35" x2="34" y2="8" stroke="#93df8f" stroke-width="1.6" stroke-linecap="round"/>
  <line x1="34" y1="35" x2="10" y2="43" stroke="#7fb4ff" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="34" cy="35" r="2" fill="#fff" opacity=".8"/>
  <text x="60" y="41" fill="#ff9a85">X</text><text x="31" y="7" fill="#a7eaa3">Y</text><text x="2" y="42" fill="#9ac6ff">Z</text>
</svg>`;

export const DEFAULT_LOADING_TEXT = 'Sculpting a signed-distance volume…';

