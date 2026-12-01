import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schemaFromMeta, withTimeZone, baseRequest, linkSteps, computedOrder, computedRequest, PLAIN_TYPES, TZ } from '../lib/airtable-schema.mjs';
import { AIRTABLE_TABLE_NAMES } from '../lib/onboard.mjs';

const meta = { tables: [
  { id: 'tblA', name: 'Posts', primaryFieldId: 'f1', fields: [
    { id: 'f1', name: 'Post', type: 'singleLineText' },
    { id: 'fldVVVVVVVVVVVVVV', name: 'Views', type: 'number', options: { precision: 0 } },
    { id: 'f3', name: 'Page', type: 'singleSelect', options: { choices: [{ id: 's1', name: 'Somebody', color: 'blueLight2' }] } },
    { id: 'f4', name: 'Seed', type: 'multipleRecordLinks', options: { linkedTableId: 'tblB', inverseLinkFieldId: 'g2', prefersSingleRecordLink: true } },
    { id: 'f5', name: 'Per 1k', type: 'formula', options: { formula: "{fldVVVVVVVVVVVVVV}/1000 & DATETIME_FORMAT(SET_TIMEZONE(NOW(), 'Asia/Bangkok'), 'HH')" } },
    { id: 'f6', name: 'Go', type: 'formula', options: { formula: '"https://example.com/hook?r=" & RECORD_ID()' } },
    { id: 'f7', name: 'Push', type: 'button' },
    { id: 'f8', name: 'At', type: 'dateTime', options: { dateFormat: { name: 'iso' }, timeFormat: { name: '24hour' }, timeZone: 'Asia/Bangkok' } },
  ] },
  { id: 'tblB', name: 'Seeds', primaryFieldId: 'g1', fields: [
    { id: 'g1', name: 'Name', type: 'singleLineText' },
    { id: 'g2', name: 'Posts', type: 'multipleRecordLinks', options: { linkedTableId: 'tblA', inverseLinkFieldId: 'f4' } },
    { id: 'g3', name: 'Views', type: 'rollup', options: { recordLinkFieldId: 'g2', fieldIdInLinkedTable: 'fldVVVVVVVVVVVVVV', result: { type: 'number' } } },
    { id: 'g4', name: 'Count', type: 'count', options: { recordLinkFieldId: 'g2' } },
  ] },
] };

test('schema from meta: names not ids, scrubbed choices, no operator links, owner time zone', () => {
  const { tables, skipped } = schemaFromMeta(meta, { scrub: ['Posts.Page'] });
  const posts = tables[0], seeds = tables[1];
  assert.deepEqual(posts.fields.find((f) => f.name === 'Page').options.choices, []);
  assert.match(posts.fields.find((f) => f.name === 'Per 1k').options.formula, new RegExp(`^\\{Views\\}/1000 .*'${TZ}'`));
  assert.equal(posts.fields.find((f) => f.name === 'Go').options.formula, '""');
  assert.equal(posts.fields.find((f) => f.name === 'At').options.timeZone, TZ);
  assert.ok(!posts.fields.some((f) => f.name === 'Push'));
  assert.ok(skipped.some((s) => s.startsWith('Posts.Push')) && skipped.some((s) => s.startsWith('Posts.Go')));
  assert.deepEqual(seeds.fields.find((f) => f.name === 'Views').options, { link: 'Posts', field: 'Views', formula: 'SUM(values)' });
  assert.equal(seeds.fields.find((f) => f.name === 'Posts').options.isInverse, true, 'the far side of a link is not created twice');
  const tz = withTimeZone({ tables }, 'UTC');
  assert.equal(tz.tables[0].fields.find((f) => f.name === 'At').options.timeZone, 'utc');
  assert.match(tz.tables[0].fields.find((f) => f.name === 'Per 1k').options.formula, /'UTC'/);
});

test('build plan: plain fields first, one side of each link, computed fields after their inputs', () => {
  const base = { name: 'B', tables: schemaFromMeta(meta).tables };
  const req = baseRequest(base, 'wspAAAAAAAAAAAAAA');
  assert.ok(req.tables.every((t) => t.fields.every((f, i) => i === 0 || PLAIN_TYPES.has(f.type))));
  assert.deepEqual(linkSteps(base), [{ table: 'Posts', name: 'Seed', linkedTable: 'Seeds', inverse: 'Posts', single: true }]);
  const { order, blocked } = computedOrder(base, (t) => (t === 'Posts' ? ['Post', 'Views', 'Seed'] : ['Name', 'Posts']));
  assert.deepEqual(blocked, []);
  assert.deepEqual(order.map((s) => s.field.name).sort(), ['Count', 'Go', 'Per 1k', 'Views']);
  const ids = { 'Seeds.Posts': 'fldL', 'Posts.Views': 'fldV' };
  const rollup = order.find((s) => s.table === 'Seeds' && s.field.name === 'Views');
  assert.deepEqual(computedRequest(rollup, (t, n, via) => ids[via ? `Posts.${n}` : `${t}.${n}`]).options, { recordLinkFieldId: 'fldL', fieldIdInLinkedTable: 'fldV', formula: 'SUM(values)' });
  assert.deepEqual(computedOrder(base, () => ['Post']).blocked.length > 0, true, 'missing inputs are reported, not guessed');
});

test('the shipped schema holds every table the engine maps', () => {
  const schema = JSON.parse(readFileSync(new URL('../schema/airtable.json', import.meta.url), 'utf8'));
  const names = new Set(schema.bases.flatMap((b) => b.tables.map((t) => t.name)));
  for (const [key, name] of Object.entries(AIRTABLE_TABLE_NAMES)) assert.ok(names.has(name), `${key}: table "${name}"`);
  for (const b of schema.bases) assert.deepEqual(computedOrder(b, (t) => b.tables.find((x) => x.name === t).fields.filter((f, i) => i === 0 || PLAIN_TYPES.has(f.type) || f.type === 'multipleRecordLinks').map((f) => f.name)).blocked, [], b.name);
});
