import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = dirname(fileURLToPath(new URL('../package.json', import.meta.url)));

export function signFile(version, path) {
  assert(process.env.TAURI_SIGNING_PRIVATE_KEY || process.env.TAURI_SIGNING_PRIVATE_KEY_PATH,
    'Release signing key is not configured');
  const cli = join(app, 'node_modules/@tauri-apps/cli/tauri.js');
  const result = spawnSync(process.execPath, [cli, 'signer', 'sign', '--app-version', version, path],
    { cwd: app, env: process.env, windowsHide: true, encoding: 'utf8' });
  if (result.error || result.status !== 0) throw Error('Update signing failed');
}

export async function signedDocument(version, path, document) {
  const payload = Buffer.from(JSON.stringify(document));
  assert(payload.length <= 8192, 'Signed document is too large');
  await writeFile(path, payload);
  signFile(version, path);
  const signature = (await readFile(path + '.sig', 'utf8')).trim();
  assert(signature.length > 0 && signature.length <= 4096, 'Unexpected signature size');
  return { payload: payload.toString('base64'), signature };
}

function parts(version) {
  assert(typeof version === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version),
    'A stable version is required');
  return version.split('.').map(BigInt);
}

export async function releasePolicy(version) {
  const target = parts(version);
  let options;
  try {
    options = JSON.parse(await readFile(join(app, 'releases', version, 'update-policy.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    options = { notice: 'normal' };
  }
  assert(['normal', 'quiet', 'required'].includes(options.notice));
  assert.deepEqual(Object.keys(options).sort(), options.notice === 'required'
    ? ['notice', 'requirement'] : ['notice']);
  if (options.notice === 'required') {
    const { minimumVersion, deadline, reason, service } = options.requirement;
    assert(Object.keys(options.requirement).every(key => ['minimumVersion', 'deadline', 'reason', 'service'].includes(key)));
    const floor = parts(minimumVersion);
    const different = floor.findIndex((part, index) => part !== target[index]);
    assert(different === -1 || floor[different] < target[different], 'The update must meet the required version');
    assert(Number.isSafeInteger(deadline) && deadline >= 1_600_000_000 && deadline <= 4_102_444_800);
    assert.deepEqual(Object.keys(reason).sort(), ['en', 'ru']);
    assert(Object.values(reason).every(text => typeof text === 'string' && text.trim() &&
      [...text].length <= 300 && !/\p{Cc}/u.test(text)));
    assert(service === undefined || service === 'releaseClips', 'Unknown affected service');
  }
  return { kind: 'woods-island-update-policy', schemaVersion: 1, version, ...options };
}
