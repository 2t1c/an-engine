import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIRTABLE_TABLE_NAMES, mapAirtable, matchSocialSets, chatsFromUpdates, STEPS } from '../lib/onboard.mjs';
import { readConfigFile } from '../lib/config-file.mjs';

test('every table key the example config lists has a template table name', () => {
  process.env.ENGINE_EXAMPLES = '1';
  const ex = readConfigFile('airtable');
  for (const k of [...Object.keys(ex.tables), 'accounts']) assert.ok(AIRTABLE_TABLE_NAMES[k], `no template name for ${k}`);
});

test('airtable: tables found by name across bases, case and spacing ignored', () => {
  const bases = [
    { id: 'appSWIPE0000000001', tables: [{ id: 'tbl1', name: 'swipe threads' }, { id: 'tbl2', name: 'Config' }] },
    { id: 'appCLIPS0000000001', tables: [{ id: 'tbl3', name: 'Clips' }, { id: 'tbl4', name: 'Growth-Log' }] },
  ];
  const { config, missing } = mapAirtable(bases, { records: { config: 'recKEEP' } });
  assert.equal(config.tables.swipe, 'tbl1');
  assert.equal(config.tables.config, 'tbl2');
  assert.equal(config.tables.clips, 'tbl3');
  assert.equal(config.tables.growth, 'tbl4');
  assert.equal(config.bases.clips, 'appCLIPS0000000001');
  assert.equal(config.bases.growth, 'appCLIPS0000000001');
  assert.equal(config.records.config, 'recKEEP');
  assert.ok(missing.some((m) => m.startsWith('seeds')));
});

test('airtable: a table in two bases is reported and the first one used', () => {
  const bases = [{ id: 'a', tables: [{ id: 't1', name: 'Seeds' }] }, { id: 'b', tables: [{ id: 't2', name: 'Seeds' }] }];
  const { config, duplicates } = mapAirtable(bases);
  assert.equal(config.tables.seeds, 't1');
  assert.equal(duplicates.length, 1);
});

test('typefully: pages matched by handle; set ids kept unless overwrite', () => {
  const pages = { pages: [{ handle: 'PageOne', typefullySocialSetId: 0 }, { handle: 'PageTwo', typefullySocialSetId: 7 }, { handle: 'Nope', typefullySocialSetId: 0 }] };
  const sets = [{ id: 11, username: 'pageone' }, { id: 22, username: '@PageTwo' }];
  const r = matchSocialSets(pages, sets);
  assert.equal(r.pagesConfig.pages[0].typefullySocialSetId, 11);
  assert.equal(r.pagesConfig.pages[1].typefullySocialSetId, 7);
  assert.deepEqual(r.unmatched, ['Nope']);
  assert.equal(matchSocialSets(pages, sets, { overwrite: true }).pagesConfig.pages[1].typefullySocialSetId, 22);
});

test('telegram: group chats with topics, private chats skipped', () => {
  const chats = chatsFromUpdates([
    { message: { chat: { id: 1, type: 'private' } } },
    { message: { chat: { id: -1001, type: 'supergroup', title: 'Ops' }, is_topic_message: true, message_thread_id: 5 } },
    { message: { chat: { id: -1001, type: 'supergroup', title: 'Ops' } } },
    { my_chat_member: { chat: { id: -1002, type: 'group', title: 'Other' } } },
  ]);
  assert.deepEqual(chats.map((c) => c.id), [-1001, -1002]);
  assert.deepEqual(chats[0].topics, [5]);
});

test('onboarding steps are ordered and unique', () => {
  assert.equal(new Set(STEPS.map((s) => s.id)).size, STEPS.length);
  assert.equal(STEPS.at(-1).id, 'check');
});
