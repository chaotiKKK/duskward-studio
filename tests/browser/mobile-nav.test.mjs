import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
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
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chromePath = chromeCandidates.find((p) => fs.existsSync(p));

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

test('mobile navigation: bottom nav works in Play, closes the drawer and checklist rows replay', { timeout: 420000 }, async () => {
  assert.ok(chromePath, `No Chrome found. Set CHROME_PATH. Tried: ${chromeCandidates.join(', ')}`);
  const port = await freePort();
  const server = await createServer({
    root, logLevel: 'error',
    server: { host: '127.0.0.1', port, strictPort: true },
  });
  const sockets = new Set();
  server.httpServer?.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  server.httpServer?.on('upgrade', (req, s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  await server.listen();
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({ executablePath: chromePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => !!window.__duskward, null, { timeout: 60000 });
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a?.state && !a.state.building && !!a.state.adapter && !a.state.replay.active;
    }, null, { timeout: 240000 });

    const tapSel = async (sel) => {
      const b = await page.evaluate((s) => {
        const el = document.querySelector(s);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      }, sel);
      assert.ok(b, `${sel} must be visible to tap it`);
      await page.touchscreen.tap(b.x, b.y);
    };

    // Play keeps the bottom navigation usable: tapping Animate leaves Play.
    await tapSel('.bnav-btn[data-tab="play"]');
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a.state.tab === 'play' && a.state.view === 'play' && !a.state.playLoading && !!a.state.playAdapter;
    }, null, { timeout: 180000 });
    const nav = await page.evaluate(() => {
      const n = document.querySelector('.bottom-nav');
      const r = n.getBoundingClientRect();
      return { display: getComputedStyle(n).display, h: Math.round(r.height), bottom: Math.round(r.bottom), vh: window.innerHeight };
    });
    assert.ok(nav.display === 'flex' && nav.h >= 40 && nav.bottom <= nav.vh + 1, `bottom nav must stay visible in Play: ${JSON.stringify(nav)}`);
    await tapSel('.bnav-btn[data-tab="animate"]');
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a.state.tab === 'animate' && a.state.view === 'studio';
    }, null, { timeout: 30000 });

    // Tapping a bottom tab always closes the open side drawer.
    await tapSel('.menu-btn');
    await page.waitForFunction(() => window.__duskward.state.panelOpen, null, { timeout: 8000 });
    await tapSel('.bnav-btn[data-tab="effects"]');
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a.state.tab === 'effects' && !a.state.panelOpen;
    }, null, { timeout: 15000 });

    // Model checklist rows are real buttons: a tap replays the build from that step.
    await tapSel('.bnav-btn[data-tab="model"]');
    await page.waitForFunction(() => window.__duskward.state.tab === 'model', null, { timeout: 15000 });
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return !a.state.building && !!a.state.plan && !!document.querySelector('#checklist .check-row');
    }, null, { timeout: 60000 });
    const row = await page.evaluate(() => {
      const b = document.querySelector('#checklist .check-row');
      b.click();
      return { stage: b.dataset.replayStage };
    });
    assert.equal(row.stage, '0', 'first checklist row must carry its replay stage');
    await page.waitForFunction(() => {
      const a = window.__duskward;
      return a.state.replay.active && a.state.replay.stageIdx >= 0;
    }, null, { timeout: 10000 });

    // Level checklist rows are plain info rows, not dead buttons.
    await page.evaluate(() => window.__duskward.setTab('levels'));
    await page.waitForFunction(() => window.__duskward.state.tab === 'levels' && !!document.querySelector('#level-checklist .check-row'), null, { timeout: 30000 });
    const levels = await page.evaluate(() => ({
      buttons: document.querySelectorAll('#level-checklist button').length,
      rows: document.querySelectorAll('#level-checklist .check-row').length,
    }));
    assert.ok(levels.rows === 5 && levels.buttons === 0, `level rows must not be dead buttons: ${JSON.stringify(levels)}`);

    // Back handling: closes dialogs and returns to Model, then lets Android leave the app.
    const back = await page.evaluate(() => {
      const a = window.__duskward;
      const out = {};
      out.fromLevels = a.handleBack();
      out.tabAfterLevels = a.state.tab;
      a.setPanel(true);
      out.fromPanel = a.handleBack();
      out.panelOpen = a.state.panelOpen;
      a.setMore(true);
      out.fromMore = a.handleBack();
      out.moreOpen = a.state.moreOpen;
      out.fromRoot = a.handleBack();
      return out;
    });
    assert.deepEqual(back, {
      fromLevels: true, tabAfterLevels: 'model', fromPanel: true, panelOpen: false,
      fromMore: true, moreOpen: false, fromRoot: false,
    });
    assert.equal(errors.length, 0, `page errors: ${errors.join(' | ')}`);
    await ctx.close();
  } finally {
    const limit = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
    await limit(browser?.close(), 8000);
    for (const s of sockets) { try { s.destroy(); } catch (_) { /* ignore */ } }
    try { server.httpServer?.closeAllConnections?.(); } catch (_) { /* ignore */ }
    await limit(server.close(), 5000);
  }
});
