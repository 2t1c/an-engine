// lib/config-file.mjs in a buyer's clone. The engine's own tests pin its defaults (the roster is ['example'],
// no boosters, no style pilot); a clone whose config/pages.json is filled in must still pass them, because
// `npm run check` is required on every commit there (first dry run on a buyer's clone, 2026-12-04).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, cpSync, symlinkSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readConfigFile } from '../lib/config-file.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXAMPLE = JSON.parse(readFileSync(join(ROOT, 'config', 'pages.example.json'), 'utf8'));
const FILLED = { pages: [{ ...EXAMPLE.pages[0], id: 'buyer-one', name: 'Buyer One', handle: 'BuyerOne', typefullySocialSetId: 101, active: true },
  { ...EXAMPLE.pages[0], id: 'buyer-two', name: 'Buyer Two', handle: 'BuyerTwo', typefullySocialSetId: 102, levantaSubidPrefix: 'x-thread-two' }] };

function configDir() {
  const dir = mkdtempSync(join(tmpdir(), 'engine-config-'));
  writeFileSync(join(dir, 'pages.json'), JSON.stringify(FILLED));
  writeFileSync(join(dir, 'pages.example.json'), JSON.stringify(EXAMPLE));
  return dir;
}

const withEnv = (value, fn) => {
  const before = process.env.ENGINE_EXAMPLES;
  if (value == null) delete process.env.ENGINE_EXAMPLES; else process.env.ENGINE_EXAMPLES = value;
  try { return fn(); } finally { if (before == null) delete process.env.ENGINE_EXAMPLES; else process.env.ENGINE_EXAMPLES = before; }
};

test("a filled config file wins over the example in a clone's normal run", () => {
  const dir = configDir();
  const v = withEnv(undefined, () => readConfigFile('pages', { dir }));
  assert.deepEqual(v.pages.map((p) => p.id), ['buyer-one', 'buyer-two']);
});

test('ENGINE_EXAMPLES=1 reads the example even when the filled file exists', () => {
  const dir = configDir();
  const v = withEnv('1', () => readConfigFile('pages', { dir }));
  assert.deepEqual(v.pages.map((p) => p.id), ['example']);
});

test('any other ENGINE_EXAMPLES value is not the switch', () => {
  const dir = configDir();
  const v = withEnv('0', () => readConfigFile('pages', { dir }));
  assert.deepEqual(v.pages.map((p) => p.id), ['buyer-one', 'buyer-two']);
});

test('a missing or broken file falls back to the example, never throws', () => {
  const dir = mkdtempSync(join(tmpdir(), 'engine-config-'));
  writeFileSync(join(dir, 'pages.example.json'), JSON.stringify(EXAMPLE));
  assert.deepEqual(withEnv('1', () => readConfigFile('pages', { dir })).pages.map((p) => p.id), ['example']);
  writeFileSync(join(dir, 'pages.json'), '{ not json');
  assert.deepEqual(withEnv('1', () => readConfigFile('pages', { dir })).pages.map((p) => p.id), ['example']);
  assert.deepEqual(readConfigFile('nothing-here', { dir }), {});
});

// The proof the clone needed: the roster tests themselves, run in a scratch copy of this repo whose
// config/pages.json is filled in and which has no queues/ folder, exactly like a fresh clone before its first run.
test('the roster tests pass in a scratch clone with a filled config/pages.json and no queues/', { timeout: 60_000 }, () => {
  const scratch = mkdtempSync(join(tmpdir(), 'engine-clone-'));
  try {
    cpSync(ROOT, scratch, { recursive: true, filter: (src) => !['node_modules', '.git', 'queues', 'runs', 'logs'].includes(basename(src)) || dirname(src) !== ROOT });
    symlinkSync(join(ROOT, 'node_modules'), join(scratch, 'node_modules'), 'dir');
    mkdirSync(join(scratch, 'config'), { recursive: true });
    writeFileSync(join(scratch, 'config', 'pages.json'), JSON.stringify(FILLED, null, 2));
    // Not under this runner: a child `node --test` that inherits NODE_TEST_CONTEXT reports to it and prints nothing.
    const env = { ...process.env }; delete env.ENGINE_EXAMPLES; delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--test', 'tests/accounts.test.mjs', 'tests/load.test.mjs'], { cwd: scratch, env, encoding: 'utf8' });
    assert.equal(r.status, 0, `roster tests failed in the scratch clone:\n${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /# fail 0/);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
});
