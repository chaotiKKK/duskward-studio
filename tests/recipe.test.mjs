import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrompt, randomPrompt, SUGGESTIONS } from '../src/creatures/recipe.js';

const cases = [
  // library favourites and traits
  ['a snow leopard with thick winter fur, pale eyes and a long tail', 'snowleopard', 'Snow leopard'],
  ['make me a tiny field mouse', 'rat', 'Tiny field mouse'],
  ['a fluffy grey cat with white socks and blue eyes', 'cat', 'Fluffy grey cat'],
  ['a red panda', 'fox', 'Red panda'],
  ['a penguin', 'chicken', 'Penguin'],
  ['a whale', 'shark', 'Humpback whale'],
  ['a giant panda', 'bear', 'Giant panda'],
  ['a red deer', 'deer', 'Deer'],
  ['a wolf', 'wolf', 'Wolf'],
  ['an arctic fox', 'fox', 'Arctic fox'],
  // custom showpieces and palettes
  ['a dragon with dark red wings', 'dragon', 'Dragon'],
  ['a pink dragon with silver horns', 'dragon', 'Rose dragon'],
  ['a storm dragon', 'dragon', 'Storm dragon'],
  ['a rusty robot dog', 'robot', 'Rusty robot dog'],
  ['a chrome robot dog', 'robot', null],
  ['a jade robot dog', 'robot', null],
  ['a crimson robot dog', 'robot', null],
  ['a praying mantis', 'mantis', 'Praying mantis'],
  ['a gold mantis', 'mantis', null],
  ['a violet mantis', 'mantis', null],
  ['a monarch butterfly', 'butterfly', 'Monarch butterfly'],
  ['an ocean blue butterfly', 'butterfly', 'Ocean blue butterfly'],
  ['an amber butterfly', 'butterfly', 'Amber butterfly'],
  ['a firefly', 'butterfly', 'Firefly'],
  ['a dragonfly', 'butterfly', 'Dragonfly'],
  ['a moth', 'butterfly', 'Moth'],
  ['a honey bee', 'butterfly', 'Honey bee'],
  ['a gleaming flying saucer with glowing lights', 'ufo', 'Flying saucer'],
  ['an alien queen with violet skin', 'alien', 'Alien queen'],
  ['a green alien', 'alien', null],
  ['a rose-gold gynoid', 'android', 'Rose-gold gynoid'],
  ['a jade gynoid', 'android', 'Jade gynoid'],
  ['a crimson android', 'android', 'Crimson android'],
  ['a violet gynoid', 'android', 'Violet gynoid'],
  ['a cobalt android', 'android', 'Cobalt android'],
  ['a copper android', 'android', 'Copper android'],
  ['a golden alien', 'alien', 'Golden alien'],
  ['an azure alien', 'alien', 'Azure alien'],
  ['an ivory alien', 'alien', 'Ivory alien'],
  ['a rose alien', 'alien', 'Rose alien'],
  ['an azure flying saucer', 'ufo', 'Azure saucer'],
  ['a copper flying saucer', 'ufo', 'Copper saucer'],
  ['a rose flying saucer', 'ufo', 'Rose saucer'],
  ['a pearl flying saucer', 'ufo', 'Pearl saucer'],
  ['a cyborg', 'android', null],
  ['a mech', 'android', null],
  ['a robot', 'android', null],
  ['a friendly monster', 'dragon', null],
  ['an insect', 'mantis', null],
  ['a phoenix', 'dragon', 'Phoenix'],
  ['a stegosaurus', 'dragon', 'Stegosaurus'],
  ['a grasshopper', 'mantis', 'Grasshopper'],
  // female names and routes
  ['a lioness', 'lion', 'Lioness'],
  ['a tigress', 'snowleopard', 'Tigress'],
  ['a vixen', 'fox', 'Vixen'],
  ['a female red fox', 'fox', 'Vixen'],
  ['a doe', 'deer', 'Doe'],
  ['a dragon queen', 'dragon', 'Dragon queen'],
  ['a dragoness', 'dragon', null],
  // compound names must win over their first word
  ['an elephant beetle', 'spider', 'Elephant beetle'],
  ['a rhino beetle', 'spider', 'Rhinoceros beetle'],
  ['a stag beetle', 'spider', 'Stag beetle'],
  ['a tiger beetle', 'spider', 'Tiger beetle'],
  ['an ant lion', 'spider', 'Antlion'],
  ['a bat-eared fox', 'fox', 'Bat-eared fox'],
  ['a camel spider', 'spider', 'Camel spider'],
  ['an elephant shrew', 'rat', 'Elephant shrew'],
  ['a dung beetle', 'spider', 'Dung beetle'],
  ['a jewel beetle', 'spider', 'Jewel beetle'],
  ['a click beetle', 'spider', 'Click beetle'],
  ['a hercules beetle', 'spider', 'Hercules beetle'],
  ['a scarlet beetle', 'spider', 'Scarlet beetle'],
  ['a robo dog', 'robot', 'Rusty robot dog'],
  ['a cyber dog', 'robot', 'Rusty robot dog'],
  ['a seal point cat', 'cat', 'Seal point cat'],
  ['a siamese cat', 'cat', 'Seal point cat'],
  ['a siamese kitten', 'cat', 'Seal point kitten'],
  ['a white seal point cat', 'cat', 'Seal point cat'],
  // sloth bear must stay a bear, not a sloth
  ['a sloth bear', 'bear', 'Sloth bear'],
  // relatives keep honest names and approximation flags
  ['an elephant', 'cow', 'Elephant'],
  ['a woolly mammoth', 'cow', 'Woolly mammoth'],
  ['a capybara', 'rat', 'Capybara'],
  ['a kangaroo', 'rabbit', 'Kangaroo'],
  ['a seal', 'shark', 'Seal'],
  ['an ostrich', 'chicken', 'Ostrich'],
  ['a turtle', 'snake', 'Turtle'],
  ['a jellyfish', 'spider', 'Jellyfish'],
];

