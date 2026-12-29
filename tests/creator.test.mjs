import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrompt, creatorPrompt } from '../src/creatures/recipe.js';

const configs = [
  { base: 'fox', legs: '4', coat: 'fur', color: 'red', horns: 'none', wings: 'none', hooves: false, chemistry: 'carbon', behavior: 'friendly' },
  { base: 'dragon', legs: '4', coat: 'scales', color: '', horns: 'large', wings: 'bat', hooves: false, chemistry: 'sulfur', behavior: 'aggressive' },
  { base: 'spider', legs: '8', coat: 'none', color: 'grey', horns: 'none', wings: 'insect', hooves: false, chemistry: 'silicon', behavior: 'curious' },
  { base: 'horse', legs: '4', coat: 'hair', color: 'brown', horns: 'small', wings: 'none', hooves: true, chemistry: 'ammonia', behavior: 'passive' },
  { base: 'eagle', legs: '2', coat: 'feathers', color: 'blue', horns: 'none', wings: 'bird', hooves: false, chemistry: 'phosphorus', behavior: 'curious' },
];

for (const cfg of configs) {
  test(`creator prompt parses: ${cfg.base} ${cfg.chemistry} ${cfg.behavior}`, () => {
    const prompt = creatorPrompt(cfg);
    assert.equal(typeof prompt, 'string');
    assert.ok(prompt.length > 4);
    const rec = parsePrompt(prompt);
    assert.equal(rec.kind, 'creature');
    assert.ok(rec.species || rec.custom, prompt);
  });
}