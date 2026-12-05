// Generates the messaging doodle background (seamless 720px tile) in light and dark.
//   node scripts/generate-pattern.mjs
// Same recipe as the design rules' doodle pattern: line icons on a 24-unit grid, scaled
// 1.2x to 3.7x with a constant visual stroke, small sparkles/dots in the gaps, and anything
// crossing an edge repeated on the opposite side so tiles join without seams.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TILE = 720;
const VISUAL_STROKE = 3.25; // px, constant regardless of icon scale
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'pattern');

const THEMES = {
  light: { bg: '#f6f4f0', ink: '#e4e0d8' },
  dark: { bg: '#121212', ink: '#2a2a2a' },
};

// Original line icons, 24x24 grid, stroke only.
const ICONS = {
  bubble: 'M12 4c4.7 0 8 3.1 8 7s-3.3 7-8 7c-1 0-2-.1-2.9-.4L5 19l1.1-3.3C4.8 14.4 4 12.8 4 11c0-3.9 3.3-7 8-7z',
  typing: 'M12 4c4.7 0 8 3.1 8 7s-3.3 7-8 7c-1 0-2-.1-2.9-.4L5 19l1.1-3.3C4.8 14.4 4 12.8 4 11c0-3.9 3.3-7 8-7zM8.5 11h.01M12 11h.01M15.5 11h.01',
  conversation: 'M3 5h11v8H8l-3 2.5V13H3zM17 9h4v8h-2v2.5L16 17h-5v-2',
  voiceBubble: 'M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-4 3.5V17H6a3 3 0 0 1-3-3zM7.5 10v1.5M10.5 8.5v4.5M13.5 7.5v6.5M16.5 9.5v2.5',
  doubleCheck: 'M2.5 12.5l4 4 8-9M10 15.5l1 1 8-9',
  phone: 'M6.6 3.5h2.6l1.5 4-2 1.3a11 11 0 0 0 6.5 6.5l1.3-2 4 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  voiceNote: 'M3.5 8.5l4.5 3.5-4.5 3.5zM11 10v4M14 7v10M17 9.5v5M20 11v2',
  speaker: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  smiley: 'M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v1M15 9.5v1',
  wink: 'M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v1M13.5 10h3',
  sticker: 'M5 4h9.5L20 9.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM14.5 4v3.5a2 2 0 0 0 2 2H20M8.5 14a4 4 0 0 0 6 0M9 10.5v.5M13 10.5v.5',
  paperclip: 'M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8',
  camera: 'M4 8h3l1.5-2.5h7L17 8h3v11H4zM12 10a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7z',
  video: 'M3 7h12v10H3zM15 10.5l6-3.5v10l-6-3.5',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0z',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4A4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  send: 'M21 3L3 10.5l7 2.5 2.5 7zM21 3L10 13',
  at: 'M16 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0zM16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1',
  headphones: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z',
  play: 'M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17zM10 8.5l5.5 3.5-5.5 3.5z',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.01',
  pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4',
  gif: 'M3.5 6.5h17v11h-17zM9 10H7v4h2v-1.5M11.5 10v4M14.5 14v-4H17M14.5 12h2',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2',
  thumbsUp: 'M7 10v10H4V10zM7 10l4-7a2 2 0 0 1 2.5 2.4L12.5 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z',
  clock: 'M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2',
  group: 'M9 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM3.5 19a5.5 5.5 0 0 1 11 0M16 11a2.5 2.5 0 1 0 0-5M17.5 14.5A4.5 4.5 0 0 1 21 19',
  reply: 'M10 5L4 11l6 6M4 11h10a6 6 0 0 1 6 6v2',
  contact: 'M4 5h16v14H4zM9 11a2 2 0 1 0 0-4a2 2 0 0 0 0 4zM5.5 16a3.5 3.5 0 0 1 7 0M14 9h4M14 12.5h4',
};