for (const [prompt, species, name] of cases) {
  test(`parsePrompt: ${prompt}`, () => {
    const rec = parsePrompt(prompt);
    assert.equal(rec.species || rec.custom, species);
    if (name) assert.equal(rec.name, name);
  });
}

test('colorpoint keeps its grey coat even with white in the prompt', () => {
  assert.equal(parsePrompt('a white seal point cat').options.variant, 'grey');
});

test('relative reskins are flagged as approximations', () => {
  for (const prompt of ['an elephant', 'a capybara', 'a kangaroo', 'an elephant beetle', 'an ant lion', 'a bat-eared fox', 'a camel spider', 'a turtle', 'an elephant shrew', 'a dung beetle']) {
    const rec = parsePrompt(prompt);
    assert.equal(rec.approximate, true, prompt);
    assert.equal(typeof rec.approximateSpecies, 'string', prompt);
  }
});

test('cat colourpoint variants use grey coat with blue eyes', () => {
  const rec = parsePrompt('a seal point cat');
  assert.equal(rec.options.variant, 'grey');
  assert.equal(rec.options.overrides.eye, 'blue');
  assert.equal(rec.approximate, undefined);
});

test('compound prompts are not approximated as their first word', () => {
  assert.equal(parsePrompt('an elephant beetle').name, 'Elephant beetle');
  assert.equal(parsePrompt('a rhino beetle').name, 'Rhinoceros beetle');
  assert.equal(parsePrompt('a tiger beetle').name, 'Tiger beetle');
  assert.equal(parsePrompt('an ant lion').name, 'Antlion');
  assert.equal(parsePrompt('a bat-eared fox').species, 'fox');
  assert.equal(parsePrompt('a seal point cat').species, 'cat');
});

test('new palettes for android, alien and saucer map to the right palette id', () => {
  const cases = [
    ['a crimson android', 'android', 'crimson'],
    ['a violet gynoid', 'android', 'violet'],
    ['a cobalt android', 'android', 'cobalt'],
    ['a copper android', 'android', 'copper'],
    ['a golden alien', 'alien', 'gold'],
    ['an azure alien', 'alien', 'azure'],
    ['an ivory alien', 'alien', 'ivory'],
    ['a rose alien', 'alien', 'rose'],
    ['an azure flying saucer', 'ufo', 'azure'],
    ['a copper flying saucer', 'ufo', 'copper'],
    ['a rose flying saucer', 'ufo', 'rose'],
    ['a pearl flying saucer', 'ufo', 'pearl'],
  ];
  for (const [prompt, custom, palette] of cases) {
    const rec = parsePrompt(prompt);
    assert.equal(rec.custom, custom, prompt);
    assert.equal(rec.palette, palette, prompt);
    assert.equal(rec.options.palette, palette, prompt);
  }
});

test('suggestions avoid impossible feature claims and keep hero order', () => {
  assert.equal(SUGGESTIONS[0], 'a snow leopard with thick winter fur, pale eyes and a long tail');
  assert.equal(SUGGESTIONS[9], 'build me a forest path through ruined stone arches at sunset');
  assert.ok(!SUGGESTIONS.some((s) => /feathery wings/.test(s)));
  const pink = parsePrompt(SUGGESTIONS[13]);
  assert.equal(pink.custom, 'dragon');
  assert.equal(pink.palette, 'rose');
});

test('suggestions parse to valid creatures or levels', () => {
  for (const s of SUGGESTIONS) {
    const rec = parsePrompt(s);
    assert.ok(rec.kind === 'creature' || rec.kind === 'level', s);
    if (rec.kind === 'creature') assert.ok(rec.species || rec.custom, s);
  }
});

test('levels still parse when no creature is named', () => {
  const rec = parsePrompt('build me a forest path through ruined stone arches at sunset');
  assert.equal(rec.kind, 'level');
  assert.equal(rec.preset, 'sunset');
});

test('randomPrompt forges many different valid creatures and avoids repeats', () => {
  const seen = new Set();
  for (let i = 0; i < 120; i++) {
    const prompt = randomPrompt('creature', { avoid: [...seen] });
    assert.ok(prompt && !seen.has(prompt), prompt);
    seen.add(prompt);
    const rec = parsePrompt(prompt);
    assert.equal(rec.kind, 'creature', prompt);
    assert.ok(rec.species || rec.custom, prompt);
    assert.ok(!rec.fallback, prompt);
  }
  assert.ok(seen.size === 120);
});

test('randomPrompt builds valid levels', () => {
  for (let i = 0; i < 15; i++) {
    const prompt = randomPrompt('level');
    const rec = parsePrompt(prompt);
    assert.equal(rec.kind, 'level', prompt);
  }
});

test('prompts can forge new creature names and prompt-driven traits', () => {
  const griffin = parsePrompt('a griffin');
  assert.equal(griffin.name, 'Griffin');
  assert.equal(griffin.species, 'eagle');
  assert.equal(griffin.novel, true);
  const hydra = parsePrompt('a hydra');
  assert.equal(hydra.name, 'Hydra');
  assert.equal(hydra.custom, 'dragon');
  assert.equal(hydra.novel, true);
  const fox = parsePrompt('a teal fox with long ears and a bushy tail');
  assert.match(fox.name, /Teal/);
  assert.ok(fox.options.overrides.ear > 1);
  assert.ok(fox.options.overrides.tailBrush > 1);
  const a = parsePrompt('a friendly fox');
  const b = parsePrompt('a sleepy fox');
  assert.notEqual(a.options.seed, b.options.seed);
});
