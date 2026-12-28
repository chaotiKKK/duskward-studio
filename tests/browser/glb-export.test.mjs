import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/opt/google/chrome/chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chromePath = chromeCandidates.find((p) => fs.existsSync(p));

function parseGlb(arrayBuffer) {
  const dv = new DataView(arrayBuffer);
  const magic = dv.getUint32(0, true);
  assert.equal(magic, 0x46546c67, 'GLB magic');
  const jsonLen = dv.getUint32(12, true);
  const jsonText = new TextDecoder().decode(new Uint8Array(arrayBuffer, 20, jsonLen));
  return { json: JSON.parse(jsonText), byteLength: arrayBuffer.byteLength };
}

test('GLB export includes a skeleton and baked animation clips for library and custom creatures', { timeout: 600000 }, async () => {
  assert.ok(chromePath, `No Chrome found. Set CHROME_PATH. Tried: ${chromeCandidates.join(', ')}`);
  const server = await createServer({
    root,
    logLevel: 'error',
    optimizeDeps: { include: ['three/addons/loaders/GLTFLoader.js', 'three/addons/exporters/GLTFExporter.js'] },
    server: { host: '127.0.0.1', port: 5296, strictPort: true },
  });
  await server.listen();
  const browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  try {
    await page.goto('http://127.0.0.1:5296/', { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => !!window.__duskward, null, { timeout: 60000 });
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a?.state && !a.state.building && a.state.adapter && !a.state.replay.active;
    }, null, { timeout: 240000 });

    // ---- library animal: skinned mesh + skeleton + all baked clips
    const lib = await page.evaluate(async () => {
      const a = window.__duskward;
      const { exportCreatureGLB } = await import('/src/glb.js');
      const adapter = a.state.adapter;
      const clipIds = adapter.clips.map((c) => c.id);
      const buf = await exportCreatureGLB(adapter, a.state.creatureRecipe);
      const dv = new DataView(buf);
      const jl = dv.getUint32(12, true);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
      const { GLTFLoader } = await import('/@id/three/addons/loaders/GLTFLoader.js');
      const loaded = await new GLTFLoader().parseAsync(buf, '');
      let skinned = 0, bones = 0;
      loaded.scene.traverse((o) => { if (o.isSkinnedMesh) { skinned++; bones = o.skeleton.bones.length; } });
      const anims = (json.animations || []).map((x) => ({
        name: x.name,
        channels: x.channels.length,
        targets: x.channels.map((ch) => ch.target.node),
      }));
      const joints = (json.skins && json.skins[0] && json.skins[0].joints) || [];
      return {
        kind: adapter.kind, clipIds, size: buf.byteLength, jsonAnims: anims,
        skins: (json.skins || []).length, joints: joints.length,
        loadedAnims: loaded.animations.map((c) => ({ name: c.name, duration: +c.duration.toFixed(2), tracks: c.tracks.length })),
        skinned, bones, nodes: (json.nodes || []).length, jointSet: joints,
      };
    });
    assert.equal(lib.kind, 'library');
    assert.ok(lib.size > 20000, `library GLB size ${lib.size}`);
    assert.equal(lib.skins, 1, 'library GLB has a skin');
    assert.ok(lib.joints > 5, `library skeleton joints ${lib.joints}`);
    assert.ok(lib.bones > 5, 'loaded library skeleton bones');
    assert.ok(lib.skinned >= 1, 'loaded library has a SkinnedMesh');
    assert.deepEqual(lib.jsonAnims.map((a) => a.name), lib.clipIds.map((id) => id.replace(/[^A-Za-z0-9_]+/g, '_')), 'animation names match dock clips');
    assert.equal(lib.loadedAnims.length, lib.clipIds.length, 'GLTFLoader loads every clip');
    for (const a of lib.jsonAnims) {
      assert.ok(a.channels > 0, `${a.name} has baked channels`);
      assert.ok(a.targets.some((n) => lib.jointSet.includes(n)), `${a.name} targets skeleton joints`);
    }
    for (const c of lib.loadedAnims) {
      assert.ok(c.tracks > 0, `${c.name} has tracks after loading`);
      assert.ok(c.duration > 0.5, `${c.name} has a real duration`);
    }

    // ---- custom creature: reference skeleton + baked node clips
    await page.evaluate(() => window.__duskward.submitPrompt('a pink dragon with silver horns'));
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a?.state && !a.state.building && a.state.recipe?.prompt === 'a pink dragon with silver horns' && a.state.adapter && !a.state.replay.active;
    }, null, { timeout: 180000 });
    const custom = await page.evaluate(async () => {
      const a = window.__duskward;
      const { exportCreatureGLB } = await import('/src/glb.js');
      const adapter = a.state.adapter;
      const clipIds = adapter.clips.map((c) => c.id);
      const joints = adapter.creature.rigPoints.length;
      const buf = await exportCreatureGLB(adapter, a.state.creatureRecipe);
      const dv = new DataView(buf);
      const jl = dv.getUint32(12, true);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
      const { GLTFLoader } = await import('/@id/three/addons/loaders/GLTFLoader.js');
      const loaded = await new GLTFLoader().parseAsync(buf, '');
      const names = (json.nodes || []).map((n) => n.name || '');
      const rigNodes = names.filter((n) => n.startsWith('rig_')).length;
      const anims = (json.animations || []).map((x) => ({ name: x.name, channels: x.channels.length }));
      return {
        kind: adapter.kind, clipIds, joints, rigNodes, size: buf.byteLength, jsonAnims: anims,
        loadedAnims: loaded.animations.map((c) => ({ name: c.name, duration: +c.duration.toFixed(2), tracks: c.tracks.length })),
        hasSkeletonGroup: names.includes('Skeleton'),
      };
    });
    assert.equal(custom.kind, 'custom');
    assert.ok(custom.size > 20000, `custom GLB size ${custom.size}`);
    assert.ok(custom.hasSkeletonGroup, 'custom GLB has a Skeleton node');
    assert.equal(custom.rigNodes, custom.joints, 'custom skeleton has one node per rig joint');
    assert.deepEqual(custom.jsonAnims.map((a) => a.name), custom.clipIds, 'custom animation names match dock clips');
    assert.equal(custom.loadedAnims.length, custom.clipIds.length, 'GLTFLoader loads every custom clip');
    for (const a of custom.jsonAnims) assert.ok(a.channels > 0, `${a.name} has baked node channels`);
    for (const c of custom.loadedAnims) assert.ok(c.tracks > 0 && c.duration > 0.5, `${c.name} tracks and duration`);
    const fire = custom.loadedAnims.find((c) => c.name === 'fire');
    assert.ok(fire && Math.abs(fire.duration - 2.2) < 0.01, 'dragon fire duration is 2.2 s');
    assert.deepEqual(pageErrors, [], 'no uncaught page errors');
  } finally {
    await browser.close().catch(() => {});
    await server.close().catch(() => {});
  }
});
