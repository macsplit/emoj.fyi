import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, LEXICON } from './grammar.mjs';
import { render } from './render.mjs';

const of = (role) => LEXICON.filter((x) => x.role === role);

test('every scene renders deterministically', () => {
  let full = 0, all = 0;
  for (const s of of('subject')) for (const e of [null, ...of('environment')]) for (const l of [null, ...of('lighting')]) {
    const scene = parse([s, e, l].filter(Boolean).map((x) => x.emoji).join(''));
    const svg = render(scene);
    assert.equal(svg, render(scene));
    assert.doesNotMatch(svg, /undefined|NaN/);
    all++; if (e && l) full++;
  }
  assert.deepEqual([full, all], [9000, 10450]);
});

test('every pair of characters renders', () => {
  const places = [null, ...of('environment')], lights = [null, ...of('lighting')];
  let i = 0;
  for (const a of of('subject')) for (const b of of('subject')) {
    const [env, light] = [places[i % places.length], lights[i % lights.length]];
    i++;
    assert.doesNotMatch(render(parse([a, b, env, light].filter(Boolean).map((x) => x.emoji).join('') + '/💬Hi/💬Hello')), /undefined|NaN/);
  }
  assert.equal(i, 2500);
});
