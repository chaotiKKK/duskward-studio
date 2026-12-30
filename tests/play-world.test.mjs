import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_TYPES, ATTACK_CLIPS, PlayWorldMixin, isAttackAction, playerAttackDamage, enemyDamage } from '../src/level/playWorld.js';
import { groundHeight, pathX } from '../src/level/terrain.js';
import { LEVEL_PRESETS } from '../src/level/presets.js';

test('enemy variety: three distinct enemy kinds with real stats', () => {
  assert.ok(ENEMY_TYPES.length >= 3);
  assert.equal(new Set(ENEMY_TYPES.map((e) => e.id)).size, ENEMY_TYPES.length);
  assert.equal(new Set(ENEMY_TYPES.map((e) => e.color)).size, ENEMY_TYPES.length);
  for (const e of ENEMY_TYPES) {
    assert.ok(e.name && e.name.length > 2);
    assert.ok(e.health > 0 && e.speed > 0 && e.damage > 0);
  }
});

test('player attack damage grows with the attack stat', () => {
  const base = playerAttackDamage({ attack: 1 });
  const strong = playerAttackDamage({ attack: 1.65 });
  assert.ok(base >= 10 && base <= 14, `base ${base}`);
  assert.ok(strong > base);
  assert.equal(playerAttackDamage({}), base);
});

test('enemy damage grows with the enemy attack stat', () => {
  assert.equal(enemyDamage(8, 1), 8);
  assert.ok(enemyDamage(8, 1.65) > enemyDamage(8, 1));
  assert.ok(enemyDamage(7, 1.4) >= 9);
});

test('only attack clips deal damage; rest, gestures and movement do not', () => {
  for (const id of ['rest', 'idle', 'groom', 'greet', 'sleep', 'wave', 'bark', 'spin', 'scan', 'flutter', 'jump', 'fly', 'buffet']) {
    assert.equal(isAttackAction(id), false, id);
  }
  for (const id of ATTACK_CLIPS) assert.equal(isAttackAction(id), true, id);
  for (const id of ['attack', 'strike', 'roar', 'fire', 'shriek', 'beam']) assert.equal(isAttackAction(id), true, id);
});

test('triggerAction queues damage only for an attack clip, scaled by the attack stat', () => {
  const makeFake = (clipId, attack) => ({
    dead: false, actionTimer: 0, currentMoveClip: 'idle', attackPending: null, attackHitTimer: 0,
    adapter: {
      kind: 'custom', recipe: {}, creature: { _stats: { attack } },
      clips: [{ id: clipId, label: clipId, kind: 'action', duration: 1.0 }],
      playAction() {},
    },
  });
  const weak = makeFake('attack', 1.0);
  const strong = makeFake('attack', 1.6);
  assert.equal(PlayWorldMixin.prototype.triggerAction.call(weak), 'attack');
  assert.equal(PlayWorldMixin.prototype.triggerAction.call(strong), 'attack');
  assert.equal(weak.attackPending.damage, playerAttackDamage({ attack: 1.0 }));
  assert.equal(strong.attackPending.damage, playerAttackDamage({ attack: 1.6 }));
  assert.ok(strong.attackPending.damage > weak.attackPending.damage);
  const wave = makeFake('wave', 1.6);
  assert.equal(PlayWorldMixin.prototype.triggerAction.call(wave), 'wave');
  assert.equal(wave.attackPending, null);
  assert.equal(wave.attackHitTimer, 0);
});

test('health reaching 0 ends the run and stops the timer', () => {
  const events = [];
  const fake = {
    dead: false, health: 10, maxHealth: 10,
    player: { speed: 3, vel: { set() {} } },
    adapter: { creature: { takeHit() {}, die() { this.died = true; }, currentClip: 'run' } },
    runDone: false, runActive: true, runTime: 0, shardsCollected: 2, shardTotal: 8,
    attackPending: {}, attackHitTimer: 0.2,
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
