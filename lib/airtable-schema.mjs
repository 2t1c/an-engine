// The engine's Airtable layout as data (schema/airtable.json), and the pure steps that turn it into
// an owner's own bases. scripts/airtable-schema-export.mjs writes the file from the operator's live
// bases (no records, no select options that name the operator's pages); `npm run onboard --
// airtable-create` builds it in the owner's workspace with the owner's token.
//
// Field references inside the schema are by NAME, never by id, so the file means the same thing in
// any account. Airtable creates plain fields with the table, then links, then computed fields
// (formula, rollup, count, created/modified time) once the fields they read exist.

/** Stands for the owner's time zone (engine.json buyer.timezone) until the bases are built. */
export const TZ = '__TZ__';

/** Field types Airtable takes when a table is created. Links and computed fields come after. */
export const PLAIN_TYPES = new Set(['singleLineText', 'multilineText', 'richText', 'email', 'url', 'phoneNumber', 'number', 'percent',
  'currency', 'duration', 'rating', 'date', 'dateTime', 'checkbox', 'singleSelect', 'multipleSelects', 'multipleAttachments',
  'singleCollaborator', 'multipleCollaborators', 'barcode']);
export const COMPUTED_TYPES = new Set(['formula', 'rollup', 'count', 'createdTime', 'lastModifiedTime']);
/** Types the API cannot create at all (a button is UI-only). They are left out and listed. */
export const SKIPPED_TYPES = new Set(['button', 'multipleLookupValues', 'autoNumber', 'createdBy', 'lastModifiedBy', 'externalSyncSource', 'aiText']);

/**
 * PURE. Turn one base's meta (GET /v0/meta/bases/{id}/tables) into the schema form: names instead
 * of ids, no descriptions, select options emptied where `scrub` names the field.
 * @param {{ tables: object[] }} meta
 * @param {{ include?: string[], scrub?: string[], rename?: Record<string,string> }} opts
 *   scrub: "Table.Field" entries whose choices name the operator's own pages, people or vendors.
 */
