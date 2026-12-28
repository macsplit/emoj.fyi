import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parse, toPath, GrammarError, LEXICON, SPEECH } from './grammar.mjs';
import { checkSpeech } from './filter.mjs';
import { render, renderError, escapeXml } from './render.mjs';
import { BusyError, clientOf } from './limit.mjs';
import { toPng, errorPng, WIDTH, HEIGHT } from './png.mjs';

const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const grammar = readFileSync(new URL('./grammar.mjs', import.meta.url), 'utf8'); // shared with the playground
const lexicon = JSON.stringify(LEXICON.map(({ role, emoji, name, words }) => ({ role, emoji, name, words })));
const HTML = { 'content-type': 'text/html; charset=utf-8' };
// Any site may embed or read the pictures: they are public, and there are no logins or cookies to protect.
const SHARED = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
const PNG = { ...SHARED, 'content-type': 'image/png', 'x-content-type-options': 'nosniff' };
const SVG = {
  ...SHARED,
  'content-type': 'image/svg+xml; charset=utf-8',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
  'x-content-type-options': 'nosniff',
};

// og:image must be an absolute URL. Set PUBLIC_URL when hosting; otherwise trust a well-formed Host header.
function origin(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, '');
  const host = req.headers.host ?? '';
  return 'http://' + (/^[\w.-]+(:\d+)?$|^\[[\da-f:]+\](:\d+)?$/i.test(host) ? host : 'localhost');
}

// The playground, opened on this scene, with the tags chat apps read to build a preview.
function sharePage(req, scene) {
  const base = origin(req), path = toPath(scene.canonical);
  const title = scene.words[0].toUpperCase() + scene.words.slice(1);
  const tags = {
    'og:type': 'website', 'og:site_name': 'Emoji grammar', 'og:title': title, 'og:url': base + path,
    'og:image': `${base}/png${path}`, 'og:image:type': 'image/png', 'og:image:width': WIDTH, 'og:image:height': HEIGHT, 'og:image:alt': title,
  };
  const head = `<title>${escapeXml(title)}</title>\n<meta name="twitter:card" content="summary_large_image">\n` +
    Object.entries(tags).map(([k, v]) => `<meta property="${k}" content="${escapeXml(String(v))}">`).join('\n');
  return page.replace('<title>Emoji grammar</title>', () => head);
}

export const handle = (req, res) => respond(req, res).catch((err) => {
  const busy = err instanceof BusyError;
  if (!busy) console.error(err);
  if (res.headersSent) return res.destroy();
  res.writeHead(busy ? err.status : 500, { 'content-type': 'text/plain', 'cache-control': 'no-store', ...(busy && { 'retry-after': '60' }) });
  res.end(busy ? err.message : 'Something broke.');
});

async function respond(req, res) {
  const send = (status, headers, body = '') => {
    res.writeHead(status, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { allow: 'GET, HEAD' });
  const raw = req.url.split('?')[0];
  if (raw === '/') return send(200, HTML, sharePage(req, parse('🦊🌧️🏮/💬Ship it on Friday'))); // the playground's opening scene
  if (raw === '/grammar.mjs') return send(200, { 'content-type': 'text/javascript; charset=utf-8' }, grammar);
  if (raw === '/lexicon.json') return send(200, { 'content-type': 'application/json' }, lexicon);
  if (raw === '/favicon.ico') return send(204, {});

  // /png/… and /svg/… are always images. A plain sentence is an image inside <img>, and a page
  // for people and for link-preview bots, which do not ask for image types.
  const [, prefix = '', rest] = raw.match(/^(\/png|\/svg)?\/(.*)$/s) ?? [, '', ''];
  const accept = req.headers.accept ?? '';
  const format = prefix.slice(1) || (/image\//.test(accept) && !/text\/html/.test(accept) ? 'svg' : 'html');
  const type = { png: PNG, svg: SVG, html: HTML }[format];
  // Visitors write the words, so keep scenes out of search results. (robots.txt would also block previews.)
  const vary = { 'x-robots-tag': 'noindex', ...(prefix ? {} : { vary: 'accept' }) };
  try {
    let text;
    try { text = decodeURIComponent(rest); } catch { throw new GrammarError(400, 'That URL is not valid UTF-8.'); }
    // A hand-typed “💬Ready?” arrives as an empty query string; give the question mark back.
    const asked = text.includes(SPEECH) && req.url.endsWith('?');
    const scene = parse(asked ? text + '?' : text);
    checkSpeech(scene);
    if (text !== scene.canonical) return send(301, { ...(format !== 'html' && SHARED), ...vary, location: prefix + toPath(scene.canonical) });
    const body = format === 'png' ? await toPng(scene, clientOf(req)) : format === 'svg' ? render(scene) : sharePage(req, scene);
    const etag = `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`;
    const headers = { ...type, ...vary, etag, 'cache-control': 'public, max-age=300' };
    if (req.headers['if-none-match'] === etag) return send(304, headers);
    send(200, headers, body);
  } catch (err) {
    if (!(err instanceof GrammarError)) throw err;
    const body = format === 'png' ? await errorPng(err.message, clientOf(req)) : format === 'svg' ? renderError(err.message) : page;
    send(err.status, { ...type, ...vary, 'cache-control': 'no-store' }, body);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 8033), host = process.env.HOST ?? '127.0.0.1';
  createServer(handle).listen(port, host, () => console.log(`Emoji grammar on http://${host}:${port}/`));
}
