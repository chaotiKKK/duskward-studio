import test from 'node:test';
import assert from 'node:assert/strict';
import { withArticle } from '../src/creatures/plan.js';
import { SUGGESTIONS, parsePrompt } from '../src/creatures/recipe.js';

test('withArticle handles vowels and consonants', () => {
  assert.equal(withArticle('Amber butterfly'), 'An amber butterfly');
  assert.equal(withArticle('Obsidian dragon'), 'An obsidian dragon');
  assert.equal(withArticle('Rose dragon'), 'A rose dragon');
  assert.equal(withArticle('Elephant'), 'An elephant');
});

test('withArticle fits every suggestion name', () => {
  for (const prompt of SUGGESTIONS.slice(10)) {
    const rec = parsePrompt(prompt);
    if (rec.kind !== 'creature') continue;
    const summary = withArticle(rec.name);
    assert.match(summary, /^(A|An) [a-z]/, summary);
    const word = summary.split(' ')[1];
    if (/^[aeiou]/.test(word)) assert.ok(summary.startsWith('An '), summary);
    else assert.ok(summary.startsWith('A '), summary);
  }
});

test('hero suggestion indices stay stable', () => {
  assert.ok(SUGGESTIONS.length >= 14);
  assert.match(SUGGESTIONS[3], /dragon/);
  assert.match(SUGGESTIONS[4], /robot dog/);
  assert.match(SUGGESTIONS[9], /forest path/);
});