export function schemaFromMeta(meta, { include, scrub = [], rename = {} } = {}) {
  const all = meta?.tables || [];
  const tables = include ? all.filter((t) => include.includes(t.name)) : all;
  const tableName = new Map(all.map((t) => [t.id, rename[t.name] || t.name]));
  const fieldName = new Map(all.flatMap((t) => t.fields.map((f) => [f.id, f.name])));
  const kept = new Set(tables.map((t) => t.id));
  const skipped = [];
  const out = tables.map((t) => {
    const fields = [];
    const primary = t.fields.find((f) => f.id === t.primaryFieldId) || t.fields[0];
    for (const f of [primary, ...t.fields.filter((x) => x !== primary)]) {
      const where = `${t.name}.${f.name}`;
      if (SKIPPED_TYPES.has(f.type)) { skipped.push(`${where} (${f.type})`); continue; }
      const o = f.options || {};
      const field = { name: f.name, type: f.type };
      if (f.type === 'multipleRecordLinks') {
        if (!kept.has(o.linkedTableId)) { skipped.push(`${where} (links to a table not in the schema)`); continue; }
        field.options = { linkedTable: tableName.get(o.linkedTableId), inverse: fieldName.get(o.inverseLinkFieldId) || null, single: Boolean(o.prefersSingleRecordLink) };
      } else if (f.type === 'singleSelect' || f.type === 'multipleSelects') {
        field.options = { choices: scrub.includes(where) ? [] : (o.choices || []).map((c) => ({ name: c.name, ...(c.color ? { color: c.color } : {}) })) };
      } else if (f.type === 'formula') {
        let formula = String(o.formula || '').replace(/\{(fld[A-Za-z0-9]{14})\}/g, (m, id) => `{${fieldName.get(id) || id}}`);
        // A formula that builds a link to the operator's own services is emptied; time zones become the owner's.
        if (/https?:\/\//.test(formula)) { formula = '""'; skipped.push(`${where} (formula pointed at the operator's services: left empty)`); }
        field.options = { formula: formula.replace(/'[A-Z][A-Za-z]+\/[A-Za-z_]+'/g, `'${TZ}'`) };
      } else if (f.type === 'rollup') {
        const num = ['number', 'currency', 'percent'].includes(o.result?.type);
        field.options = { link: fieldName.get(o.recordLinkFieldId), field: fieldName.get(o.fieldIdInLinkedTable), formula: num ? 'SUM(values)' : 'ARRAYJOIN(values, ", ")' };
      } else if (f.type === 'count') {
        field.options = { link: fieldName.get(o.recordLinkFieldId) };
      } else if (f.type === 'lastModifiedTime') {
        field.options = { fields: (o.referencedFieldIds || []).map((id) => fieldName.get(id)).filter(Boolean) };
      } else if (['number', 'percent'].includes(f.type)) field.options = { precision: o.precision ?? 0 };
      else if (f.type === 'currency') field.options = { precision: o.precision ?? 2, symbol: o.symbol || '$' };
      else if (f.type === 'date') field.options = { dateFormat: o.dateFormat || { name: 'iso' } };
      else if (f.type === 'dateTime') field.options = { dateFormat: o.dateFormat || { name: 'iso' }, timeFormat: o.timeFormat || { name: '24hour' }, timeZone: /\//.test(o.timeZone || '') ? TZ : o.timeZone || 'utc' };
      else if (f.type === 'checkbox') field.options = { icon: o.icon || 'check', color: o.color || 'greenBright' };
      else if (f.type === 'rating') field.options = { icon: o.icon || 'star', color: o.color || 'yellowBright', max: o.max || 5 };
      else if (f.type === 'duration') field.options = { durationFormat: o.durationFormat || 'h:mm' };
      fields.push(field);
    }
    return { name: rename[t.name] || t.name, fields };
  });
  // A link is created once; Airtable makes its other side. Keep the side that comes first.
  const seen = new Set();
  for (const t of out) for (const f of t.fields) {
    if (f.type !== 'multipleRecordLinks') continue;
    const key = `${t.name}.${f.name}`;
    if (seen.has(key)) f.options.isInverse = true;
    else if (f.options.inverse) seen.add(`${f.options.linkedTable}.${f.options.inverse}`);
  }
  return { tables: out, skipped };
}

/** The options Airtable's create-field call takes for a plain field. */
function plainOptions(f) {
  if (f.type === 'singleSelect' || f.type === 'multipleSelects') return { choices: f.options?.choices || [] };
  if (['multipleAttachments', 'singleLineText', 'multilineText', 'richText', 'email', 'url', 'phoneNumber', 'barcode', 'singleCollaborator', 'multipleCollaborators'].includes(f.type)) return undefined;
  return f.options;
}

/** PURE. The schema with the owner's time zone put in. */
export function withTimeZone(base, tz = 'UTC') {
  const field = /^utc$/i.test(tz) ? 'utc' : tz; // a dateTime field takes 'utc', a formula 'UTC'
  return JSON.parse(JSON.stringify(base).split(`"timeZone":"${TZ}"`).join(`"timeZone":"${field}"`).split(TZ).join(tz));
}

/** PURE. The create-base request body: every table with its primary and plain fields. */
export function baseRequest(base, workspaceId) {
  return {
    name: base.name,
    workspaceId,
    tables: base.tables.map((t) => ({
      name: t.name,
      fields: t.fields.filter((f, i) => i === 0 || PLAIN_TYPES.has(f.type)).map((f, i) => {
        const type = i === 0 && !PLAIN_TYPES.has(f.type) ? 'singleLineText' : f.type;
        const options = type === f.type ? plainOptions(f) : undefined;
        return { name: f.name, type, ...(options ? { options } : {}) };
      }),
    })),
  };
}

/** PURE. The link fields to create after the base exists (one side of each link). */
export function linkSteps(base) {
  const steps = [];
  for (const t of base.tables) for (const f of t.fields.slice(1)) {
    if (f.type !== 'multipleRecordLinks' || f.options.isInverse) continue;
    steps.push({ table: t.name, name: f.name, linkedTable: f.options.linkedTable, inverse: f.options.inverse, single: f.options.single });
  }
  return steps;
}

/** Names a formula reads: {Field Name} tokens. */
export const formulaRefs = (formula = '') => [...String(formula).matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);

/**
 * PURE. Computed fields in an order that works: each one only after the fields it reads exist.
 * A field whose inputs never appear is returned in `blocked` instead.
 * @param {object} base
 * @param {(table: string) => Set<string>} existing names already in each table (plain + links)
 */
export function computedOrder(base, existing) {
  const have = new Map(base.tables.map((t) => [t.name, new Set(existing(t.name))]));
  const pending = base.tables.flatMap((t) => t.fields.slice(1).filter((f) => COMPUTED_TYPES.has(f.type)).map((f) => ({ table: t.name, field: f })));
  const order = [];
  const linkTarget = (table, link) => base.tables.find((t) => t.name === table)?.fields.find((f) => f.name === link)?.options?.linkedTable;
  const ready = ({ table, field: f }) => {
    const mine = have.get(table);
    if (f.type === 'formula') return formulaRefs(f.options.formula).every((n) => mine.has(n));
    if (f.type === 'count') return mine.has(f.options.link);
    if (f.type === 'rollup') return mine.has(f.options.link) && Boolean(have.get(linkTarget(table, f.options.link))?.has(f.options.field));
    if (f.type === 'lastModifiedTime') return (f.options?.fields || []).every((n) => mine.has(n));
    return true;
  };
  for (let progress = true; progress && pending.length;) {
    progress = false;
    for (let i = 0; i < pending.length; i++) {
      if (!ready(pending[i])) continue;
      const [step] = pending.splice(i--, 1);
      order.push(step);
      have.get(step.table).add(step.field.name);
      progress = true;
    }
  }
  return { order, blocked: pending.map((p) => `${p.table}.${p.field.name}`) };
}

/** PURE. The create-field body for a computed field, with names resolved to ids by `idOf`. */
export function computedRequest(step, idOf) {
  const { table, field: f } = step;
  if (f.type === 'formula') return { name: f.name, type: 'formula', options: { formula: f.options.formula } };
  if (f.type === 'count') return { name: f.name, type: 'count', options: { recordLinkFieldId: idOf(table, f.options.link) } };
  if (f.type === 'rollup') return { name: f.name, type: 'rollup', options: { recordLinkFieldId: idOf(table, f.options.link), fieldIdInLinkedTable: idOf(null, f.options.field, { table, link: f.options.link }), formula: f.options.formula } };
  if (f.type === 'lastModifiedTime') {
    const ids = (f.options?.fields || []).map((n) => idOf(table, n)).filter(Boolean);
    return { name: f.name, type: 'lastModifiedTime', ...(ids.length ? { options: { referencedFieldIds: ids } } : {}) };
  }
  return { name: f.name, type: f.type };
}
