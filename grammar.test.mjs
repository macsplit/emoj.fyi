import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { parse, toPath, LEXICON } from './grammar.mjs';
import { render, speechLayout } from './render.mjs';
import { forget, limited } from './limit.mjs';
import { handle } from './server.mjs';

const of = (role) => LEXICON.filter((x) => x.role === role);

test('order, separators, selectors and aliases all reach one canonical form', () => {
  for (const s of ['🦊🌧️🏮', '🏮🦊🌧️', '/🌧/🦊/🏮', '🦊+🌧+🏮']) assert.equal(parse(s).canonical, '🦊\u{1F327}🏮');
  assert.equal(parse('🐶🌛').canonical, '🐕🌙');
  assert.equal(parse('🦊🌧️🏮').words, 'a fox in the rain by lantern light');
});

test('bad sentences fail with the right status', () => {
  for (const [s, status] of [['🍕', 404], ['fox', 404], ['🐈‍⬛', 404], ['🌧️', 400], ['', 400], ['🦊🐕🐈', 400], ['🦊🌧️❄️', 400], ['🦊'.repeat(99), 400]]) {
    assert.throws(() => parse(s), { status }, s);
  }
});

test('speech is free text after the marker', () => {
  const s = parse('🏮🦊/💬/  and/or 🐕\n #1? ');
  assert.equal(s.speech, 'and/or 🐕 #1?');
  assert.equal(s.canonical, '🦊🏮/💬and/or 🐕 #1?');
  assert.equal(parse(s.canonical).canonical, s.canonical);
  assert.equal(decodeURIComponent(toPath(s.canonical)), '/' + s.canonical);
  assert.equal(parse('🦊💬').canonical, '🦊');
  assert.equal(parse('🦊💬\u202Eabc').speech, 'abc');
  assert.equal(parse('🦊💬' + '👩‍🚀'.repeat(140)).speech.length, 700);
  assert.throws(() => parse('🦊💬' + 'x'.repeat(141)), { status: 400 });
  assert.throws(() => parse('💬hello'), { status: 400 });
});

test('two characters talk in order', () => {
  const s = parse('🌧️🦊🏮🐕/💬Hi / there/💬Hello');
  assert.deepEqual([s.subject.name, s.partner.name, s.speech, s.reply], ['fox', 'dog', 'Hi / there', 'Hello']);
  assert.equal(s.canonical, '🦊🐕\u{1F327}🏮/💬Hi / there/💬Hello');
  assert.equal(s.words, 'a fox and a dog in the rain by lantern light, the fox saying “Hi / there” and the dog saying “Hello”');
  assert.notEqual(parse('🐕🦊').canonical, parse('🦊🐕').canonical);
  assert.equal(parse('🦊🦊').words, 'a fox and another fox');
  const quiet = parse('🦊🐕/💬/💬Hello');
  assert.deepEqual([quiet.speech, quiet.reply, quiet.canonical], ['', 'Hello', '🦊🐕/💬/💬Hello']);
  assert.equal(parse('🦊🐕/💬Hi/💬').canonical, '🦊🐕/💬Hi');
  assert.equal(parse('🦊/💬one/💬two').speech, 'one/💬two'); // links made before there were pairs
  assert.throws(() => parse('🦊🐕/💬Hi/💬' + 'x'.repeat(141)), { status: 400 });
});

test('bubbles in a pair stay in their own halves', () => {
  for (const s of of('subject')) for (const text of ['Hi', 'W'.repeat(140), '漢'.repeat(140), 'some words '.repeat(12)]) {
    const [left, right] = speechLayout(parse(`${s.emoji}${s.emoji}/💬${text}/💬${text}`));
    assert.ok(left.x + left.w / 2 < 400 && right.x - right.w / 2 > 400 && right.x + right.w / 2 < 792 && left.x - left.w / 2 > 8, `${s.name} ${text.slice(0, 5)}`);
    assert.ok(right.y - right.h / 2 >= 8, `${s.name} ${text.slice(0, 5)} top`);
  }
});

