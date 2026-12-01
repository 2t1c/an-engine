import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_KEEP, parseKeep, isKept, planRelease, releaseSummary } from '../lib/engine-sync.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'engine-sync.mjs');

test('keep list: folders, files, globs, comments', () => {
  const keep = [...DEFAULT_KEEP, ...parseKeep('# mine\nprompts/voice.md\nstyle/*.md\nlab/**/notes.txt\n\n')];
  assert.ok(isKept('config/pages.json', keep));
  assert.ok(isKept('voice/kim.md', keep));
  assert.ok(isKept('experiments/a/b.json', keep));
  assert.ok(isKept('.engine-keep', keep));
  assert.ok(isKept('prompts/voice.md', keep));
  assert.ok(isKept('style/hooks.md', keep));
  assert.ok(!isKept('style/deep/hooks.md', keep));
  assert.ok(isKept('lab/x/y/notes.txt', keep));
  assert.ok(!isKept('lib/config.mjs', keep));
  assert.ok(!isKept('configs.mjs', keep));
});

test('the shipped examples stay the engine\'s, even inside config/', () => {
  assert.ok(!isKept('config/pages.example.json'));
  assert.ok(isKept('config/pages.json'));
});

test('plan: untouched engine files are taken, shared ones contested, kept ones left alone', () => {
  const plan = planRelease({
    buyerChanged: ['lib/a.mjs', 'config/pages.json', 'voice/me.md'],
    engineChanged: ['lib/a.mjs', 'lib/b.mjs', 'config/pages.json', 'config/pages.example.json'],
  });
  assert.deepEqual(plan.taken, ['config/pages.example.json', 'lib/b.mjs']);
  assert.deepEqual(plan.contested, ['lib/a.mjs']);
  assert.deepEqual(plan.kept, ['config/pages.json']);
  const s = releaseSummary({ fromSha: 'aaaaaaaaa', toSha: 'bbbbbbbbb', plan, checkOk: false });
  assert.match(s, /aaaaaaa -> bbbbbbb/);
  assert.match(s, /FAILED/);
  assert.match(s, /`lib\/a\.mjs`/);
});

function sh(cwd, cmd, ...a) {
  const r = spawnSync(cmd, a, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${cmd} ${a.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}
const put = (dir, path, text) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); };
const read = (dir, path) => readFileSync(join(dir, path), 'utf8');

test('a release lands in a clone and the buyer wins every collision', { skip: spawnSync('git', ['--version']).status !== 0 }, () => {
  const root = mkdtempSync(join(tmpdir(), 'engine-sync-'));
  try {
    const engine = join(root, 'engine'), clone = join(root, 'clone');
    mkdirSync(engine);
    sh(engine, 'git', 'init', '-q', '-b', 'main');
    sh(engine, 'git', 'config', 'user.email', 'e@example.com'); sh(engine, 'git', 'config', 'user.name', 'Engine');
    put(engine, 'lib/rules.mjs', 'export const A = 1;\nexport const B = 2;\nexport const C = 3;\n');
    put(engine, 'lib/other.mjs', 'export const X = 1;\n');
    put(engine, 'lib/gone.mjs', 'export const G = 1;\n');
    put(engine, 'config/pages.example.json', '{"v":1}\n');
    put(engine, '.gitignore', 'tmp/\n');
    sh(engine, 'git', 'add', '-A'); sh(engine, 'git', 'commit', '-q', '-m', 'v1');

    sh(root, 'git', 'clone', '-q', '--single-branch', '--branch', 'main', engine, 'clone');
    sh(clone, 'git', 'remote', 'rename', 'origin', 'upstream');
    sh(clone, 'git', 'config', 'user.email', 'b@example.com'); sh(clone, 'git', 'config', 'user.name', 'Buyer');
    // The buyer's own changes: his voice, his config, an edit to an engine rule, a deleted engine file.
    put(clone, 'config/pages.json', '{"mine":true}\n');
    put(clone, 'voice/me.md', 'my voice\n');
    put(clone, 'lib/rules.mjs', 'export const A = 100;\nexport const B = 2;\nexport const C = 3;\n');
    sh(clone, 'git', 'rm', '-q', 'lib/gone.mjs');
    sh(clone, 'git', 'add', '-A'); sh(clone, 'git', 'commit', '-q', '-m', 'buyer changes');

    // The next engine release touches the same line, another line, another file, the deleted file,
    // the example config, and tries to ship a voice file.
    put(engine, 'lib/rules.mjs', 'export const A = 9;\nexport const B = 2;\nexport const C = 30;\n');
    put(engine, 'lib/other.mjs', 'export const X = 2;\n');
    put(engine, 'lib/gone.mjs', 'export const G = 2;\n');
    put(engine, 'config/pages.example.json', '{"v":2}\n');
    put(engine, 'voice/me.md', 'engine voice\n');
    sh(engine, 'git', 'add', '-A'); sh(engine, 'git', 'commit', '-q', '-m', 'v2');

    const r = spawnSync(process.execPath, [SCRIPT], { cwd: clone, encoding: 'utf8', env: { ...process.env, ENGINE_SYNC_ROOT: clone, ENGINE_SYNC_SKIP_CHECK: '1' } });
    assert.equal(r.status, 0, r.stderr + r.stdout);

    assert.equal(read(clone, 'lib/rules.mjs'), 'export const A = 100;\nexport const B = 2;\nexport const C = 30;\n', 'buyer keeps his line, engine change elsewhere lands');
    assert.equal(read(clone, 'lib/other.mjs'), 'export const X = 2;\n');
    assert.equal(read(clone, 'config/pages.example.json'), '{"v":2}\n');
    assert.equal(read(clone, 'config/pages.json'), '{"mine":true}\n');
    assert.equal(read(clone, 'voice/me.md'), 'my voice\n');
    assert.ok(!existsSync(join(clone, 'lib/gone.mjs')), 'a file the buyer deleted stays deleted');
    const v = JSON.parse(read(clone, '.engine-version.json'));
    assert.equal(v.engine, sh(engine, 'git', 'rev-parse', 'HEAD'));
    assert.equal(sh(clone, 'git', 'status', '--porcelain'), '');
    assert.match(sh(clone, 'git', 'rev-parse', '--abbrev-ref', 'HEAD'), /^engine-update-/);

    // A second run with nothing new reports up to date.
    const again = spawnSync(process.execPath, [SCRIPT], { cwd: clone, encoding: 'utf8', env: { ...process.env, ENGINE_SYNC_ROOT: clone, ENGINE_SYNC_SKIP_CHECK: '1' } });
    assert.equal(again.status, 3, again.stderr + again.stdout);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
