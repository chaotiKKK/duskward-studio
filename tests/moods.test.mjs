import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, detectMood, pickMoodAction, pickPlayAction, pickActionClip, moodById } from '../src/creatures/moods.js';

const clipSets = {
  dragon: ['idle', 'walk', 'fly', 'fire', 'buffet', 'roar'].map((id) => ({ id, kind: id === 'idle' || id === 'walk' || id === 'fly' ? 'move' : 'action' })),
  robot: ['idle', 'walk', 'gallop', 'attack', 'bark'].map((id) => ({ id, kind: id === 'idle' || id === 'walk' || id === 'gallop' ? 'idle' : 'action' })),
  mantis: ['idle', 'walk', 'strike', 'display', 'clean', 'threat'].map((id) => ({ id, kind: id === 'idle' || id === 'walk' ? 'idle' : 'action' })),
  butterfly: ['idle', 'glide', 'flutter', 'rest'].map((id) => ({ id, kind: id === 'idle' || id === 'glide' ? 'idle' : 'action' })),
  android: ['idle', 'walk', 'run', 'wave', 'scan'].map((id) => ({ id, kind: id === 'idle' || id === 'walk' || id === 'run' ? 'move' : 'action' })),
  alien: ['idle', 'walk', 'stalk', 'shriek', 'psi'].map((id) => ({ id, kind: id === 'idle' || id === 'walk' || id === 'stalk' ? 'move' : 'action' })),
  ufo: ['hover', 'fly', 'spin', 'beam'].map((id) => ({ id, kind: id === 'hover' || id === 'fly' ? 'idle' : 'action' })),
};

const adapterFor = (name) => ({
  kind: 'custom',
  clipMap: new Map(clipSets[name].map((c) => [c.id, c])),
  clips: clipSets[name],
});

const pick = (moodId, name) => {
  const mood = moodById(moodId);
  for (const id of mood.custom) if (clipSets[name].some((c) => c.id === id)) return id;
  return null;
};

test('every mood custom list only names real custom clips', () => {
  const all = new Set(Object.values(clipSets).flat().map((c) => c.id));
  for (const mood of MOODS) {
    for (const id of mood.custom) assert.ok(all.has(id), `${mood.id}: ${id}`);
    assert.equal(new Set(mood.custom).size, mood.custom.length, `${mood.id} duplicates`);
  }
});

test('mood detection maps keywords to moods', () => {
  assert.equal(detectMood('a fierce dragon').id, 'fierce');
  assert.equal(detectMood('a sleepy butterfly').id, 'sleepy');
  assert.equal(detectMood('a playful robot dog').id, 'playful');
  assert.equal(detectMood('a spooky alien').id, 'spooky');
  assert.equal(detectMood('a proud lion').id, 'proud');
  assert.equal(detectMood('a curious cat').id, 'curious');
  assert.equal(detectMood('a friendly fox').id, 'friendly');
});

test('signature clips beat generic action fallbacks per mood', () => {
  assert.equal(pickMoodAction(adapterFor('dragon'), { mood: 'fierce' }), 'roar');
  assert.equal(pickMoodAction(adapterFor('dragon'), { mood: 'proud' }), 'roar');
  assert.equal(pickMoodAction(adapterFor('robot'), { mood: 'playful' }), 'bark');
  assert.equal(pickMoodAction(adapterFor('robot'), { mood: 'friendly' }), 'bark');
  assert.equal(pickMoodAction(adapterFor('mantis'), { mood: 'playful' }), 'clean');
  assert.equal(pickMoodAction(adapterFor('mantis'), { mood: 'fierce' }), 'threat');
  assert.equal(pickMoodAction(adapterFor('mantis'), { mood: 'curious' }), 'clean');
  assert.equal(pickMoodAction(adapterFor('mantis'), { mood: 'proud' }), 'threat');
  assert.equal(pickMoodAction(adapterFor('butterfly'), { mood: 'sleepy' }), 'rest');
  assert.equal(pickMoodAction(adapterFor('butterfly'), { mood: 'playful' }), 'flutter');
  assert.equal(pickMoodAction(adapterFor('android'), { mood: 'curious' }), 'scan');
  assert.equal(pickMoodAction(adapterFor('android'), { mood: 'playful' }), 'wave');
  assert.equal(pickMoodAction(adapterFor('alien'), { mood: 'friendly' }), 'psi');
  assert.equal(pickMoodAction(adapterFor('alien'), { mood: 'spooky' }), 'shriek');
  assert.equal(pickMoodAction(adapterFor('ufo'), { mood: 'proud' }), 'spin');
  assert.equal(pickMoodAction(adapterFor('ufo'), { mood: 'playful' }), 'spin');
});

