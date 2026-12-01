#!/usr/bin/env node
// npm run settle -- --from 2026-12-01 --to 2026-12-31            print the statement for a period
// npm run settle -- --from 2026-12-01 --to 2026-12-31 --record   ...and append it to books/settlements.jsonl
//
// Run it once Levanta has paid out for the period's sales. Commissions are the owner's Levanta
// account by sale date in the period; expenses are the approved rows of books/expenses.jsonl dated in
// it; the carry comes from the last recorded settlement. Rules: lib/books.mjs (the agreement's).
import { readFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, levanta } from '../lib.mjs';
import { readConfigFile } from '../lib/config-file.mjs';
import { parseExpenses, inRange, commissionsFrom, settle, formatStatement } from '../lib/books.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const from = opt('--from'), to = opt('--to');
if (!/^\d{4}-\d{2}-\d{2}$/.test(from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(to || '') || from > to) {
  console.error('usage: npm run settle -- --from YYYY-MM-DD --to YYYY-MM-DD [--record]'); process.exit(1);
}
const env = loadEnv();
if (!env.LEVANTA_API_KEY) { console.error('LEVANTA_API_KEY is not set.'); process.exit(1); }
const engine = readConfigFile('engine'), pages = readConfigFile('pages').pages || [];
const operatorPct = engine.profitShare?.operatorPct ?? 50;

const books = join(ROOT, 'books');
const settledFile = join(books, 'settlements.jsonl');
const settled = existsSync(settledFile) ? readFileSync(settledFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const overlap = settled.find((s) => !(to < s.from || from > s.to));
if (overlap) { console.error(`${from}..${to} overlaps the settled period ${overlap.from}..${overlap.to}.`); process.exit(1); }
const carry = settled.at(-1)?.result?.carryOut || {};

const { rows, problems } = parseExpenses(existsSync(join(books, 'expenses.jsonl')) ? readFileSync(join(books, 'expenses.jsonl'), 'utf8') : '');
if (problems.length) { for (const p of problems) console.error(`books/expenses.jsonl ${p}`); console.error('Fix the books before settling.'); process.exit(1); }
const reports = await levanta(env).listReports({ start: from, end: to });
const { commission } = commissionsFrom(reports, pages, { from, to });
const result = settle({ commission, expenses: inRange(rows, from, to), carry, operatorPct });
console.log(formatStatement({ from, to, result, operatorPct }));

if (args.includes('--record')) {
  mkdirSync(books, { recursive: true });
  appendFileSync(settledFile, `${JSON.stringify({ from, to, operatorPct, result, recordedAt: new Date().toISOString() })}\n`);
  console.log('\nrecorded in books/settlements.jsonl');
}
