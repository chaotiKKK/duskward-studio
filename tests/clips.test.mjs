import test from 'node:test';
import assert from 'node:assert/strict';
import { idleClipId, pickActionClip, clipDuration, clipById, ACTION_PREFERENCE } from '../src/creatures/clips.js';

const ufoClips = [
  { id: 'hover', kind: 'idle', duration: 2.0 },
  { id: 'fly', kind: 'move', duration: 1.2 },
  { id: 'spin', kind: 'action', duration: 2.0 },
  { id: 'beam', kind: 'action', duration: 2.8 },
];

const dragonClips = [
  { id: 'idle', kind: 'idle', duration: 2.0 },
  { id: 'walk', kind: 'move', duration: 1.0 },
  { id: 'fire', kind: 'action', duration: 2.4 },
  { id: 'roar', kind: 'action', duration: 2.2 },
];

test('idleClipId resolves non-standard idle names such as the saucer hover', () => {
  assert.equal(idleClipId(ufoClips), 'hover');
  assert.equal(idleClipId(dragonClips), 'idle');
  assert.equal(idleClipId([{ id: 'hover', kind: 'idle' }]), 'hover');
  assert.equal(idleClipId([]), 'idle');
  assert.equal(idleClipId(null), 'idle');
});

test('pickActionClip follows ACTION_PREFERENCE order, not clip order', () => {
  assert.equal(pickActionClip(ufoClips).id, 'beam');
  assert.equal(pickActionClip(dragonClips).id, 'fire');
  assert.ok(ACTION_PREFERENCE.indexOf('attack') < ACTION_PREFERENCE.indexOf('beam'));
  assert.equal(pickActionClip([{ id: 'custom', kind: 'action' }]).id, 'custom');
  assert.equal(pickActionClip([{ id: 'hover', kind: 'idle' }]), null);
});

test('clipDuration uses the real clip length and falls back when missing', () => {
  assert.equal(clipDuration(ufoClips, 'beam'), 2.8);
  assert.equal(clipDuration(ufoClips, 'spin'), 2.0);
  assert.equal(clipDuration(ufoClips, 'missing', 1.75), 1.75);
  assert.equal(clipDuration(dragonClips, 'walk', 1.75), 1.0);
  assert.equal(clipById(ufoClips, 'hover').kind, 'idle');
  assert.equal(clipById(ufoClips, 'nope'), null);
});
