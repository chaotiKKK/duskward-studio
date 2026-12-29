import * as THREE from 'three';
import { CustomCreature } from './custom/base.js';
import { surfaceMat, bodyGeo, headGeo, legGeo, armGeo, wingGeo, hornGeo, tailGeo } from './parts.js';

export function buildCreature(cfg = {}) {
  const {
    name = 'Creature',
    color = '#8a6a4a',
    surface = 'fur',
    bodySize = 1,
    legs = 4,
    arms = 0,
    wings = 'none',
    horns = 'none',
    tail = 'none',
    headSize = 0.45,
  } = cfg;

  const creature = new CustomCreature({ size: 1 });
  const mat = surfaceMat(color, surface);
  const group = creature.model;

  // Body
  const body = new THREE.Mesh(bodyGeo(bodySize), mat);
  body.position.set(0, bodySize * 0.5, 0);
  group.add(body);

  // Head
  const head = new THREE.Mesh(headGeo(headSize), mat);
  head.position.set(0, bodySize * 0.5 + headSize * 0.9, bodySize * 0.45);
  group.add(head);

  // Legs
  const legCount = Math.max(0, Math.min(12, legs));
  for (let i = 0; i < legCount; i++) {
    const angle = (i / Math.max(1, legCount)) * Math.PI * 2;
    const r = bodySize * 0.45;
    const leg = new THREE.Mesh(legGeo(bodySize * 0.9, bodySize * 0.08), mat);
    leg.position.set(Math.cos(angle) * r, bodySize * 0.4, Math.sin(angle) * r);
    group.add(leg);
  }

  // Arms
  for (let i = 0; i < arms; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const idx = Math.floor(i / 2);
    const arm = new THREE.Mesh(armGeo(bodySize * 0.7, bodySize * 0.07), mat);
    arm.position.set(side * bodySize * 0.5, bodySize * 0.7 + idx * 0.15, 0);
    arm.rotation.z = side * 0.3;
    group.add(arm);
  }

  // Wings
  if (wings !== 'none') {
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo(bodySize * 1.1), mat);
      w.position.set(side * bodySize * 0.3, bodySize * 0.85, -bodySize * 0.1);
      w.rotation.y = side > 0 ? 0 : Math.PI;
      w.scale.x = side;
      group.add(w);
    }
  }

  // Horns
  if (horns !== 'none') {
    const hCount = horns === 'large' ? 2 : 1;
    const hLen = horns === 'large' ? bodySize * 0.5 : bodySize * 0.25;
    for (let i = 0; i < hCount; i++) {
      const side = hCount === 2 ? (i === 0 ? -1 : 1) : 0;
      const horn = new THREE.Mesh(hornGeo(hLen, bodySize * 0.06), mat);
      horn.position.set(side * headSize * 0.3, bodySize * 0.5 + headSize * 1.2, bodySize * 0.4);
      group.add(horn);
    }
  }

  // Tail
  if (tail !== 'none') {
    const tLen = tail === 'long' ? bodySize * 1.2 : bodySize * 0.6;
    const t = new THREE.Mesh(tailGeo(tLen, bodySize * 0.06), mat);
    t.position.set(0, bodySize * 0.4, -bodySize * 0.5);
    t.rotation.x = 0.3;
    group.add(t);
  }

  creature.name = name;
  creature.calcStats();
  creature.collectMeshes();
  return creature;
}