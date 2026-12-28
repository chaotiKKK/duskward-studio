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

// Every custom creature: prompt, expected action clip, HUD label, real duration, idle clip.
// The butterfly uses a mood prompt so the mood-action path is covered too.
const CASES = [
  { key: 'dragon', prompt: 'a pink dragon with silver horns', id: 'fire', label: 'Fire Breath', duration: 2.2, idle: 'idle' },
  { key: 'robot dog', prompt: 'a rusty robot dog', id: 'attack', label: 'Attack', duration: 1.9, idle: 'idle' },
  { key: 'mantis', prompt: 'a praying mantis', id: 'strike', label: 'Strike', duration: 1.5, idle: 'idle' },
  { key: 'butterfly', prompt: 'a sleepy butterfly', id: 'rest', label: 'Rest', duration: 2.8, idle: 'idle' },
  { key: 'android', prompt: 'a rose-gold gynoid', id: 'wave', label: 'Wave', duration: 2.0, idle: 'idle' },
  { key: 'alien', prompt: 'an alien queen with violet skin', id: 'shriek', label: 'Shriek', duration: 2.0, idle: 'idle' },
  { key: 'ufo', prompt: 'a gleaming flying saucer with glowing lights', id: 'beam', label: 'Tractor Beam', duration: 2.8, idle: 'hover' },
];

test('Play actions use the real clip duration and show the right action name in the HUD and Space hint', { timeout: 900000 }, async () => {
  assert.ok(chromePath, `No Chrome found. Set CHROME_PATH. Tried: ${chromeCandidates.join(', ')}`);
  const server = await createServer({
    root,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 5299, strictPort: true },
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
    await page.goto('http://127.0.0.1:5299/', { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => !!window.__duskward, null, { timeout: 60000 });
    // Wait for the initial hero creature to finish its build and replay.
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a?.state && !a.state.building && a.state.adapter && !a.state.replay.active;
    }, null, { timeout: 240000 });

    for (const c of CASES) {
      await page.evaluate((p) => window.__duskward.submitPrompt(p), c.prompt);
      await page.waitForFunction((p) => {
        const a = window.__duskward;
        return a?.state && !a.state.building && a.state.recipe?.prompt === p && a.state.adapter && !a.state.replay.active;
      }, c.prompt, { timeout: 120000 });

      await page.evaluate(() => window.__duskward.setTab('play'));
      await page.waitForFunction(() => {
        const a = window.__duskward;
        return a.state.tab === 'play' && a.state.view === 'play' && !a.state.playLoading && !!a.state.playAdapter;
      }, null, { timeout: 180000 });
      await page.waitForTimeout(200);

      const ui = await page.evaluate(() => {
        const a = window.__duskward;
        const pa = a.state.playAdapter;
        const btn = document.querySelector('.play-action-btn[data-action="play-action"]');
        const rows = [...document.querySelectorAll('#left-scroll .info-card .kbd-row')]
          .map((e) => e.textContent.replace(/\s+/g, ' ').trim());
        const space = rows.find((t) => t.startsWith('Space')) || '';
        const info = a.playActionInfo(pa);
        const clip = pa.clips.find((x) => x.id === info.id);
        return {
          btn: (btn?.textContent || '').replace(/\s+/g, ' ').trim(),
          space,
          id: info.id,
          label: info.label,
          clip: clip ? { id: clip.id, label: clip.label, duration: clip.duration, kind: clip.kind } : null,
        };
      });
      assert.equal(ui.id, c.id, `${c.key}: action id`);
      assert.equal(ui.label, c.label, `${c.key}: action label`);
      assert.equal(ui.clip?.kind, 'action', `${c.key}: action clip`);
      assert.equal(ui.clip?.duration, c.duration, `${c.key}: real clip duration`);
      assert.equal(ui.btn, c.label, `${c.key}: HUD button label`);
      assert.equal(ui.space, `Space ${c.label}`, `${c.key}: Space hint`);
      assert.ok(!/Action action/.test(ui.space), `${c.key}: hint has duplicated Action`);

      await page.keyboard.press('Space');
      await page.waitForFunction(({ id, label }) => {
        const a = window.__duskward, lw = a.levelWorld, pa = a.state.playAdapter;
        return lw.actionTimer > 0 && a.state.playActionName === id && lw.currentMoveClip === id &&
          pa.creature?.currentClip === id && (document.querySelector('#play-now-clip')?.textContent || '').trim() === label;
      }, { id: c.id, label: c.label }, { timeout: 20000, polling: 50 });
      const started = await page.evaluate(() => {
        const a = window.__duskward, lw = a.levelWorld, pa = a.state.playAdapter;
        return {
          timer: lw.actionTimer,
          clip: lw.currentMoveClip,
          name: a.state.playActionName,
          now: (document.querySelector('#play-now-clip')?.textContent || '').trim(),
          creatureClip: pa.creature?.currentClip,
        };
      });
      assert.equal(started.clip, c.id, `${c.key}: triggered clip`);
      assert.equal(started.name, c.id, `${c.key}: playActionName`);
      assert.equal(started.creatureClip, c.id, `${c.key}: creature clip`);
      assert.equal(started.now, c.label, `${c.key}: live Now label`);
      assert.ok(started.timer <= c.duration + 0.02 && started.timer >= c.duration - 0.5,
        `${c.key}: timer ${started.timer} must match clip duration ${c.duration}`);

      // Run until close to the real end: the action must still be playing.
      await page.waitForFunction(() => {
        const t = window.__duskward.levelWorld.actionTimer;
        return t > 0 && t <= 0.18;
      }, null, { timeout: 90000, polling: 50 });
      const nearEnd = await page.evaluate(() => {
        const a = window.__duskward, lw = a.levelWorld, pa = a.state.playAdapter;
        return {
          timer: lw.actionTimer,
          clip: lw.currentMoveClip,
          creatureClip: pa.creature?.currentClip,
          clipTime: pa.creature?.clipTime || 0,
          now: (document.querySelector('#play-now-clip')?.textContent || '').trim(),
        };
      });
      assert.equal(nearEnd.clip, c.id, `${c.key}: still in action near end`);
      assert.equal(nearEnd.creatureClip, c.id, `${c.key}: creature still in action near end`);
      assert.equal(nearEnd.now, c.label, `${c.key}: Now label near end`);
      assert.ok(nearEnd.clipTime >= c.duration - 0.35,
        `${c.key}: clipTime ${nearEnd.clipTime} must reach duration ${c.duration}`);

      // After the real duration the creature returns to its idle clip.
      await page.waitForFunction((idle) => {
        const a = window.__duskward, lw = a.levelWorld, pa = a.state.playAdapter;
        return lw.actionTimer <= 0 && lw.currentMoveClip === idle && pa.creature?.currentClip === idle && a.state.playActionName === '';
      }, c.idle, { timeout: 30000, polling: 50 });
      const ended = await page.evaluate(() => {
        const a = window.__duskward, lw = a.levelWorld, pa = a.state.playAdapter;
        return { clip: lw.currentMoveClip, creatureClip: pa.creature?.currentClip, name: a.state.playActionName };
      });
      assert.equal(ended.clip, c.idle, `${c.key}: back to idle after action`);
      assert.equal(ended.creatureClip, c.idle, `${c.key}: creature back to idle after action`);
      assert.equal(ended.name, '', `${c.key}: action name cleared after action`);
    }
    assert.deepEqual(pageErrors, [], 'no uncaught page errors');
  } finally {
    await browser.close().catch(() => {});
    await server.close().catch(() => {});
  }
});
