import { readFileSync } from 'node:fs';

const W = 800, H = 600, HORIZON = 420, FEET = 525;

// ---------- helpers ----------
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
    .toString(16).padStart(2, '0')).join('');

// Seeded by the canonical sentence, so the same URL always draws the same picture.
function randomFrom(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (min = 0, max = 1) => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return +(min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min)).toFixed(1);
  };
}
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const rect = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const circle = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
export const escapeXml = (s) => s.replace(/[\u0000-\u001f\ud800-\udfff\ufffe\uffff]/gu, '')
  .replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- subjects (36x36 units) ----------
const artCache = new Map();
function art(emoji) {
  const code = emoji.codePointAt(0).toString(16);
  if (!artCache.has(code)) {
    const svg = readFileSync(new URL(`./art/${code}.svg`, import.meta.url), 'utf8');
    artCache.set(code, svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''));
  }
  return artCache.get(code);
}
// Twemoji only has heads for these three, so they get hand-made bodies.
const BODIES = {
  fox: (head) =>
    path('M22 34C31 36 37 30 34 21C33 17 30 16 29 18C30 24 27 28 21 29Z', '#F4900C') +
    path('M34 21C33 17 30 16 29 18C29.5 20 29.5 21.5 29 23C31 24 33 23 34.3 22.500Z', '#FFE8B6') +
    path('M12 17C8 23 7 30 8.5 36H26.500C28 30 27 23 23 17Z', '#F4900C') +
    path('M13 18C13 25 15 29 17.5 30C20 29 22 25 22 18Z', '#FFE8B6') +
    path('M11.5 36C11.5 33 16.5 33 16.5 36ZM18.5 36C18.5 33 23.5 33 23.5 36Z', '#662113') +
    `<g transform="translate(5.5 -1) scale(.67)">${head}</g>`,
  deer: (head) =>
    path('M12 26H14.600V36H12ZM21.4 26H24V36H21.400Z', '#8A4B38') +
    path('M12 34H14.600V36H12ZM21.4 34H24V36H21.400Z', '#292F33') +
    '<ellipse cx="18" cy="24" rx="7.2" ry="6" fill="#C1694F"/>' +
    '<ellipse cx="18" cy="25" rx="3.6" ry="4.6" fill="#E6AAAA"/>' +
    `<g transform="translate(6.5 -1) scale(.64)">${head}</g>`,
  robot: (head) =>
    path('M12 29H16V35H12ZM20 29H24V35H20Z', '#3B88C3') +
    path('M10.5 34H16.500V36H10.500ZM19.5 34H25.500V36H19.500Z', '#226699') +
    path('M7 21H10V29H7ZM26 21H29V29H26Z', '#3B88C3') + circle(8.5, 29.5, 2, '#F4900C') + circle(27.5, 29.5, 2, '#F4900C') +
    '<rect x="9.5" y="19" width="17" height="12" rx="2" fill="#55ACEE"/>' +
    '<rect x="13" y="22" width="10" height="6" rx="1" fill="#226699"/>' +
    circle(15.5, 25, 1, '#DD2E44') + circle(18, 25, 1, '#FFCC4D') + circle(20.5, 25, 1, '#77B255') +
    `<g transform="translate(7 0) scale(.61)">${head}</g>`,
};

// A speaking subject stands to the right, and giants shrink a little, to leave room for the bubble.
function stance(s, speaking) {
  const size = s.size ?? 1;
  return { x: speaking ? 570 : 400, scale: 7.4 * (speaking ? Math.min(size, 1.1) : size), feet: s.feet ?? 36 };
}

function subject(s, environment, speaking) {
  const { x, scale, feet } = stance(s, speaking);
  const body = BODIES[s.name] ? BODIES[s.name](art(s.emoji)) : art(s.emoji);
  const place = (sy) => `translate(${x - 18 * scale} ${FEET - sy * feet * scale}) scale(${scale} ${sy * scale})`;
  if (environment === 'sea') return `<g class="bob"><g transform="${place(1)}">${body}</g></g>`;
  const wet = environment === 'rain' || environment === 'storm';
  return `<ellipse cx="${x}" cy="${FEET}" rx="${16 * scale}" ry="${2.2 * scale}" fill="${wet ? '#8fb0c4' : '#000'}" opacity="${wet ? 0.65 : 0.2}"/>` +
    (wet ? `<g clip-path="url(#ground)" opacity=".22"><g transform="${place(-1)}">${body}</g></g>` : '') +
    `<g transform="${place(1)}">${body}</g>`;
}

