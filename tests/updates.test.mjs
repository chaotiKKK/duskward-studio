import test from 'node:test';
import assert from 'node:assert/strict';
import { isNewerVersion, findApkAsset } from '../src/updates.js';

test('update version comparison handles tags, prefixes and equal versions', () => {
  assert.equal(isNewerVersion('v1.0.26', '1.0.25'), true);
  assert.equal(isNewerVersion('1.0.26', 'v1.0.26'), false);
  assert.equal(isNewerVersion('v1.0.24', '1.0.25'), false);
  assert.equal(isNewerVersion('v1.1', '1.0.25'), true);
  assert.equal(isNewerVersion('v2.0.0', '1.9.9'), true);
});

test('update release payload resolves the APK asset for in-app install', () => {
  const release = {
    tag_name: 'v1.0.26',
    assets: [
      { name: 'Duskward-Studio-Setup-1.0.26.exe', size: 1000, browser_download_url: 'https://github.com/chaotiKKK/duskward-studio/releases/download/v1.0.26/Duskward-Studio-Setup-1.0.26.exe' },
      { name: 'Duskward.Studio-1.0.26-release.apk', size: 12345678, browser_download_url: 'https://github.com/chaotiKKK/duskward-studio/releases/download/v1.0.26/Duskward.Studio-1.0.26-release.apk' },
      { name: 'Duskward.Studio-1.0.26-release.aab', size: 9000, browser_download_url: 'https://github.com/chaotiKKK/duskward-studio/releases/download/v1.0.26/Duskward.Studio-1.0.26-release.aab' },
    ],
  };
  const apk = findApkAsset(release);
  assert.equal(apk.version, '1.0.26');
  assert.equal(apk.size, 12345678);
  assert.match(apk.url, /\Duskward\.Studio-1\.0\.26-release\.apk$/);
  assert.equal(findApkAsset({ tag_name: 'v1.0.26', assets: [{ name: 'notes.txt', browser_download_url: 'https://example.com/x' }] }), null);
  assert.equal(findApkAsset(null), null);
});
