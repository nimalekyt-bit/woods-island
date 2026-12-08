import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { github } from './release-github.mjs';
import { sha256 } from './release-contract.mjs';

const directory = process.argv[2];
assert(directory && process.env.GITHUB_TOKEN, 'A signed patch directory and repository credential are required');
const branch = 'ui-hotfixes';
const write = (path, value, method = 'POST') =>
  github(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
async function optional(path) {
  try { return await github(path); }
  catch (error) { if (error.message.endsWith(': HTTP 404')) return null; throw error; }
}

const descriptor = await readFile(join(directory, 'ui-patch.json'));
const latest = await readFile(join(directory, 'latest.json'));
const envelope = JSON.parse(latest);
assert.equal(envelope.payload, descriptor.toString('base64'));
assert.equal(envelope.signature, (await readFile(join(directory, 'ui-patch.json.sig'), 'utf8')).trim());
const { baseVersion, revision, bytes, sha256: expected } = JSON.parse(descriptor);
assert(/^\d+\.\d+\.\d+$/.test(baseVersion) && Number.isSafeInteger(revision) && revision > 0);
assert(/^[a-f0-9]{64}$/.test(expected));
const archive = await readFile(join(directory, expected + '.zip'));
assert.equal(archive.length, bytes);
assert.equal(sha256(archive), expected);
const prefix = 'v' + baseVersion;
const ref = await optional(`git/ref/heads/${branch}`);
const head = ref?.object.sha;
if (head) {
  const previous = await optional(`contents/${prefix}/latest.json?ref=${head}`);
  if (previous) {
    const prior = JSON.parse(Buffer.from(previous.content, 'base64'));
    const record = JSON.parse(Buffer.from(prior.payload, 'base64'));
    assert(revision > record.revision, 'Publish a higher patch revision');
  }
}
const entries = [
  [`${prefix}/${expected}.zip`, archive],
  [`${prefix}/latest.json`, latest],
];
const tree = await Promise.all(entries.map(async ([path, content]) => {
  const blob = await write('git/blobs', { content: content.toString('base64'), encoding: 'base64' });
  return { path, mode: '100644', type: 'blob', sha: blob.sha };
}));
const base = head ? (await github('git/commits/' + head)).tree.sha : undefined;
const output = await write('git/trees', { base_tree: base, tree });
const commit = await write('git/commits', {
  message: `Interface patch ${baseVersion} revision ${revision}`, tree: output.sha, parents: head ? [head] : [],
});
if (head) await write(`git/refs/heads/${branch}`, { sha: commit.sha, force: false }, 'PATCH');
else await write('git/refs', { ref: `refs/heads/${branch}`, sha: commit.sha });
const published = await github(`git/ref/heads/${branch}`);
assert.equal(published.object.sha, commit.sha, 'Patch is not the active feed revision');
console.log(`Published interface patch ${baseVersion} revision ${revision}`);
