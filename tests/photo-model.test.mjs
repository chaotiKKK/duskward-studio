import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  segmentForeground, findComponents, maskFromComponents, paintMask,
  buildPhotoMesh, maskBounds, distanceInside,
} from '../src/photo/photoModel.js';
import { PhotoCreature } from '../src/creatures/custom/PhotoCreature.js';

function fakePhoto(width, height, blobs) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 40; data[i * 4 + 1] = 46; data[i * 4 + 2] = 60; data[i * 4 + 3] = 255;
  }
  for (const b of blobs) {
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
      const i = (y * width + x) * 4;
      data[i] = b.r; data[i + 1] = b.g; data[i + 2] = b.b;
    }
  }
  return { data, width, height };
}

test('local segmentation finds foreground regions and separates two people', () => {
  const img = fakePhoto(64, 48, [
    { x0: 6, y0: 8, x1: 22, y1: 40, r: 220, g: 140, b: 90 },
    { x0: 38, y0: 6, x1: 58, y1: 42, r: 90, g: 190, b: 120 },
  ]);
  const fg = segmentForeground(img, { tolerance: 30 });
  const { label, components } = findComponents(fg, img.width, img.height, 0.01);
  assert.equal(components.length, 2);
  assert.ok(components[0].area > 400 && components[1].area > 400);
  const left = components.find((c) => c.minX === 6);
  assert.ok(left);
  const one = maskFromComponents(label, img.width, img.height, components, [left.id]);
  const bounds = maskBounds(one, img.width, img.height);
  assert.ok(bounds);
  assert.deepEqual([bounds.minX, bounds.minY, bounds.maxX, bounds.maxY], [6, 8, 21, 39]);
  const both = maskFromComponents(label, img.width, img.height, components, components.map((c) => c.id));
  assert.equal(maskBounds(both, img.width, img.height).area, components[0].area + components[1].area);
});

test('mask brush adds and removes pixels inside its radius', () => {
  const w = 20, h = 10, mask = new Uint8Array(w * h);
  paintMask(mask, w, h, 10, 5, 3, true);
  assert.equal(mask[5 * w + 10], 1);
  assert.equal(mask[5 * w + 17], 0);
  paintMask(mask, w, h, 10, 5, 2, false);
  assert.equal(mask[5 * w + 10], 0);
  assert.equal(mask[5 * w + 7], 1);
});

test('mesh is a closed 3D volume with real depth, not a flat photo card', () => {
  const w = 48, h = 64, mask = new Uint8Array(w * h);
  for (let y = 6; y < 60; y++) for (let x = 14; x < 34; x++) mask[y * w + x] = 1;
  const dist = distanceInside(mask, w, h);
  assert.ok(Math.max(...dist) > 3);
  const mesh = buildPhotoMesh({ mask, width: w, height: h, grid: 48 });
  assert.ok(mesh.parts.length >= 2, 'split into body parts');
  assert.equal(mesh.estimated, true);
  let tris = 0, hasFront = false, hasBack = false, zMax = 0;
  for (const part of mesh.parts) {
    assert.ok(part.positions.every(Number.isFinite));
    assert.ok(part.uvs.every((v) => v >= -0.001 && v <= 1.001));
    tris += part.indices.length / 3;
    for (let i = 2; i < part.positions.length; i += 3) {
      if (part.positions[i] > 0.001) { hasFront = true; zMax = Math.max(zMax, part.positions[i]); }
      if (part.positions[i] < -0.001) hasBack = true;
    }
  }
  assert.ok(hasFront && hasBack, 'front and back sheets');
  assert.ok(zMax > mesh.width * 0.05, 'visible volumetric depth');
  assert.ok(tris > 200);
});

test('photo creature is rigged, animated in every clip and stable for extreme masks', () => {
  const w = 40, h = 60, mask = new Uint8Array(w * h);
  for (let y = 4; y < 56; y++) for (let x = 12; x < 28; x++) mask[y * w + x] = 1;
  const mesh = buildPhotoMesh({ mask, width: w, height: h, grid: 36 });
  const c = new PhotoCreature({ name: 'Test photo', parts: mesh.parts, width: mesh.width, height: mesh.height, estimated: true });
  assert.ok(c.pivots.body && c.pivots.head && c.pivots.legL && c.pivots.legR);
  assert.ok(c.clips.some((cl) => cl.id === 'walk') && c.clips.some((cl) => cl.id === 'attack'));
  assert.ok(c.stats.triangles > 0);
  assert.ok(c.info.radius > 0.1 && Number.isFinite(c.info.radius));
  for (const clip of c.clips) {
    c.setClip(clip.id, { restart: true });
    for (let i = 0; i < 15; i++) c.update(1 / 60);
    c.root.updateMatrixWorld(true);
    c.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${clip.id} matrix`));
  }
  c.takeHit(20); c.die(); c.update(0.2); c.revive();
  c.dispose();
  // Tiny 2x2 mask still throws a clear error instead of NaN geometry.
  const tiny = new Uint8Array(16); tiny[5] = 1; tiny[6] = 1; tiny[9] = 1; tiny[10] = 1;
  assert.throws(() => buildPhotoMesh({ mask: new Uint8Array(16), width: 4, height: 4 }), /empty/i);
  assert.ok(buildPhotoMesh({ mask: tiny, width: 4, height: 4, grid: 8 }).parts.length >= 1);
});