// ---------- speech ----------
// SVG cannot wrap text or measure fonts, so estimate widths (in ems) on the generous side.
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
const split = (s) => Array.from(graphemes.segment(s), (x) => x.segment);
const CJK = /[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uff60]/u; // breaks anywhere
const charWidth = (c) =>
  CJK.test(c) ? 1.02 :
  /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(c) ? 1.3 :
  /[mwMW@%—…]/.test(c) ? 0.98 : /\p{Lu}|[&#+=<>~]/u.test(c) ? 0.76 : /[iljtfrI.,:;'’!|()[\] ]/.test(c) ? 0.4 : 0.63;
const textWidth = (s) => split(s).reduce((sum, c) => sum + charWidth(c), 0);

function wrap(text, limit) {
  const lines = [];
  let line = '';
  for (let word of text.split(' ')) {
    if (line && textWidth(`${line} ${word}`) <= limit) { line += ` ${word}`; continue; }
    if (line) lines.push(line);
    line = '';
    // Break anything too long for a line, such as a URL or unspaced Chinese or Japanese.
    for (const c of split(word)) {
      // Closing punctuation may hang into the padding rather than start a line.
      if (line && !/[。、，．！？）」』]/u.test(c) && textWidth(line + c) > limit) { lines.push(line); line = ''; }
      line += c;
    }
  }
  return [...lines, line];
}

function layout(s, speech) {
  const { x, scale, feet } = stance(s, true);
  const mx = x + (s.mouth[0] - 18) * scale - 8, my = FEET - (feet - s.mouth[1]) * scale;
  const right = Math.min(mx - 6, x - 11.5 * scale), bottom = my - 62;
  const padX = 26, padY = 20, maxW = right - 20 - padX * 2, maxH = bottom - 16 - padY * 2;
  // Use the largest type that fits; prefer not to break words until the smallest sizes.
  let size = 54, lines;
  for (; ; size -= 2) {
    lines = wrap(speech, maxW / size);
    const whole = speech.split(' ').every((w) => CJK.test(w) || textWidth(w) * size <= maxW);
    if (size <= 14 || (lines.length * size * 1.25 <= maxH && (whole || size <= 20))) break;
  }
  const n = (v) => +v.toFixed(1);
  const w = Math.max(130, Math.max(...lines.map(textWidth)) * size + padX * 2), h = lines.length * size * 1.25 + padY * 2;
  return { n, mx, my, right, bottom, w, h, lines, size, padX, padY };
}

/** Where the words go, for renderers that draw their own text: centre, and the space available. */
export function speechLayout(scene) {
  const { right, bottom, w, h, lines, size, padX, padY } = layout(scene.subject, scene.speech);
  return { lines, size, x: right - w / 2, y: bottom - h / 2, w: w - padX, h: h - padY };
}

function bubble(s, speech, words) {
  const { n, mx, my, right, bottom, w, h, lines, size, padY } = layout(s, speech);
  const l = n(right - w), t = n(bottom - h), R = n(right), B = n(bottom), k = 24;
  const shape = `M${l + k} ${t}H${R - k}Q${R} ${t} ${R} ${t + k}V${B - k}Q${R} ${B} ${R - k} ${B}Q${R - 18} ${n(my - 18)} ${n(mx)} ${n(my)}Q${R - 58} ${n(my - 14)} ${R - 62} ${B}H${l + k}Q${l} ${B} ${l} ${B - k}V${t + k}Q${l} ${t} ${l + k} ${t}Z`;
  return path(shape, '#ffffff', 'stroke="#26231e" stroke-width="4" stroke-linejoin="round"') + (!words ? '' :
    `<g font-family="system-ui,'Segoe UI',Roboto,'Noto Sans',Arial,sans-serif" font-weight="600" font-size="${size}" fill="#26231e" text-anchor="middle">` +
    lines.map((line, i) => `<text x="${n(right - w / 2)}" y="${n(t + padY + size * (0.98 + i * 1.25))}">${escapeXml(line)}</text>`).join('') + '</g>');
}

// ---------- environments ----------
const hill = (y, bump, fill) => path(`M0 ${y}C200 ${y - bump} 300 ${y + bump / 2} 480 ${y - bump / 3}S700 ${y - bump} 800 ${y}V600H0Z`, fill);
const cloud = (x, y, s, fill, more = '') => `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}" ${more}><circle cx="0" cy="0" r="34"/><circle cx="42" cy="-16" r="44"/><circle cx="92" cy="0" r="36"/><rect x="-30" y="0" width="156" height="35" rx="17"/></g>`;
const pine = (x, y, s, fill) => path(`M${x} ${y - 200 * s}L${x + 50 * s} ${y - 110 * s}H${x + 25 * s}L${x + 68 * s} ${y - 35 * s}H${x + 9 * s}V${y}H${x - 9 * s}V${y - 35 * s}H${x - 68 * s}L${x - 25 * s} ${y - 110 * s}H${x - 50 * s}Z`, fill);
const waves = (y, fill, cls) => path(`M-100 ${y}${times(11, () => 'q25 -22 50 0t50 0')}V640H-100Z`, fill, `class="${cls}"`);
const rain = (r, n) => `<g class="rain" stroke="#d7ecfa" stroke-width="2.5" stroke-linecap="round" opacity=".6">${times(n, () => {
  const x = r(0, 900), y = r(0, 600), l = r(14, 30);
  // Drawn twice, one screen apart, so the falling loop has no visible seam.
  return `<path d="M${x} ${y}l${-l / 4} ${l}M${x + 150} ${y - 600}l${-l / 4} ${l}"/>`;
})}</g>`;
const rainClouds = (c) => cloud(60, 70, 1.5, c) + cloud(330, 40, 1.7, mix(c, '#ffffff', 0.12)) + cloud(610, 75, 1.5, c);

const ENVIRONMENTS = {
  meadow: { sky: ['#6ec3f0', '#dff4fd'],
    back: () => cloud(110, 130, 0.9, '#ffffff') + cloud(560, 95, 0.7, '#ffffff') + hill(HORIZON - 10, 60, '#8cc665'),
    ground: (r) => hill(HORIZON + 30, 24, '#6fae4c') + times(26, () => { const x = r(0, 800), y = r(490, 590); return path(`M${x} ${y}l-5 -13l7 9l3 -13l3 13l7 -8l-6 12Z`, '#5a9a3c'); }) },
  rain: { sky: ['#5f7687', '#a9bcc8'], back: () => rainClouds('#7d909d') + hill(HORIZON - 10, 50, '#64846c'),
    ground: (r) => hill(HORIZON + 20, 15, '#557560') + times(9, () => `<ellipse cx="${r(20, 780)}" cy="${r(480, 590)}" rx="${r(25, 60)}" ry="${r(4, 9)}" fill="#8fb0c4" opacity=".6"/>`),
    front: (r) => rain(r, 90) },
  snow: { sky: ['#9cbdd6', '#e9f2f8'], back: (r) => hill(HORIZON - 25, 90, '#cfe0ec') + times(9, (i) => pine(40 + i * 92, HORIZON + r(0, 15), r(0.4, 0.7), '#7fa3a6')),
    ground: () => hill(HORIZON + 25, 30, '#f6fafd'),
    front: (r) => `<g class="snow" fill="#ffffff">${times(80, () => { const x = r(0, 800), y = r(0, 600), s = r(2, 6); return `<circle cx="${x}" cy="${y}" r="${s}"/><circle cx="${x}" cy="${y - 600}" r="${s}"/>`; })}</g>` },
  fog: { sky: ['#a9b4ba', '#d9dfe1'], back: (r) => times(8, (i) => pine(30 + i * 108, HORIZON + 20, r(0.7, 1.2), '#93a3a5')),
    ground: () => hill(HORIZON + 20, 15, '#8b9c8c'),
    front: () => `<g filter="url(#blur)" fill="#eef2f3"><g class="drift">${[[150, 330, 0.55], [600, 390, 0.6], [330, 475, 0.5], [700, 545, 0.65], [80, 560, 0.6]].map(([x, y, o]) => `<ellipse cx="${x}" cy="${y}" rx="330" ry="34" opacity="${o}"/>`).join('')}</g></g>` },
  storm: { sky: ['#2f3548', '#6b7288'], back: () => hill(HORIZON - 10, 70, '#3f5049'),
    glow: () => path('M610 110L560 235H598L572 350L662 205H620L652 110Z', '#ffe58a', 'class="bolt"') + rainClouds('#474d60'),
    ground: (r) => hill(HORIZON + 20, 15, '#394b43') + times(9, () => `<ellipse cx="${r(20, 780)}" cy="${r(480, 590)}" rx="${r(25, 60)}" ry="${r(4, 9)}" fill="#8fb0c4" opacity=".45"/>`),
    front: (r) => rain(r, 150) },
  desert: { sky: ['#6fbfe6', '#fbe8c4'], back: () => path('M60 420V300H90V270H215V310H240V420ZM590 420V330H620V295H700V340H725V420Z', '#cf7c4f') + hill(HORIZON, 40, '#eab873'),
    ground: () => hill(HORIZON + 40, 34, '#dfa45c') + ['translate(125 500)', 'translate(690 475) scale(.7)'].map((t) => `<g transform="${t}" fill="none" stroke="#5c913b" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0V-140M0 -45H-42V-90M0 -65H40V-112"/></g>`).join('') },
  sea: { sky: ['#5db7e8', '#d8f1fa'], back: () => cloud(90, 120, 0.8, '#ffffff') + cloud(590, 150, 0.6, '#ffffff') + rect(0, HORIZON - 40, W, 260, '#3b88c3') + waves(HORIZON - 5, '#4a9bd4', 'wave2'),
    ground: () => '', after: () => waves(480, '#2f7ab5', 'wave') + waves(530, '#226699', 'wave2') },
  forest: { sky: ['#86c5b0', '#e3f3d9'], back: (r) => times(10, (i) => pine(i * 90, HORIZON + 5, r(1.1, 1.6), '#7fb08a')) + times(8, (i) => pine(20 + i * 112, HORIZON + 30, r(1.2, 1.7), '#4f8a5b')),
    ground: () => hill(HORIZON + 30, 16, '#3e721d') + pine(55, 560, 2.3, '#2c5a3a') + pine(755, 575, 2.5, '#2c5a3a') },
  city: { sky: ['#8dbfe0', '#eef0e6'],
    back: () => TOWERS.map(([x, w, h, c]) => rect(x, HORIZON + 40 - h, w, h, c)).join(''),
    glow: (r, dark) => TOWERS.map(([x, w, h]) => { let s = ''; for (let a = x + 12; a < x + w - 16; a += 24) for (let b = HORIZON + 56 - h; b < HORIZON; b += 32) s += rect(a, b, 11, 16, dark ? (r() > 0.45 ? '#ffd983' : '#2c3350') : '#c8dfee'); return s; }).join(''),
    ground: () => rect(0, HORIZON + 40, W, 140, '#a9b0b5') + rect(0, HORIZON + 40, W, 9, '#ccd2d6') + rect(0, 560, W, 40, '#4b5358') + times(6, (i) => rect(30 + i * 140, 578, 70, 5, '#f3e9c0')) },
};
const TOWERS = [[0, 90, 230, '#77889a'], [82, 110, 330, '#5f7286'], [190, 80, 190, '#8797a6'], [268, 120, 280, '#6b7d90'], [386, 90, 215, '#7e8fa0'], [474, 110, 350, '#5a6c80'], [582, 88, 240, '#8494a3'], [668, 132, 300, '#677a8d']];

// ---------- lighting ----------
// tint: RGB multipliers for the scene. lamps: circles where a second tint shows instead.
// aside: how far the light source moves to make room for a speech bubble.
const LIGHTS = {
  day: { sky: 0, tint: null },
  night: { sky: 0.82, to: ['#0b1437', '#2c3f78'], dark: true, tint: [0.42, 0.5, 0.82],
    celestial: (r) => stars(r) + '<circle cx="650" cy="115" r="95" fill="#fff6d0" opacity=".12"/>' + path('M668 66A50 50 0 1 0 698 145A42 42 0 1 1 668 66Z', '#fff1b8') },
  sunrise: { sky: 0.75, to: ['#6a5a9c', '#ffb36b'], tint: [1.04, 0.82, 0.72],
    celestial: () => circle(210, 365, 150, '#ffd27a', 'opacity=".3"') + circle(210, 365, 105, '#ffd27a', 'opacity=".4"') + circle(210, 365, 66, '#fff0b5') },
  lantern: { sky: 0.85, to: ['#120f2b', '#3a2848'], dark: true, tint: [0.36, 0.33, 0.52], celestial: (r) => stars(r),
    aside: [130, -50], lamps: [[590, 190, 430, [1.15, 0.86, 0.6]]],
    front: () => circle(590, 190, 210, 'url(#warm)') + `<g class="sway"><path d="M590 0V132" stroke="#3b2417" stroke-width="4"/>${rect(565, 130, 50, 12, '#3b2417', 'rx="3"')}<ellipse cx="590" cy="190" rx="64" ry="52" fill="#e0352b"/><ellipse cx="590" cy="190" rx="38" ry="52" fill="#ff6a3a"/><ellipse cx="590" cy="190" rx="14" ry="52" fill="#ffc15e"/>${rect(565, 238, 50, 12, '#3b2417', 'rx="3"')}<path d="M590 250V292M582 250V284M598 250V284" stroke="#ffc15e" stroke-width="4"/></g>` },
  disco: { sky: 0.88, to: ['#150a2e', '#4a1c63'], dark: true, tint: [0.42, 0.3, 0.6],
    aside: [190, 0], lamps: [[400, 400, 260, [1.05, 0.85, 1.1]], [130, 480, 170, [1.2, 0.4, 0.9]], [680, 470, 180, [0.4, 1, 1.2]]],
    front: () => `<g class="beams" opacity=".2">${[['#ff4fa3', 60], ['#ffe04f', 28], ['#4ff0ff', -28], ['#8d6bff', -60]].map(([c, a]) => `<path d="M400 95L340 760H460Z" fill="${c}" transform="rotate(${a} 400 95)"/>`).join('')}</g><path d="M400 0V50" stroke="#ccd6dd" stroke-width="4"/><clipPath id="ball"><circle cx="400" cy="95" r="48"/></clipPath><g clip-path="url(#ball)">${times(64, (i) => rect(352 + (i % 8) * 12, 47 + Math.floor(i / 8) * 12, 11, 11, ['#e1e8ed', '#aab8c2', '#f5f8fa', '#ff9fd0', '#8899a6', '#9ff0ff'][(i * 7 + Math.floor(i / 8) * 3) % 6]))}</g>` },
  rainbow: { sky: 0, tint: null,
    celestial: () => ['#dd2e44', '#f4900c', '#ffcc4d', '#77b255', '#55acee', '#9266cc'].map((c, i) => `<circle cx="400" cy="460" r="${385 - i * 15}" fill="none" stroke="${c}" stroke-width="15.5" opacity=".8"/>`).join('') },
};
const stars = (r) => times(60, () => circle(r(0, 800), r(0, 380), r(0.8, 2.4), '#ffffff', `opacity="${r(0.4, 1)}"`));
const tintFilter = (id, [r, g, b]) => `<filter id="${id}" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feColorMatrix values="${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/></filter>`;

const STYLE = `<style>
.rain{animation:rain .7s linear infinite}.snow{animation:snow 9s linear infinite}
.drift{animation:drift 14s ease-in-out infinite alternate}.bob{animation:bob 3.5s ease-in-out infinite alternate}
.wave{animation:wave 5s linear infinite}.wave2{animation:wave 8s linear infinite reverse}
.sway{transform-origin:590px 0;animation:sway 4s ease-in-out infinite alternate}
.beams{transform-origin:400px 95px;animation:sway 5s ease-in-out infinite alternate}
.bolt{animation:bolt 7s ease-in-out infinite}
@keyframes rain{to{transform:translate(-150px,600px)}}@keyframes snow{to{transform:translateY(600px)}}
@keyframes drift{from{transform:translateX(-60px)}to{transform:translateX(60px)}}
@keyframes bob{from{transform:translateY(-6px) rotate(-1deg)}to{transform:translateY(10px) rotate(1deg)}}
@keyframes wave{to{transform:translateX(100px)}}@keyframes sway{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}
@keyframes bolt{0%,60%,100%{opacity:.25}75%{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

const open = (title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${escapeXml(title)}</title>`;

/** Draw a parsed scene. Pure: the same scene always gives the same SVG text. words: false leaves the bubble blank. */
export function render(scene, { words = true } = {}) {
  const r = randomFrom(scene.picture); // not the speech, so new words keep the same backdrop
  const envName = scene.environment?.name ?? 'meadow';
  const env = ENVIRONMENTS[envName], light = LIGHTS[scene.lighting?.name ?? 'day'];
  const sky = env.sky.map((c, i) => (light.sky ? mix(c, light.to[i], light.sky) : c));
  const speaking = Boolean(scene.speech);
  const [dx, dy] = (speaking && light.aside) || [0, 0];
  const lamps = (light.lamps ?? []).map(([x, y, ...rest]) => [x + dx, y + dy, ...rest]);

  // Paint a layer in ambient light, then again inside each lamp's pool of light.
  const lit = (id, content) => {
    if (!content || !light.tint) return content;
    return `<g filter="url(#ambient)"><g id="${id}">${content}</g></g>` +
      lamps.map((_, i) => `<g mask="url(#pool${i})"><g filter="url(#lamp${i})"><use href="#${id}"/></g></g>`).join('');
  };
  const defs = `<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".75" stop-color="${sky[1]}"/></linearGradient>` +
    `<radialGradient id="warm"><stop stop-color="#ffb347" stop-opacity=".6"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="pool"><stop offset=".25" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="ground"><rect y="${FEET}" width="${W}" height="${H - FEET}"/></clipPath><filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>` +
    (light.tint ? tintFilter('ambient', light.tint) : '') +
    lamps.map(([x, y, radius, tint], i) => tintFilter(`lamp${i}`, tint) + `<mask id="pool${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${circle(x, y, radius, 'url(#pool)')}</mask>`).join('');

  return open(scene.words) +
    '<!-- Subject art: Twemoji (c) Twitter, Inc and other contributors, CC-BY 4.0, modified. -->' +
    `${STYLE}<defs>${defs}</defs>${rect(0, 0, W, H, 'url(#sky)')}` +
    (light.celestial?.(r) ?? '') +
    lit('back', env.back(r)) +
    (env.glow?.(r, light.dark) ?? '') +
    lit('fore', env.ground(r) + subject(scene.subject, envName, speaking) + (env.after?.(r) ?? '')) +
    (env.front ? `<g opacity="${light.dark ? 0.55 : 1}">${env.front(r)}</g>` : '') +
    (light.front ? `<g transform="translate(${dx} ${dy})">${light.front(r)}</g>` : '') +
    (speaking ? bubble(scene.subject, scene.speech, words) : '') + '</svg>\n';
}

/** A picture for sentences that do not parse, so a broken <img> still explains itself. */
export function renderError(message) {
  return open(message) + rect(0, 0, W, H, '#f1ece2') +
    `<text x="400" y="270" text-anchor="middle" font-size="110" fill="#b9ad98" font-family="Georgia,serif">?</text>` +
    `<text x="400" y="350" text-anchor="middle" font-size="25" fill="#4a4338" font-family="system-ui,sans-serif">${escapeXml(message)}</text></svg>\n`;
}
