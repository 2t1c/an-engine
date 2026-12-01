#!/usr/bin/env node
// node scripts/engine-sync.mjs [--remote upstream] [--branch main] [--dry] [--push]
//
// Takes the latest engine release into this clone on a new branch `engine-update-<sha>`:
//   - engine changes to files the buyer never touched land as they are;
//   - where both sides changed a file, git merges what does not collide and the buyer's side wins
//     every collision (merge -X ours); a file one side deleted keeps the buyer's state;
//   - paths in the keep list (lib/engine-sync.mjs DEFAULT_KEEP + .engine-keep) are never touched.
// Then it records the engine version in .engine-version.json, commits, and runs `npm run check`.
// The summary goes to stdout and tmp/engine-update.md. Exit 0 = committed and check passed,
// 2 = committed but the check failed (leave it for the operator), 1 = could not run, 3 = up to date.
//
// The bridge needs a read-only token for the engine repo (ENGINE_READ_TOKEN in the GitHub workflow).
// When the partnership ends, the operator revokes it and the bridge stops; nothing here breaks.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_KEEP, parseKeep, planRelease, releaseSummary } from '../lib/engine-sync.mjs';

const ROOT = process.env.ENGINE_SYNC_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const flag = (name) => args.includes(name);
const REMOTE = opt('--remote', 'upstream');
const BRANCH = opt('--branch', 'main');

function git(gitArgs, { allowFail = false } = {}) {
  const r = spawnSync('git', gitArgs, { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0 && !allowFail) {
    console.error(`git ${gitArgs.join(' ')} failed:\n${(r.stderr || r.stdout || '').trim()}`);
    process.exit(1);
  }
  return { ok: r.status === 0, out: (r.stdout || '').trim() };
}
const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);
const existsAt = (rev, path) => git(['cat-file', '-e', `${rev}:${path}`], { allowFail: true }).ok;

if (git(['status', '--porcelain']).out) {
  console.error('engine-sync: the working tree has uncommitted changes. Commit or stash them first.');
  process.exit(1);
}
git(['fetch', '--quiet', REMOTE, BRANCH]);
const engine = git(['rev-parse', 'FETCH_HEAD']).out;
const head = git(['rev-parse', 'HEAD']).out;
const base = git(['merge-base', head, engine]).out;
if (base === engine) { console.log('engine-sync: already up to date with the engine.'); process.exit(3); }

const keepFile = join(ROOT, '.engine-keep');
const keep = [...DEFAULT_KEEP, ...(existsSync(keepFile) ? parseKeep(readFileSync(keepFile, 'utf8')) : [])];
const plan = planRelease({
  buyerChanged: lines(git(['diff', '--name-only', base, head]).out),
  engineChanged: lines(git(['diff', '--name-only', base, engine]).out),
  keep,
});

if (flag('--dry')) {
  console.log(releaseSummary({ fromSha: base, toSha: engine, plan, checkOk: true }).replace('**Check:** passed', '**Check:** not run (--dry)'));
  process.exit(0);
}

const branch = `engine-update-${engine.slice(0, 7)}`;
git(['checkout', '-B', branch]);
const merged = git(['merge', '--no-edit', '--no-commit', '--no-ff', '-X', 'ours', engine], { allowFail: true });
if (!merged.ok) {
  // Only modify/delete and similar whole-file conflicts get here: keep the buyer's state of the file.
  for (const p of lines(git(['diff', '--name-only', '--diff-filter=U']).out)) {
    if (existsAt(head, p)) { git(['checkout', head, '--', p]); git(['add', '--', p]); }
    else git(['rm', '-q', '-f', '--', p]);
  }
}
for (const p of plan.kept) {
  if (existsAt(head, p)) git(['checkout', head, '--', p]);
  else git(['rm', '-q', '-f', '--ignore-unmatch', '--', p]);
}

const versionFile = join(ROOT, '.engine-version.json');
let previous = null;
try { previous = JSON.parse(readFileSync(versionFile, 'utf8')).engine || null; } catch { /* first release */ }
writeFileSync(versionFile, `${JSON.stringify({ engine, previous, takenAt: new Date().toISOString() }, null, 2)}\n`);
git(['add', '-A']);
git(['commit', '-q', '-m', `Engine update ${engine.slice(0, 7)}`, '-m', `Taken from ${REMOTE}/${BRANCH}; the buyer's side wins every collision.`]);

const check = process.env.ENGINE_SYNC_SKIP_CHECK === '1'
  ? { status: 0 }
  : spawnSync(process.execPath, ['scripts/check.mjs'], { cwd: ROOT, stdio: 'inherit' });
const checkOk = check.status === 0;
const summary = releaseSummary({ fromSha: base, toSha: engine, plan, checkOk });
mkdirSync(join(ROOT, 'tmp'), { recursive: true });
writeFileSync(join(ROOT, 'tmp', 'engine-update.md'), `${summary}\n`);
console.log(`\n${summary}\n\nbranch: ${branch}`);

if (flag('--push')) git(['push', '-q', '-u', 'origin', branch]);
process.exit(checkOk ? 0 : 2);
