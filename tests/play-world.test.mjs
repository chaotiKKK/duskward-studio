import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayWorldMixin } from '../src/level/playWorld.js';
import { groundHeight, pathX } from '../src/level/terrain.js';
import { LEVEL_PRESETS } from '../src/level/presets.js';

test('triggerAction plays the chosen action clip and sets its duration', () => {
  const played = [];
  const fake = {
    dead: false, actionTimer: 0, currentMoveClip: 'idle',
    adapter: {
      kind: 'custom', recipe: {},
      clips: [{ id: 'wave', label: 'Wave', kind: 'action', duration: 1.2 }],
      playAction(id) { played.push(id); },
    },
  };
  assert.equal(PlayWorldMixin.prototype.triggerAction.call(fake), 'wave');
  assert.deepEqual(played, ['wave']);
  assert.equal(fake.actionTimer, 1.2);
  // A second action while one is playing is ignored.
  assert.equal(PlayWorldMixin.prototype.triggerAction.call(fake), null);
  assert.deepEqual(played, ['wave']);
});

test('health reaching 0 ends the run and stops the timer', () => {
  const events = [];
  const fake = {
    dead: false, health: 10, maxHealth: 10,
    player: { speed: 3, vel: { set() {} } },
    adapter: { creature: { takeHit() {}, die() { this.died = true; }, currentClip: 'run' } },
    runDone: false, runActive: true, runTime: 0, shardsCollected: 2, shardTotal: 8,
    runElapsed() { return this.runDone ? this.runTime : 7.5; },
    onPlayerEvent(type, data) { events.push([type, data]); },
  };
  PlayWorldMixin.prototype.damagePlayer.call(fake, 4);
  assert.equal(fake.health, 6);
  assert.equal(fake.dead, false);
  assert.equal(fake.runActive, true);
  PlayWorldMixin.prototype.damagePlayer.call(fake, 99);
  assert.equal(fake.health, 0);
  assert.equal(fake.dead, true);
  assert.equal(fake.runActive, false);
  assert.equal(fake.runDone, true);
  assert.equal(fake.runFailed, true);
  assert.equal(fake.runTime, 7.5);
  assert.equal(fake.adapter.creature.died, true);
  assert.ok(events.some(([t]) => t === 'death'));
  // Further hits do nothing after death.
  PlayWorldMixin.prototype.damagePlayer.call(fake, 50);
  assert.equal(fake.health, 0);
});

test('split level modules export working terrain and presets', () => {
  assert.ok(LEVEL_PRESETS.sunset && LEVEL_PRESETS.snow);
  assert.ok(Number.isFinite(groundHeight(pathX(0), 0)));
  assert.ok(Number.isFinite(pathX(-10)));
});
