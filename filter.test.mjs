import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { isBlocked } from './filter.mjs';
import { toPath } from './grammar.mjs';
import { handle } from './server.mjs';

test('disguised slurs are caught', () => {
  for (const s of ['retard', 'what a RETARD!', 'r3tard', 'r e t a r d', 'r.e.t.a.r.d', 'ret\u200Bard', 'rétard', 'retaaaard', 'ｒｅｔａｒｄ']) assert.ok(isBlocked(s), s);
});

test('innocent words and ordinary swearing get through', () => {
  for (const s of ['Ship it on Friday', 'Scunthorpe, Sussex and Penistone', 'grape drapes', 'my therapist', 'a skyscraper', 'rapeseed oil', 'Je suis en retard', 'el gato negro',
    'a chink in the armour', 'Dick Van Dyke', 'raccoon', 'spice', 'snigger', 'niggle', 'Nigeria and Niger', 'about above', 'an aboriginal elder', 'fagioli', 'flag', 'fire retardant', 'Fagin', 'Offa’s Dyke', 'he rapped', 'rappelling', 'niggardly',
    'what the fuck', 'oh shit', 'a b c d e', 'I a m', '会議は午後三時', 'مرحبا', '🎉🎉', '', 'U R A * star', '50% off @ 3pm']) assert.ok(!isBlocked(s), s);
});

test('a blocked scene is refused everywhere, without repeating it', async (t) => {
  const server = createServer(handle).listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  t.after(() => { server.closeAllConnections(); server.close(); });
  for (const scene of ['🦊/💬r3tard', '🦊🐕/💬Hi/💬r3tard']) for (const prefix of ['', '/svg', '/png']) {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${prefix}${toPath(scene)}`, { redirect: 'manual' });
    assert.equal(res.status, 422);
    assert.doesNotMatch(await res.text(), /r3tard/);
  }
});