test('bubbles stay on the canvas for every subject, whatever the text', () => {
  for (const s of of('subject')) for (const text of ['Hi', 'W'.repeat(140), '漢'.repeat(140), '👩‍🚀'.repeat(140), 'some words '.repeat(12)]) {
    const svg = render(parse(`${s.emoji}💬${text}`));
    const box = svg.match(/<path d="M([\d.-]+) ([\d.-]+)H[^>]*stroke="#26231e"/);
    assert.ok(box[1] - 24 >= 8 && box[2] >= 8, `${s.name} ${text.slice(0, 5)}: ${box[1]},${box[2]}`);
    assert.doesNotMatch(svg, /undefined|NaN/);
  }
});

test('HTTP: canonical 200, others redirect, errors are escaped pictures', async (t) => {
  const server = createServer(handle).listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const get = (p, o) => fetch(`http://127.0.0.1:${server.address().port}${p}`, { redirect: 'manual', headers: { accept: 'image/*' }, ...o });
  const canonical = toPath(parse('🦊🌧️🏮').canonical);
  assert.doesNotMatch(canonical, /%EF%B8%8F/);
  const ok = await get(canonical);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('content-type'), /svg/);
  assert.equal((await get(canonical, { headers: { accept: 'image/*', 'if-none-match': ok.headers.get('etag') } })).status, 304);
  const moved = await get('/🏮/🌧/🦊');
  assert.equal(moved.status, 301);
  assert.equal(moved.headers.get('location'), canonical);
  const bad = await get('/%3Cscript%3E');
  assert.equal(bad.status, 404);
  assert.doesNotMatch(await bad.text(), /<script|<</);
  assert.match(await (await get('/' + encodeURIComponent('🍕'))).text(), /“🍕” is not/);
  const say = '/' + encodeURIComponent('🦊') + '/' + encodeURIComponent('💬');
  // fetch() drops a bare trailing "?", which browsers send, so make this request by hand.
  const asked = await new Promise((ok) => request({ port: server.address().port, host: '127.0.0.1', path: '/svg' + say + 'Ready?' }, async (res) => ok(await res.setEncoding('utf8').reduce((a, b) => a + b, ''))).end());
  assert.match(asked, /^$/); // redirected to the encoded form
  assert.match(await (await get(say + 'Ready?utm_source=x')).text(), />Ready</);
  const hostile = await (await get(say + encodeURIComponent('</text><script>&'))).text();
  assert.doesNotMatch(hostile, /<script/);
  assert.equal((await get('/%FF')).status, 400);
  assert.equal((await get('/')).status, 200);
});

test('PNG and link previews', async (t) => {
  const server = createServer(handle).listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const path = toPath('🦊\u{1F327}🏮/💬Say "hi" & <go> $& 🎉');
  // Preview bots send */* or nothing useful; browsers opening a link ask for text/html as well as images.
  for (const accept of ['*/*', 'text/html,image/avif,image/webp,*/*;q=0.8']) {
    const res = await fetch(base + path, { headers: { accept } });
    assert.match(res.headers.get('content-type'), /html/);
    assert.equal(res.headers.get('vary'), 'accept');
    const html = await res.text();
    assert.doesNotMatch(html, /<go>/);
    assert.match(html, /og:title" content="A fox[^"]*\$&#38;/);
    const image = html.match(/og:image" content="([^"]+)"/)[1].replaceAll('&#39;', "'");
    assert.equal(image, `${base}/png${path}`);
    const png = await fetch(image);
    assert.equal(png.headers.get('content-type'), 'image/png');
    const bytes = Buffer.from(await png.arrayBuffer());
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1200, 900]);
    assert.ok(bytes.length < 400_000);
  }
  const moved = await fetch(base + '/png/🏮/🦊', { redirect: 'manual' });
  assert.equal(moved.headers.get('location'), '/png' + toPath('🦊🏮'));
  const bad = await fetch(base + '/png/🍕');
  assert.deepEqual([bad.status, bad.headers.get('content-type')], [404, 'image/png']);
});

test('new PNGs are rate limited per client, cached ones are not', async (t) => {
  const server = createServer(handle).listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const get = (path, ip) => fetch(`http://127.0.0.1:${server.address().port}/png${path}`, { headers: { 'cf-connecting-ip': ip } });
  const statuses = [];
  for (let i = 0; i < 32; i++) { const r = await get('/🍕' + i, '192.0.2.1'); statuses.push(r.status); await r.arrayBuffer(); }
  assert.equal(statuses[0], 404);
  assert.equal(statuses.at(-1), 429);
  assert.equal((await get(toPath('🦊'), '192.0.2.2')).status, 200);
  assert.equal((await get(toPath('🦊'), '192.0.2.1')).status, 200); // already drawn
  const burst = await Promise.all(Array.from({ length: 25 }, (_, i) => get('/🍕x' + i, '198.51.100.' + i)));
  assert.ok(burst.some((r) => r.status === 503) && burst.some((r) => r.status === 404));
});

test('the rate limiter forgets addresses after a minute', async () => {
  await limited('203.0.113.9', async () => {});
  assert.ok(forget() >= 1);
  assert.equal(forget(Date.now() + 60_000), 0);
});
