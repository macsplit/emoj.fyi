// Keeps slurs and sexual violence out of the bubbles. Ordinary swearing is allowed.
// No list catches everyone who is determined; this stops the obvious cases.
import { DataSet, RegExpMatcher, englishDataset, englishRecommendedTransformers, parseRawPattern } from 'obscenity';
import { GrammarError } from './grammar.mjs';

// Rude, or innocent in another language, but not hateful. Everything else the library knows is blocked.
const ALLOWED = new Set(`anal anus arse ass bastard bitch blowjob bollocks boob buttplug cock cuck cum cunt deepthroat dick dildo dyke
  doggystyle,double penetration,ejaculate felch fellatio,finger bang,fisting fuck gangbang handjob hentai hooker,jerk off,jizz
  lubejob masturbate negro orgasm orgy penis piss porn prick pussy scat semen sex shit slut tit turd twat vagina wank whore`
  .split(/,|\n/).flatMap((x) => (/^(double|finger|jerk) /.test(x.trim()) ? [x.trim()] : x.trim().split(/\s+/))));
const INNOCENT = ['en retard', 'chink in the', 'chinks in the', 'rapeseed', 'oilseed rape', 'snigger',
  // Found by running a dictionary through the filter.
  'fagin', 'fagioli', 'fagott', 'fagaceous', 'rapped', 'rappel', 'rappee', 'retardant', 'retarder', 'niggard', 'spasticity',
  'chinkapin', 'chinkiang', 'trengganu'];

const words = new DataSet().addAll(englishDataset).removePhrasesIf((p) => ALLOWED.has(p.metadata?.originalWord));
// More words, kept out of the public code: BLOCKED_WORDS="one,two". They match whole words only.
for (const word of (process.env.BLOCKED_WORDS ?? '').split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[\p{L}\d ]+$/u.test(x))) {
  words.addPhrase((p) => p.setMetadata({ originalWord: word }).addPattern(parseRawPattern(`|${word}|`)));
}
const built = words.build();
const matcher = new RegExpMatcher({ ...built, ...englishRecommendedTransformers, whitelistedTerms: [...(built.whitelistedTerms ?? []), ...INNOCENT] });

// Undo cheap disguises: accents, invisible characters and s p a c e d - o u t letters.
const plain = (s) => s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '')
  .replace(/(?<![\p{L}\d])[\p{L}\d](?:[\s._*-]+[\p{L}\d](?![\p{L}\d])){2,}/gu, (run) => run.replace(/[\s._*-]+/g, ''));

export const isBlocked = (text) => Boolean(text) && matcher.hasMatch(plain(text));

/** Refuse a parsed scene whose bubbles say something hateful. */
export function checkSpeech({ speech, reply }) {
  if ([speech, reply, `${speech} ${reply}`].some(isBlocked)) throw new GrammarError(422, 'Sorry, we can’t draw that one.');
}
