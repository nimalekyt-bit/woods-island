import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { signedDocument } from './sign-update-document.mjs';

const [version, revisionText, archivePath] = process.argv.slice(2);
assert(/^\d+\.\d+\.\d+$/.test(version ?? '') && archivePath, 'Usage: package-ui-patch.mjs <base> <revision> <archive>');
const revision = Number(revisionText);
assert(/^\d+$/.test(revisionText ?? '') && Number.isSafeInteger(revision) && revision > 0 && revision <= 0xffff_ffff,
  'A positive integer patch revision is required');
const runtime = JSON.parse(await readFile('dist/runtime-manifest.json', 'utf8'));
assert.equal(runtime.version, version, 'Patch targets a different native version');
const path = resolve(archivePath);
const bytes = await readFile(path);
assert(bytes.length > 0 && bytes.length <= 8 * 1024 * 1024, 'Interface patch must be at most 8 MiB');
const sha256 = createHash('sha256').update(bytes).digest('hex');
const output = dirname(path);
const descriptor = { kind: 'woods-island-ui-patch', schemaVersion: 1, baseVersion: version, revision, bytes: bytes.length, sha256 };
const signed = await signedDocument(version, join(output, 'ui-patch.json'), descriptor);
await writeFile(join(output, `${sha256}.zip`), bytes);
await writeFile(join(output, 'latest.json'), JSON.stringify(signed) + '\n');
console.log(`Signed interface patch ${version} revision ${revision} (${bytes.length} bytes)`);
