import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECRETS, PAIRS, ONE_OF, secretsStatus, secret } from '../lib/secrets.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('.env.example lists exactly the contract, in order', () => {
  const names = readFileSync(join(ROOT, '.env.example'), 'utf8').split('\n').filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => l.split('=')[0]);
  assert.deepEqual(names, SECRETS.map((s) => s.name));
});

test('.env.example carries no values', () => {
  for (const l of readFileSync(join(ROOT, '.env.example'), 'utf8').split('\n')) {
    if (/^[A-Z0-9_]+=/.test(l)) assert.match(l, /=$/, `${l.split('=')[0]} has a value`);
  }
});

test('every pair and one-of group names secrets in the contract', () => {
  const names = new Set(SECRETS.map((s) => s.name));
  for (const pair of PAIRS) for (const n of pair) assert.ok(names.has(n), n);
  for (const group of ONE_OF) for (const n of group) assert.ok(names.has(n), n);
});

// The Jev key (first dry run on a buyer's clone, 2026-12-04): with neither route set, laws.json's donor screen
// at mode decide rejected every donor as not read. The contract says so before any run does.
test('the Jev key is in the contract as an operator-paid one-of group, not a required single', () => {
  const jev = SECRETS.filter((s) => s.feature === 'jev');
  assert.deepEqual(jev.map((s) => s.name), ['TYPESAFE_API_KEY', 'OPENROUTER_API_KEY']);
  assert.ok(jev.every((s) => s.owner === 'operator' && s.required === false));
  assert.ok(ONE_OF.some((g) => g.includes('TYPESAFE_API_KEY') && g.includes('OPENROUTER_API_KEY')));
});

test('a one-of group with none set is reported and fails ok; either member satisfies it', () => {
  const required = Object.fromEntries(SECRETS.filter((s) => s.required).map((s) => [s.name, 'x']));
  const none = secretsStatus(required);
  assert.equal(none.ok, false);
  assert.deepEqual(none.missingGroups, [['TYPESAFE_API_KEY', 'OPENROUTER_API_KEY']]);
  assert.deepEqual(none.missing, [], 'a one-of member is not a missing required secret');
  assert.equal(secretsStatus({ ...required, TYPESAFE_API_KEY: 'k' }).ok, true);
  assert.equal(secretsStatus({ ...required, OPENROUTER_API_KEY: 'k' }).ok, true);
  assert.equal(secretsStatus({ ...required, OPENROUTER_API_KEY: '  ' }).ok, false, 'whitespace does not count');
});

test('status reports missing required secrets and half pairs, never values', () => {
  const env = { TYPEFULLY_API_KEY: 'tf-secret-value', CLIPPER_URL: 'https://clip.example' };
  const s = secretsStatus(env);
  assert.equal(s.ok, false);
  assert.ok(s.missing.includes('LEVANTA_API_KEY'));
  assert.ok(!s.missing.includes('TYPEFULLY_API_KEY'));
  assert.deepEqual(s.halfPairs, [['CLIPPER_URL', 'CLIPPER_SERVICE_KEY']]);
  assert.ok(!JSON.stringify(s).includes('tf-secret-value'));
});

test('all required set, pairs whole and one of each group is ok; whitespace does not count as set', () => {
  const env = Object.fromEntries([...SECRETS.filter((s) => s.required).map((s) => s.name), ...ONE_OF.map((g) => g[0])].map((n) => [n, 'x']));
  assert.equal(secretsStatus(env).ok, true);
  assert.equal(secretsStatus({ ...env, LEVANTA_API_KEY: '   ' }).ok, false);
});

test('secret() names the missing secret without a value, and refuses names outside the contract', () => {
  assert.throws(() => secret('LEVANTA_API_KEY', {}), /LEVANTA_API_KEY is not set/);
  assert.throws(() => secret('SOME_OTHER_KEY', { SOME_OTHER_KEY: 'v' }), /not in the contract/);
  assert.equal(secret('LEVANTA_API_KEY', { LEVANTA_API_KEY: ' k ' }), 'k');
});
