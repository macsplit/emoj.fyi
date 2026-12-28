// The language: each emoji has exactly one role, so order never matters.
// A sentence is one subject, plus at most one environment and one lighting.
// After 💬 the rest of the path is what the subject says, as free text.
const e = (role) => ([emoji, name, words, extra = {}]) => ({ role, emoji, name, words, ...extra });

export const LEXICON = [
  ...[
    ['🦊', 'fox', 'a fox', { mouth: [6, 15] }],
    ['🐕', 'dog', 'a dog', { mouth: [0, 10] }],
    ['🐈', 'cat', 'a cat', { mouth: [0, 14] }],
    ['🐇', 'rabbit', 'a rabbit', { mouth: [0, 21], size: 0.8 }],
    ['🦔', 'hedgehog', 'a hedgehog', { mouth: [4, 20], size: 0.7 }],
    ['🐢', 'turtle', 'a turtle', { mouth: [0, 18], size: 0.85 }],
    ['🦉', 'owl', 'an owl', { mouth: [3, 12], size: 0.8 }],
    ['🦆', 'duck', 'a duck', { mouth: [0, 11], size: 0.8, feet: 30.5 }],
    ['🐧', 'penguin', 'a penguin', { mouth: [13, 5], size: 0.9 }],
    ['🐘', 'elephant', 'an elephant', { mouth: [0, 17], size: 1.3 }],
    ['🦌', 'deer', 'a deer', { mouth: [12, 17], size: 1.15 }],
    ['🐿️', 'chipmunk', 'a chipmunk', { mouth: [0, 10], size: 0.7 }],
    ['🦖', 'dinosaur', 'a dinosaur', { mouth: [0, 10], size: 1.35 }],
    ['🐓', 'chicken', 'a chicken', { mouth: [1.5, 11], size: 0.8 }],
    ['🐖', 'pig', 'a pig', { mouth: [0, 20] }],
    ['🐄', 'cow', 'a cow', { mouth: [0, 14], size: 1.15 }],
    ['🐌', 'snail', 'a snail', { mouth: [2.5, 15], size: 0.6 }],
    ['🦩', 'flamingo', 'a flamingo', { mouth: [0, 12], size: 1.1 }],
    ['🦚', 'peacock', 'a peacock', { mouth: [15, 14] }],
    ['🤖', 'robot', 'a robot', { mouth: [7, 15], size: 1.1 }],
  ].map(e('subject')),
  ...[
    ['🌧️', 'rain', 'in the rain'], ['❄️', 'snow', 'in the snow'],
    ['🌫️', 'fog', 'in the fog'], ['⛈️', 'storm', 'in a thunderstorm'],
    ['🏜️', 'desert', 'in the desert'], ['🌊', 'sea', 'out at sea'],
    ['🌲', 'forest', 'in the forest'], ['🏙️', 'city', 'in the city'],
  ].map(e('environment')),
  ...[
    ['🌙', 'night', 'under the moon'], ['🌅', 'sunrise', 'at sunrise'],
    ['🏮', 'lantern', 'by lantern light'], ['🪩', 'disco', 'at the disco'],
    ['🌈', 'rainbow', 'beneath a rainbow'],
  ].map(e('lighting')),
];

const ALIASES = {
  '🐶': '🐕', '🐱': '🐈', '🐰': '🐇', '🐮': '🐄', '🐷': '🐖', '🐔': '🐓',
  '🌨️': '❄️', '☃️': '❄️', '🌩️': '⛈️', '🌵': '🏜️', '🌳': '🌲', '🌃': '🏙️',
  '🌛': '🌙', '🌕': '🌙', '🌄': '🌅',
};

// Ignore variation selectors and skin tones when looking a token up.
const bare = (s) => s.replace(/[\uFE0E\uFE0F]|\u{1F3FB}|\u{1F3FC}|\u{1F3FD}|\u{1F3FE}|\u{1F3FF}/gu, '');
const TABLE = new Map(LEXICON.map((x) => [bare(x.emoji), x]));
for (const [from, to] of Object.entries(ALIASES)) TABLE.set(bare(from), TABLE.get(bare(to)));

const ROLES = ['subject', 'environment', 'lighting'];
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

export class GrammarError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const SPEECH = '💬', MAX_SPEECH = 140;

// One line of clean text: no control or text-direction characters, single spaces.
const tidy = (s) => s.normalize('NFC').replace(/\s+/gu, ' ')
  .replace(/[\p{Cc}\p{Cs}\u200E\u200F\u202A-\u202E\u2066-\u2069\uFFFE\uFFFF]/gu, '').trim();

/** Percent-encode a sentence as a URL path, keeping its slashes. */
export const toPath = (sentence) => '/' + sentence.split('/').map(encodeURIComponent).join('/');

/** Parse decoded text such as "🏮/🦊🌧" into { subject, environment, lighting, speech, picture, canonical, words }. */
export function parse(sentence) {
  const at = sentence.indexOf(SPEECH);
  const text = at < 0 ? sentence : sentence.slice(0, at);
  const speech = at < 0 ? '' : tidy(sentence.slice(at + SPEECH.length).replace(/^\uFE0F?\/?/u, ''));
  if ([...segmenter.segment(speech)].length > MAX_SPEECH || speech.length > MAX_SPEECH * 8) {
    throw new GrammarError(400, `Speech is limited to ${MAX_SPEECH} characters.`);
  }
  if (text.length > 100) throw new GrammarError(400, 'That sentence is too long.');
  const scene = {};
  for (const { segment } of segmenter.segment(text)) {
    if (/^[\s/+]*$/.test(segment)) continue;
    const entry = TABLE.get(bare(segment));
    if (!entry) throw new GrammarError(404, `“${segment}” is not in the vocabulary.`);
    const existing = scene[entry.role];
    if (existing && existing !== entry) {
      throw new GrammarError(400, `Only one ${entry.role} allowed: ${existing.name} or ${entry.name}?`);
    }
    scene[entry.role] = entry;
  }
  if (!scene.subject) throw new GrammarError(400, 'A sentence needs a subject, such as 🦊.');
  const used = ROLES.map((r) => scene[r]).filter(Boolean);
  const picture = used.map((x) => x.emoji).join('');
  return {
    ...scene,
    speech,
    picture,
    canonical: picture + (speech && `/${SPEECH}${speech}`),
    words: used.map((x) => x.words).join(' ') + (speech && `, saying “${speech}”`),
  };
}