test('proud and royal wording picks the signature new clips', () => {
  for (const phrase of ['a proud lion', 'a majestic stag', 'a regal dragon', 'a royal saucer', 'a noble alien', 'a kingly mantis', 'an imperial alien', 'a crowned alien', 'a dragon queen', 'a queen alien']) {
    assert.equal(detectMood(phrase)?.id, 'proud', phrase);
  }
  assert.equal(pickMoodAction(adapterFor('dragon'), { mood: 'proud' }), 'roar');
  assert.equal(pickMoodAction(adapterFor('mantis'), { mood: 'proud' }), 'threat');
  assert.equal(pickMoodAction(adapterFor('alien'), { mood: 'proud' }), 'shriek');
  assert.equal(pickMoodAction(adapterFor('ufo'), { mood: 'proud' }), 'spin');
});

test('Play mode default action exists for every custom creature', () => {
  const expected = { dragon: 'fire', robot: 'attack', mantis: 'strike', butterfly: 'flutter', android: 'wave', alien: 'shriek', ufo: 'beam' };
  for (const [name, id] of Object.entries(expected)) {
    const c = pickActionClip(clipSets[name]);
    assert.ok(c, name);
    assert.equal(c.id, id, name);
  }
  assert.equal(pickActionClip([{ id: 'idle', kind: 'idle' }]), null);
  assert.equal(pickActionClip([{ id: 'customAction', kind: 'action' }]).id, 'customAction');
});

test('mood clip selection returns null when nothing matches', () => {
  assert.equal(pickMoodAction(adapterFor('ufo'), { mood: 'sleepy' }), null);
  assert.equal(pickMoodAction(adapterFor('ufo'), { mood: 'friendly' }), 'spin');
});

const playAdapter = (clips, extra = {}) => ({
  kind: 'custom',
  clips,
  clipMap: new Map(clips.map((c) => [c.id, c])),
  ...extra,
});

test('pickPlayAction returns the clip id, label and real clip duration', () => {
  const ufo = playAdapter([
    { id: 'hover', kind: 'idle', label: 'Hover', duration: 2.0 },
    { id: 'fly', kind: 'move', label: 'Fly', duration: 1.2 },
    { id: 'beam', kind: 'action', label: 'Tractor Beam', duration: 2.8 },
    { id: 'spin', kind: 'action', label: 'Spin', duration: 2.4 },
  ]);
  assert.deepEqual(pickPlayAction(ufo, {}), { id: 'beam', label: 'Tractor Beam', duration: 2.8, custom: true });
  assert.deepEqual(pickPlayAction(ufo, { mood: 'playful' }), { id: 'spin', label: 'Spin', duration: 2.4, custom: true });

  const butterfly = playAdapter([
    { id: 'idle', kind: 'idle', label: 'Hover', duration: 2.0 },
    { id: 'flutter', kind: 'action', label: 'Flutter', duration: 2.2 },
    { id: 'rest', kind: 'action', label: 'Rest', duration: 2.8 },
  ]);
  assert.deepEqual(pickPlayAction(butterfly, { mood: 'sleepy' }), { id: 'rest', label: 'Rest', duration: 2.8, custom: true });
});

test('pickPlayAction keeps the library action contract and handles no action', () => {
  const lib = {
    kind: 'library',
    clips: [{ id: 'attack', action: 'attack', kind: 'action', label: 'Attack' }],
    clipMap: new Map([['attack', { id: 'attack', label: 'Attack' }]]),
    animal: { actions: ['attack', 'jump'] },
  };
  assert.deepEqual(pickPlayAction(lib, {}), { id: 'attack', label: 'Attack', duration: 1.75, custom: false });
  assert.equal(pickPlayAction(playAdapter([{ id: 'hover', kind: 'idle' }]), {}), null);
  assert.equal(pickPlayAction(null, {}), null);
});
