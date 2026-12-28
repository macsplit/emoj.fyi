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

// Where a character stands. Alone it takes the middle, or the right when speaking. In a pair, this is the
// right-hand one, facing left; the left-hand one is the same thing mirrored. Giants shrink to leave room.
function stance(s, { speaking, pair }) {
  const size = s.size ?? 1;
  return { x: pair ? 595 : speaking ? 570 : 400, scale: 7.4 * (speaking || pair ? Math.min(size, 1.1) : size), feet: s.feet ?? 36, base: FEET - (s.lift ?? 0) };
}
const mirrored = (content) => `<g transform="translate(${W} 0) scale(-1 1)">${content}</g>`;

function subject(s, environment, cast) {
  const { x, scale, feet, base } = stance(s, cast);
  const body = BODIES[s.name] ? BODIES[s.name](art(s.emoji)) : art(s.emoji);
  const sx = cast.pair && s.facesRight ? -1 : 1; // turn round to face the other character
  const place = (sy) => `translate(${x - sx * 18 * scale} ${sy > 0 ? base - feet * scale : 2 * FEET - base + feet * scale}) scale(${sx * scale} ${sy * scale})`;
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

// The largest type that fits; long words are only broken once it is getting small.
function fit(speech, maxW, maxH) {
  for (let size = 54; ; size -= 2) {
    const lines = wrap(speech, maxW / size);
    const whole = speech.split(' ').every((w) => CJK.test(w) || textWidth(w) * size <= maxW);
    if (size <= 14 || (lines.length * size * 1.25 <= maxH && (whole || size <= 20))) return { size, lines };
  }
}

const PAD_X = 26, PAD_Y = 20;
const boxed = ({ size, lines }) => ({ w: Math.max(130, Math.max(...lines.map(textWidth)) * size + PAD_X * 2), h: lines.length * size * 1.25 + PAD_Y * 2 });
const n1 = (v) => +v.toFixed(1);
// A rounded box whose tail leaves the bottom edge between a and b and ends at the tip.
const outline = (l, t, r, b, [a, c], tip, bend) => {
  const [L, T, R, B] = [l, t, r, b].map(n1), k = 24;
  return `M${L + k} ${T}H${R - k}Q${R} ${T} ${R} ${T + k}V${B - k}Q${R} ${B} ${R - k} ${B}H${n1(c)}Q${bend[1].map(n1).join(' ')} ${tip.map(n1).join(' ')}Q${bend[0].map(n1).join(' ')} ${n1(a)} ${B}H${L + k}Q${L} ${B} ${L} ${B - k}V${T + k}Q${L} ${T} ${L + k} ${T}Z`;
};

// A lone speaker: the bubble goes to the upper left.
function soloBubble(s, speech) {
  const { x, scale, feet, base } = stance(s, { speaking: true });
  const mx = x + (s.mouth[0] - 18) * scale - 8, my = base - (feet - s.mouth[1]) * scale;
  const right = Math.min(mx - 6, x - 11.5 * scale), bottom = my - 62;
  const text = fit(speech, right - 20 - PAD_X * 2, bottom - 16 - PAD_Y * 2), { w, h } = boxed(text);
  return { ...text, w, h, x: right - w / 2, y: bottom - h / 2,
    shape: outline(right - w, bottom - h, right, bottom, [right - 62, right - 24], [mx, my], [[right - 58, my - 14], [right - 18, my - 18]]) };
}

// One of two: the bubble goes above its own head, with the tail coming down the gap between them.
function pairBubble(s, speech, left) {
  const { x, scale, feet, base } = stance(s, { pair: true });
  const [px, py] = s.facesRight ? [36 - s.facesRight[0], s.facesRight[1]] : s.mouth;
  const mx = x + (px - 18) * scale - 8, my = base - (feet - py) * scale;
  const bottom = Math.min(base - (feet - (s.top ?? 0)) * scale - 14, my - 34), edge = 406, far = W - 16;
  const text = fit(speech, far - edge - PAD_X * 2, bottom - 14 - PAD_Y * 2), { w, h } = boxed(text);
  const l = Math.min(Math.max(edge, mx - 64), far - w), a = Math.max(l + 26, Math.min(mx - 24, l + w - 64));
  const tip = [mx, Math.min(my, bottom + 120)], mid = (bottom + tip[1]) / 2;
  return { ...text, w, h, left, x: left ? W - l - w / 2 : l + w / 2, y: bottom - h / 2,
    shape: outline(l, bottom - h, l + w, bottom, [a, a + 36], tip, [[a + 2, mid + 8], [a + 34, mid + 8]]) };
}

const bubbles = ({ subject: first, partner, speech, reply }) => !partner ? (speech ? [soloBubble(first, speech)] : [])
  : [speech && pairBubble(first, speech, true), reply && pairBubble(partner, reply, false)].filter(Boolean);

/** Where the words go, for renderers that draw their own text: centre of each bubble, and the space available. */
export const speechLayout = (scene) => bubbles(scene).map(({ lines, size, x, y, w, h }) => ({ lines, size, x, y, w: w - PAD_X, h: h - PAD_Y }));

function drawBubble({ shape, lines, size, x, y, h, left }, words) {
  const box = path(shape, '#ffffff', 'stroke="#26231e" stroke-width="4" stroke-linejoin="round"');
  return (left ? mirrored(box) : box) + (!words ? '' :
    `<g font-family="system-ui,'Segoe UI',Roboto,'Noto Sans',Arial,sans-serif" font-weight="600" font-size="${size}" fill="#26231e" text-anchor="middle">` +
    lines.map((line, i) => `<text x="${n1(x)}" y="${n1(y - h / 2 + PAD_Y + size * (0.98 + i * 1.25))}">${escapeXml(line)}</text>`).join('') + '</g>');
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

const leafy = (x, y, s, leaf) => path(`M${x - 9 * s} ${y}L${x - 5 * s} ${y - 90 * s}H${x + 5 * s}L${x + 9 * s} ${y}Z`, '#6b4a35') +
  [[-34, -95, 36], [34, -98, 38], [0, -135, 46], [0, -92, 40]].map(([a, b, c]) => circle(x + a * s, y + b * s, c * s, leaf)).join('');
const groves = (r, far, near) => times(8, (i) => leafy(20 + i * 110, HORIZON + 5, r(0.8, 1.1), far[i % far.length])) + times(5, (i) => leafy(60 + i * 175, HORIZON + 32, r(1.2, 1.6), near[i % near.length]));
const petal = (x, y, s, a, fill) => `<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s / 2}" fill="${fill}" transform="rotate(${a} ${x} ${y})"/>`;
const litter = (r, n, colours) => times(n, (i) => petal(r(0, 800), r(480, 595), r(4, 9), r(-40, 40), colours[i % colours.length]));
// Like rain, falling and rising things are drawn twice, one screen apart, so their loops are seamless.
const falling = (r, n, colours) => `<g class="snow">${times(n, (i) => { const x = r(0, 800), y = r(0, 600), s = r(4, 9), a = r(0, 180), c = colours[i % colours.length]; return petal(x, y, s, a, c) + petal(x, y - 600, s, a, c); })}</g>`;
const rising = (r, n, more) => `<g class="rise" ${more}>${times(n, () => { const x = r(0, 800), y = r(0, 600), s = r(2, 9); return `<circle cx="${x}" cy="${y}" r="${s}"/><circle cx="${x}" cy="${y + 600}" r="${s}"/>`; })}</g>`;
const AUTUMN = ['#d9622b', '#e8963a', '#b8442c', '#e3b23c'], PINK = ['#f7b6cd', '#fbd3e0', '#f29bbb'];
const archWindow = (x, y, dark) => path(`M${x} ${y}v-20a8 8 0 0 1 16 0v20Z`, dark ? '#ffd983' : '#4d5566');

// Loose things blown across the scene, drawn twice, one screen apart, like the rain.
const blown = (r, n, colours) => `<g class="gust">${times(n, (i) => { const x = r(0, 800), y = r(120, 580), s = r(4, 9), a = r(-30, 30), c = colours[i % colours.length]; return petal(x, y, s, a, c) + petal(x - 800, y, s, a, c); })}</g>`;

const ENVIRONMENTS = {
  cloud: { sky: ['#8ea6b6', '#d3dde2'],
    back: () => '<g class="drift">' + cloud(-60, 75, 1.5, '#c3cdd4') + cloud(230, 50, 1.6, '#d2dadf') + cloud(700, 60, 1.5, '#c3cdd4') + '</g><g class="drift2">' + cloud(70, 165, 1.3, '#eef2f4') + cloud(390, 135, 1.4, '#e4eaed') + cloud(660, 190, 1.1, '#f3f6f7') + '</g>' + hill(HORIZON - 10, 60, '#86ab74'),
    ground: () => hill(HORIZON + 30, 24, '#6c945a') },
  wind: { sky: ['#7dbbe0', '#e6f1f2'],
    back: () => '<g class="drift2">' + cloud(80, 95, 0.9, '#ffffff') + cloud(520, 70, 0.8, '#ffffff') + '</g>' + hill(HORIZON - 15, 70, '#9cc873') + [[70, 0.9, '#6fa352'], [215, 1.2, '#5f9447'], [610, 1.25, '#5f9447'], [745, 1, '#6fa352']].map(([x, s, c]) => `<g transform="translate(${x} ${HORIZON + 25}) skewX(-16)">${leafy(0, 0, s, c)}</g>`).join(''),
    ground: (r) => hill(HORIZON + 30, 20, '#7fb457') + times(34, () => { const x = r(0, 800), y = r(490, 592); return path(`M${x} ${y}q4 -14 22 -17q-11 7 -14 17Z`, '#649a42'); }),
    front: (r) => '<g class="breeze" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".75"><path d="M40 205H265q42 0 42 -32t-32 -30q-24 0 -24 21"/><path d="M390 300H640q40 0 40 30t-30 28q-22 0 -22 -19"/><path d="M95 372H240M470 215H590M120 250H190"/></g>' + blown(r, 20, ['#7fae4e', '#c9a03f', '#a8bf57']) },
  tornado: { sky: ['#46524e', '#b3ae8c'],
    back: () => cloud(-20, 60, 1.6, '#4a5452') + cloud(420, 50, 1.7, '#515b58') + cloud(660, 80, 1.5, '#4a5452') + hill(HORIZON - 10, 45, '#7c8257') +
      '<ellipse cx="205" cy="432" rx="95" ry="20" fill="#8d8468" opacity=".8"/>' + times(17, (i) => { const k = 1 - i / 17; return `<ellipse class="twirl" style="animation-delay:${(-i * 0.17).toFixed(2)}s" cx="${(190 + 16 * Math.sin(i / 2.6)).toFixed(1)}" cy="${70 + i * 22}" rx="${(14 + 150 * k ** 1.5).toFixed(1)}" ry="${(8 + 20 * k).toFixed(1)}" fill="${['#6b726f', '#7d8480', '#5d6562'][i % 3]}"/>`; }) + cloud(110, 50, 1.6, '#515b58'),
    ground: () => hill(HORIZON + 25, 18, '#6b7049'), front: (r) => blown(r, 34, ['#5e5238', '#7c6c48', '#8a8f5a']) },
  autumn: { sky: ['#8fc3dc', '#fbe9cf'], back: (r) => hill(HORIZON - 20, 60, '#d2a45c') + groves(r, ['#e3b06a', '#dc9a63'], AUTUMN),
    ground: (r) => hill(HORIZON + 30, 18, '#a87b3e') + litter(r, 45, AUTUMN), front: (r) => falling(r, 26, AUTUMN) },
  blossom: { sky: ['#a4d6f0', '#fdeaf1'], back: (r) => hill(HORIZON - 20, 60, '#b4d99a') + groves(r, ['#f9d5e1', '#f6c6d6'], PINK),
    ground: (r) => hill(HORIZON + 30, 18, '#86bd66') + litter(r, 45, PINK), front: (r) => falling(r, 34, PINK) },
  volcano: { sky: ['#4b3541', '#dd8657'], back: () => cloud(290, 95, 1.5, '#54434a') + cloud(400, 45, 1.3, '#645057') + path('M90 440L330 165Q400 195 470 165L720 440Z', '#5b4246') + path('M470 165L720 440H560L440 180Z', '#4a3539'),
    glow: () => '<g class="pulse">' + path('M330 165Q400 195 470 165Q400 148 330 165Z', '#ffd05a') + path('M385 181Q372 250 392 300T372 440H412Q428 350 408 300T412 182Z', '#ff7a2e') + path('M440 176Q462 240 498 290T540 440H562Q540 340 512 285T452 173Z', '#ff9a3c') + '</g>',
    ground: () => hill(HORIZON + 15, 20, '#3a2e33') + '<g fill="none" stroke="#ff7a2e" stroke-width="5" stroke-linecap="round"><path d="M30 500L90 520L130 505L200 540M640 480L690 505L770 495M690 505L720 560M250 590L330 570L380 588"/></g>',
    front: (r) => rising(r, 28, 'fill="#ffb14a" opacity=".75"') },
  underwater: { sky: ['#4fc0de', '#0f5a86'],
    back: () => `<g fill="#ffffff" opacity=".1">${path('M120 0H220L60 600H-120Z', '#ffffff')}${path('M360 0H430L370 600H210Z', '#ffffff')}${path('M600 0H720L760 600H560Z', '#ffffff')}</g>` + hill(HORIZON - 10, 70, '#1f7399'),
    ground: (r) => hill(HORIZON + 45, 22, '#d9c48f') + [[60, 1.2], [135, 0.8], [735, 1.3], [668, 0.7]].map(([x, s]) => [0, 24, 48].map((d, i) => `<path d="M${x + d * s} 530q${-22 * s} ${-35 * s} 0 ${-70 * s}t0 ${-60 * s - i * 14}" fill="none" stroke="${['#2f8f5b', '#3fa86c', '#27794d'][i]}" stroke-width="${11 * s}" stroke-linecap="round"/>`).join('')).join('') + times(12, () => `<ellipse cx="${r(0, 800)}" cy="${r(500, 590)}" rx="${r(5, 13)}" ry="${r(3, 6)}" fill="#bfa873"/>`),
    front: (r) => rising(r, 30, 'fill="#ffffff" fill-opacity=".2" stroke="#ffffff" stroke-width="2" opacity=".7"') },
  space: { sky: ['#070b22', '#23235a'], airless: true, back: (r) => stars(r) + stars(r) + circle(180, 150, 72, '#e0a36a') + path('M112 128Q180 150 248 128L251 146Q180 170 109 146Z', '#c98550') + '<path d="M113 176C40 205 40 215 90 205C160 190 290 140 312 112C322 98 290 102 246 122" fill="none" stroke="#f0d5a8" stroke-width="11" stroke-linecap="round"/>' + circle(480, 90, 20, '#7fb4d8'),
    ground: () => hill(HORIZON + 20, 26, '#a5a8b5') + [[120, 510, 62], [300, 575, 48], [690, 500, 55], [610, 578, 38]].map(([x, y, w]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w / 4}" fill="#868a9a"/><ellipse cx="${x}" cy="${y + 4}" rx="${w * 0.85}" ry="${w / 5.5}" fill="#959aa9"/>`).join('') },
  castle: { sky: ['#7cc0ea', '#e6f3f5'], back: () => cloud(40, 90, 0.8, '#ffffff') + hill(HORIZON - 25, 50, '#93c47d') + CASTLE.map(([x, w, h, roof]) => {
      const top = 430 - h;
      return rect(x, top, w, h + 20, '#b9bcc9') + rect(x + w * 0.72, top, w * 0.28, h + 20, '#a3a7b7') + (roof ? path(`M${x - 10} ${top}L${x + w / 2} ${top - 85}L${x + w + 10} ${top}Z`, '#a8475a') + path(`M${x + w / 2} ${top - 115}l30 10l-30 11Z`, '#ffcc4d') + rect(x + w / 2 - 1.5, top - 115, 3, 34, '#6b5b4b') : times(Math.floor(w / 28), (i) => rect(x + i * 28, top - 14, 16, 15, '#b9bcc9')));
    }).join('') + path('M370 450V385a30 34 0 0 1 60 0V450Z', '#5b4636'),
    glow: (r, dark) => [[213, 285], [213, 350], [571, 285], [571, 350], [392, 235], [310, 370], [475, 370]].map(([x, y]) => archWindow(x, y, dark)).join(''),
    ground: () => hill(HORIZON + 25, 18, '#74b05a') + path('M372 440H428Q440 520 560 600H240Q360 520 372 440Z', '#d9c39a') },
  home: { sky: ['#8fd0f2', '#e2f4fb'], indoors: true,
    // The wall has a real hole for the window, so whatever is in the sky shows through it.
    back: () => '<path fill-rule="evenodd" fill="#e9cfae" d="M0 0H800V470H0ZM525 50V260H765V50Z"/>' + times(9, (i) => rect(20 + i * 96, 0, 5, i > 4 && i < 8 ? 40 : 462, '#e2c49e')) + '<path d="M525 50H765V260H525ZM645 50V260M525 155H765" fill="none" stroke="#fbf6ec" stroke-width="12"/>' + rect(508, 260, 274, 14, '#fbf6ec') +
      rect(95, 85, 150, 110, '#8a5a3c') + rect(107, 97, 126, 86, '#a9d5e8') + path('M107 183L150 130L180 160L200 142L233 183Z', '#6fa36b') +
      rect(0, 448, 800, 22, '#fbf6ec') + rect(40, 350, 130, 14, '#8a5a3c') + rect(52, 364, 10, 100, '#8a5a3c') + rect(148, 364, 10, 100, '#8a5a3c') + path('M82 350L88 312H122L128 350Z', '#d9694f') + path('M105 312C70 300 78 262 84 250C98 268 104 285 105 312C106 280 116 262 132 248C138 280 128 302 105 312Z', '#5c9b5a'),
    ground: () => rect(0, 470, 800, 130, '#b87f52') + times(4, (i) => rect(0, 498 + i * 30, 800, 3, '#a16c43')) + '<ellipse cx="400" cy="535" rx="330" ry="46" fill="#c9566b"/><ellipse cx="400" cy="535" rx="292" ry="37" fill="none" stroke="#f3d9b5" stroke-width="6"/>' },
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
    flash: [1.75, 1.8, 2.05],
    glow: (r, dark, flashing) => (flashing ? circle(610, 190, 420, 'url(#sheet)', 'class="bolt" opacity=".5"') : '') +
      path('M610 110L560 235H598L572 350L662 205H620L652 110Z', '#ffe58a', 'class="bolt"') + rainClouds('#474d60') +
      (flashing ? `<g opacity=".8"><g class="bolt" opacity=".4">${rainClouds('#949bb8')}</g></g>` : ''),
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
const CASTLE = [[290, 220, 100, false], [190, 62, 190, true], [548, 62, 190, true], [365, 70, 230, true]];
const TOWERS = [[0, 90, 230, '#77889a'], [82, 110, 330, '#5f7286'], [190, 80, 190, '#8797a6'], [268, 120, 280, '#6b7d90'], [386, 90, 215, '#7e8fa0'], [474, 110, 350, '#5a6c80'], [582, 88, 240, '#8494a3'], [668, 132, 300, '#677a8d']];

// ---------- lighting ----------
// tint: RGB multipliers for the scene. lamps: circles where a second tint shows instead.
// aside: how far the light source moves to make room for a speech bubble. between: the same, for two characters.
const LIGHTS = {
  day: { sky: 0, tint: null },
  sun: { sky: 0.5, to: ['#45aef0', '#e8f7fd'], daylight: true, tint: [1.08, 1.04, 0.93],
    celestial: () => circle(640, 120, 210, 'url(#sunglow)') + `<g class="spin" stroke="#ffd23f" stroke-width="9" stroke-linecap="round">${times(12, (i) => `<path d="M640 ${i % 2 ? 44 : 34}V52" transform="rotate(${i * 30} 640 120)"/>`)}</g>` + circle(640, 120, 56, '#ffd23f') + circle(640, 120, 46, '#ffe066') },
  night: { sky: 0.82, to: ['#0b1437', '#2c3f78'], dark: true, tint: [0.42, 0.5, 0.82],
    celestial: (r) => stars(r) + path('M668 66A50 50 0 1 0 698 145A42 42 0 1 1 668 66Z', '#fff1b8') },
  sunrise: { sky: 0.75, to: ['#6a5a9c', '#ffb36b'], tint: [1.04, 0.82, 0.72],
    celestial: () => circle(210, 365, 220, 'url(#sunglow)') + circle(210, 365, 66, '#fff0b5') },
  lantern: { sky: 0.85, to: ['#120f2b', '#3a2848'], dark: true, tint: [0.36, 0.33, 0.52], celestial: (r) => stars(r),
    aside: [130, -50], between: [-190, -60], lamps: [[590, 190, 430, [1.15, 0.86, 0.6]]],
    front: () => circle(590, 190, 210, 'url(#warm)') + `<g class="sway"><path d="M590 0V132" stroke="#3b2417" stroke-width="4"/>${rect(565, 130, 50, 12, '#3b2417', 'rx="3"')}<ellipse cx="590" cy="190" rx="64" ry="52" fill="#e0352b"/><ellipse cx="590" cy="190" rx="38" ry="52" fill="#ff6a3a"/><ellipse cx="590" cy="190" rx="14" ry="52" fill="#ffc15e"/>${rect(565, 238, 50, 12, '#3b2417', 'rx="3"')}<path d="M590 250V292M582 250V284M598 250V284" stroke="#ffc15e" stroke-width="4"/></g>` },
  disco: { sky: 0.88, to: ['#150a2e', '#4a1c63'], dark: true, tint: [0.42, 0.3, 0.6],
    aside: [190, 0], lamps: [[400, 400, 260, [1.05, 0.85, 1.1]], [130, 480, 170, [1.2, 0.4, 0.9]], [680, 470, 180, [0.4, 1, 1.2]]],
    front: () => `<g class="beams" opacity=".2">${[['#ff4fa3', 60], ['#ffe04f', 28], ['#4ff0ff', -28], ['#8d6bff', -60]].map(([c, a]) => `<path d="M400 95L340 760H460Z" fill="${c}" transform="rotate(${a} 400 95)"/>`).join('')}</g><path d="M400 0V50" stroke="#ccd6dd" stroke-width="4"/><clipPath id="ball"><circle cx="400" cy="95" r="48"/></clipPath><g clip-path="url(#ball)">${times(64, (i) => rect(352 + (i % 8) * 12, 47 + Math.floor(i / 8) * 12, 11, 11, ['#e1e8ed', '#aab8c2', '#f5f8fa', '#ff9fd0', '#8899a6', '#9ff0ff'][(i * 7 + Math.floor(i / 8) * 3) % 6]))}</g>` },
  rainbow: { sky: 0, tint: null,
    celestial: () => ['#dd2e44', '#f4900c', '#ffcc4d', '#77b255', '#55acee', '#9266cc'].map((c, i) => `<circle cx="400" cy="460" r="${385 - i * 15}" fill="none" stroke="${c}" stroke-width="15.5" opacity=".8"/>`).join('') },
  fireworks: { sky: 0.86, to: ['#0a0f2c', '#33275c'], dark: true, tint: [0.52, 0.46, 0.74], flash: [1.12, 1.02, 1.14],
    celestial: (r) => stars(r),
    aloft: () => burst(645, 130, 115, '#ff6b81', 0) + burst(150, 120, 95, '#ffd34f', -1.6) + burst(410, 85, 75, '#6fe3ff', -3.1) + burst(745, 300, 60, '#b78bff', -2.3) + burst(270, 250, 55, '#7dffb0', -4) },
  campfire: { sky: 0.85, to: ['#0f1230', '#3b2a48'], dark: true, tint: [0.36, 0.34, 0.54], celestial: (r) => stars(r),
    between: [230, 25], lamps: [[170, 480, 520, [1.18, 0.84, 0.56]]],
    front: () => circle(170, 485, 170, 'url(#warm)') + '<g stroke="#5b3a26" stroke-width="17" stroke-linecap="round"><path d="M122 548L218 522M122 522L218 548"/></g><g class="flicker">' + path('M170 425C182 455 214 470 210 505C207 530 190 538 170 538S132 530 130 505C128 482 146 476 150 452C158 462 166 450 170 425Z', '#ff7a2e') + path('M172 462C178 482 196 490 193 512C191 530 182 536 170 536S149 530 148 512C148 498 160 494 162 480C167 486 172 476 172 462Z', '#ffc94d') + '</g>' },
  galaxy: { sky: 0.9, to: ['#060920', '#2b2a5e'], dark: true, tint: [0.42, 0.46, 0.78],
    celestial: (r) => '<g filter="url(#blur)" transform="rotate(-24 400 210)"><ellipse cx="400" cy="210" rx="560" ry="75" fill="#7a6bd0" opacity=".45"/><ellipse cx="400" cy="205" rx="480" ry="34" fill="#e8b8d8" opacity=".5"/><ellipse cx="430" cy="215" rx="260" ry="14" fill="#fff3dc" opacity=".6"/></g>' + stars(r) + stars(r) + `<g transform="rotate(-24 400 210)">${times(110, () => { const x = r(-80, 880); return circle(x, r(150, 270), r(0.6, 2), '#ffffff', `opacity="${r(0.4, 1)}"`); })}</g>` },
  spotlight: { sky: 0.93, to: ['#08080f', '#1a1a26'], dark: true, tint: [0.24, 0.24, 0.33],
    aside: [170, 0], lamps: [[400, 420, 300, [1.12, 1.08, 1]]], pairLamps: [[205, 420, 260, [1.12, 1.08, 1]], [595, 420, 260, [1.12, 1.08, 1]]],
    front: (r, pair) => pair
      ? path('M385 0H400L360 540Q205 600 50 540Z', '#fff6dc', 'opacity=".13"') + path('M400 0H415L750 540Q595 600 440 540Z', '#fff6dc', 'opacity=".13"')
      : path('M385 0H415L590 540Q400 610 210 540Z', '#fff6dc', 'opacity=".13"') },
};
const burst = (x, y, size, colour, delay) => `<radialGradient id="halo${colour.slice(1)}"><stop stop-color="${colour}" stop-opacity=".4"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient><g class="burst" style="animation-delay:${delay}s" stroke="${colour}" stroke-width="4" stroke-linecap="round">${times(16, (i) => {
  const a = (i / 16) * 2 * Math.PI, at = (k) => `${(x + Math.cos(a) * size * k).toFixed(1)} ${(y + Math.sin(a) * size * k).toFixed(1)}`;
  return `<path d="M${at(0.3)}L${at(i % 2 ? 0.75 : 0.95)}"/>`;
})}${circle(x, y, size * 0.12, '#ffffff', 'stroke="none"')}${circle(x, y, size * 2.4, `url(#halo${colour.slice(1)})`, 'stroke="none"')}</g>`;
const stars = (r) => times(60, () => circle(r(0, 800), r(0, 380), r(0.8, 2.4), '#ffffff', `opacity="${r(0.4, 1)}"`));
const tintFilter = (id, [r, g, b]) => `<filter id="${id}" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feColorMatrix values="${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/></filter>`;

const STYLE = `<style>
.rain{animation:rain .7s linear infinite}.snow{animation:snow 9s linear infinite}
.drift{animation:drift 14s ease-in-out infinite alternate}.bob{animation:bob 3.5s ease-in-out infinite alternate}
.wave{animation:wave 5s linear infinite}.wave2{animation:wave 8s linear infinite reverse}
.sway{transform-origin:590px 0;animation:sway 4s ease-in-out infinite alternate}
.beams{transform-origin:400px 95px;animation:sway 5s ease-in-out infinite alternate}
.drift2{animation:drift 9s ease-in-out infinite alternate-reverse}.gust{animation:gust 4s linear infinite}
.breeze{animation:breeze 3.5s ease-in-out infinite}.twirl{animation:twirl 1.1s ease-in-out infinite alternate}
.spin{transform-origin:640px 120px;animation:spin 60s linear infinite}
.rise{animation:rise 12s linear infinite}.pulse{animation:pulse 5s ease-in-out infinite alternate}/* Peaks follow the delays of the five bursts. Keep them soft and well under three a second: faster can trigger seizures. */
.flash{animation:flash 5s ease-in-out infinite}
.burst{transform-box:fill-box;transform-origin:center;animation:burst 5s ease-out infinite}
.flicker{transform-origin:170px 540px;animation:flicker 1.4s ease-in-out infinite alternate}
.bolt{animation:bolt 7s ease-in-out infinite}
@keyframes rain{to{transform:translate(-150px,600px)}}@keyframes snow{to{transform:translateY(600px)}}
@keyframes drift{from{transform:translateX(-60px)}to{transform:translateX(60px)}}
@keyframes bob{from{transform:translateY(-6px) rotate(-1deg)}to{transform:translateY(10px) rotate(1deg)}}
@keyframes wave{to{transform:translateX(100px)}}@keyframes sway{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}
@keyframes gust{to{transform:translateX(800px)}}@keyframes breeze{0%{transform:translateX(-90px);opacity:0}35%,60%{opacity:.75}100%{transform:translateX(110px);opacity:0}}
@keyframes twirl{from{transform:translateX(-9px)}to{transform:translateX(9px)}}@keyframes spin{to{transform:rotate(360deg)}}
@keyframes rise{to{transform:translateY(-600px)}}@keyframes pulse{from{opacity:.6}to{opacity:1}}
@keyframes flash{0%,100%{opacity:.04}9%{opacity:.65}19%{opacity:.1}29%{opacity:.35}37%{opacity:.1}47%{opacity:.45}54%{opacity:.18}63%{opacity:.38}69%{opacity:.18}78%{opacity:.55}}
@keyframes burst{0%{transform:scale(.1);opacity:0}8%{opacity:1}35%{transform:scale(1);opacity:1}75%,100%{transform:translateY(14px) scale(1.12);opacity:0}}
@keyframes flicker{from{transform:scale(1,.94)}to{transform:scale(.95,1.06)}}
@keyframes bolt{0%,62%,82%,100%{opacity:0}64%{opacity:1}67%{opacity:.35}70%{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

const open = (title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${escapeXml(title)}</title>`;

/** Draw a parsed scene. Pure: the same scene always gives the same SVG text. words: false leaves the bubble blank. */
export function render(scene, { words = true } = {}) {
  const r = randomFrom(scene.picture); // not the speech, so new words keep the same backdrop
  const envName = scene.environment?.name ?? 'meadow';
  const env = ENVIRONMENTS[envName], light = LIGHTS[scene.lighting?.name ?? 'day'];
  // Sunshine turns the sky blue, but only where there is air.
  const skyShift = env.airless && light.daylight ? 0 : light.sky;
  const sky = env.sky.map((c, i) => (skyShift ? mix(c, light.to[i], skyShift) : c));
  const pair = Boolean(scene.partner), speaking = !pair && Boolean(scene.speech), cast = { pair, speaking };
  const [dx, dy] = (pair ? light.between : speaking && light.aside) || [0, 0];
  // Lightning lights the scene, but not on top of fireworks: together they could flash too fast to be safe.
  const strikes = Boolean(env.flash && !light.flash);
  // Fireworks go off in front of clouds and buildings, unless they are seen through a window.
  const aloft = light.aloft?.() ?? '';
  const lamps = ((pair && light.pairLamps) || light.lamps || []).map(([x, y, ...rest]) => [x + dx, y + dy, ...rest]);

  // Paint a layer in ambient light, then again inside each lamp's pool of light.
  const lit = (id, content) => {
    if (!content || !(light.tint || strikes)) return content;
    return `<g${light.tint ? ' filter="url(#ambient)"' : ''}><g id="${id}">${content}</g></g>` +
      lamps.map((_, i) => `<g mask="url(#pool${i})"><g filter="url(#lamp${i})"><use href="#${id}"/></g></g>`).join('') +
      // A brighter copy that fades in with each firework. Still pictures show it part lit.
      (light.flash ? `<g opacity="${env.indoors ? 0.4 : 0.75}"><g class="flash" opacity=".3"><g filter="url(#flash)"><use href="#${id}"/></g></g></g>` : '') +
      (strikes ? `<g opacity="${light.dark ? 0.45 : 0.7}"><g class="bolt" opacity=".4"><g filter="url(#strike)"><use href="#${id}"/></g></g></g>` : '');
  };
  const defs = `<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".75" stop-color="${sky[1]}"/></linearGradient>` +
    `<radialGradient id="warm"><stop stop-color="#ffb347" stop-opacity=".6"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="sunglow"><stop offset=".2" stop-color="#ffe07a" stop-opacity=".85"/><stop offset="1" stop-color="#ffe07a" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="pool"><stop offset=".25" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="ground"><rect y="${FEET}" width="${W}" height="${H - FEET}"/></clipPath><filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>` +
    (light.tint ? tintFilter('ambient', light.tint) : '') +
    (light.flash ? tintFilter('flash', light.flash) : '') +
    (strikes ? tintFilter('strike', env.flash) + '<radialGradient id="sheet"><stop stop-color="#dfe6ff" stop-opacity=".6"/><stop offset="1" stop-color="#dfe6ff" stop-opacity="0"/></radialGradient>' : '') +
    lamps.map(([x, y, radius, tint], i) => tintFilter(`lamp${i}`, tint) + `<mask id="pool${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${circle(x, y, radius, 'url(#pool)')}</mask>`).join('');

  return open(scene.words) +
    '<!-- Subject art: Twemoji (c) Twitter, Inc and other contributors, CC-BY 4.0, modified. -->' +
    `${STYLE}<defs>${defs}</defs>${rect(0, 0, W, H, 'url(#sky)')}` +
    (light.celestial?.(r) ?? '') +
    (env.indoors ? aloft : '') +
    lit('back', env.back(r)) +
    (env.glow?.(r, light.dark, strikes) ?? '') +
    (env.indoors ? '' : aloft) +
    lit('fore', env.ground(r) + (pair ? mirrored(subject(scene.subject, envName, cast)) + subject(scene.partner, envName, cast) : subject(scene.subject, envName, cast)) + (env.after?.(r) ?? '')) +
    (env.front ? `<g opacity="${light.dark ? 0.55 : 1}">${env.front(r)}</g>` : '') +
    (light.front ? `<g transform="translate(${dx} ${dy})">${light.front(r, pair)}</g>` : '') +
    bubbles(scene).map((b) => drawBubble(b, words)).join('') + '</svg>\n';
}

/** A picture for sentences that do not parse, so a broken <img> still explains itself. */
export function renderError(message) {
  return open(message) + rect(0, 0, W, H, '#f1ece2') +
    `<text x="400" y="270" text-anchor="middle" font-size="110" fill="#b9ad98" font-family="Georgia,serif">?</text>` +
    `<text x="400" y="350" text-anchor="middle" font-size="25" fill="#4a4338" font-family="system-ui,sans-serif">${escapeXml(message)}</text></svg>\n`;
}