// Small filler shapes (drawn unscaled, stroke 1.5), like the original's sparkles and dots.
const FILLERS = [
  (s) => `<path d="M0 -${s}Q${s * 0.16} -${s * 0.16} ${s} 0Q${s * 0.16} ${s * 0.16} 0 ${s}Q-${s * 0.16} ${s * 0.16} -${s} 0Q-${s * 0.16} -${s * 0.16} 0 -${s}z"/>`,
  (s) => `<path d="M-${s * 0.7} 0H${s * 0.7}M0 -${s * 0.7}V${s * 0.7}"/>`,
  (s) => `<path d="M-${s * 0.5} -${s * 0.5}L${s * 0.5} ${s * 0.5}M${s * 0.5} -${s * 0.5}L-${s * 0.5} ${s * 0.5}"/>`,
  (s, ink) => `<circle cx="0" cy="0" r="${(s * 0.32).toFixed(2)}" fill="${ink}" stroke="none"/>`,
  (s) => `<circle cx="0" cy="0" r="${(s * 0.45).toFixed(2)}"/>`,
];

// Deterministic PRNG so the tile is reproducible.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261205);
const between = (a, b) => a + rand() * (b - a);

function torusDistance(a, b) {
  const dx = Math.min(Math.abs(a.x - b.x), TILE - Math.abs(a.x - b.x));
  const dy = Math.min(Math.abs(a.y - b.y), TILE - Math.abs(a.y - b.y));
  return Math.hypot(dx, dy);
}

function place(items, radius, gap, attempts) {
  for (let i = 0; i < attempts; i++) {
    const c = { x: between(0, TILE), y: between(0, TILE), r: radius() };
    if (items.every((o) => torusDistance(o, c) > o.r + c.r + gap)) items.push(c);
  }
  return items;
}

// Big icons first (a few large, many medium), then fillers in the gaps.
const placed = [];
place(placed, () => between(38, 44), 14, 400); // scale ~3.2-3.7
place(placed, () => between(22, 30), 12, 2500); // scale ~1.9-2.5
place(placed, () => between(14, 17), 10, 3000); // scale ~1.2-1.4
const icons = placed.slice();
const names = Object.keys(ICONS);
let nameIndex = Math.floor(rand() * names.length);
for (const it of icons) {
  // Cycle through the set with a random stride so neighbours differ.
  nameIndex = (nameIndex + 1 + Math.floor(rand() * 5)) % names.length;
  it.icon = names[nameIndex];
  it.scale = (it.r * 2) / 24;
  it.rot = Math.round(between(-35, 35));
}
const fillers = place(placed.slice(), () => between(3, 5), 6, 6000).slice(placed.length);
for (const f of fillers) {
  f.kind = Math.floor(rand() * FILLERS.length);
  f.rot = Math.round(between(0, 90));
}

// Copies needed so an item crossing an edge appears on the opposite side too.
function wraps(it) {
  const xs = [0];
  const ys = [0];
  if (it.x - it.r < 0) xs.push(TILE);
  if (it.x + it.r > TILE) xs.push(-TILE);
  if (it.y - it.r < 0) ys.push(TILE);
  if (it.y + it.r > TILE) ys.push(-TILE);
  return xs.flatMap((dx) => ys.map((dy) => [it.x + dx, it.y + dy]));
}

function render({ bg, ink }) {
  const out = [];
  for (const it of icons) {
    const sw = (VISUAL_STROKE / it.scale).toFixed(2);
    for (const [x, y] of wraps(it)) {
      out.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${it.rot}) scale(${it.scale.toFixed(2)}) translate(-12 -12)"><path d="${ICONS[it.icon]}" stroke-width="${sw}"/></g>`);
    }
  }
  for (const f of fillers) {
    for (const [x, y] of wraps(f)) {
      out.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${f.rot})" stroke-width="1.5">${FILLERS[f.kind](f.r, ink)}</g>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}"><rect width="${TILE}" height="${TILE}" fill="${bg}"/><g fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">\n${out.join('\n')}</g></svg>\n`;
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) {
  const file = path.join(OUT, `messaging-pattern-${name}.svg`);
  fs.writeFileSync(file, render(theme));
  console.log(`${path.relative(process.cwd(), file)}: ${icons.length} icons, ${fillers.length} fillers`);
}
