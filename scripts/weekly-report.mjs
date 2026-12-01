#!/usr/bin/env node
// npm run weekly-report                       last Monday-Sunday week, printed
// npm run weekly-report -- --send             ...and posted to the Telegram group (topic telegram.topics.weekly)
// npm run weekly-report -- --week 2026-12-07  a given week (its Monday)
// npm run weekly-report -- --no-views         skip the X views read
//
// Views are each page's threads posted that week, read on X when the report runs (first tweet).
// Commissions come from the owner's Levanta account (by sale date), expenses from
// books/expenses.jsonl (approved rows only count). The net and the split are an estimate until
// Levanta pays; scripts/settle.mjs settles a period for real. Read-only apart from the Telegram post.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, levanta, typefully } from '../lib.mjs';
import { publishedDrafts, statusIdOf, xViews } from '../x-views.mjs';
import { readConfigFile } from '../lib/config-file.mjs';
import { parseExpenses, inRange, commissionsFrom, weekRange, formatWeekly, viewsFrom } from '../lib/books.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const env = loadEnv();

if (!env.LEVANTA_API_KEY) { console.error('LEVANTA_API_KEY is not set.'); process.exit(1); }
const engine = readConfigFile('engine'), pages = readConfigFile('pages').pages || [];
const range = weekRange(new Date().toISOString().slice(0, 10), opt('--week'));
const from = range.monthStart < range.from ? range.monthStart : range.from;

const reports = await levanta(env).listReports({ start: from, end: range.to });
const week = commissionsFrom(reports, pages, { from: range.from, to: range.to });
const month = commissionsFrom(reports, pages, { from: range.monthStart, to: range.to });
const file = join(ROOT, 'books', 'expenses.jsonl');
const { rows, problems } = parseExpenses(existsSync(file) ? readFileSync(file, 'utf8') : '');
for (const p of problems) console.error(`books/expenses.jsonl ${p}`);

// Views: every thread each page posted this week (Typefully's published list), read on X now.
// FxTwitter by default (free); RAPIDAPI_KEY, if set, is tried first. Skipped with no Typefully key.
let views = null;
if (env.TYPEFULLY_API_KEY && !args.includes('--no-views')) {
  try {
    const tf = typefully(env);
    const sinceMs = Date.parse(`${range.from}T00:00:00Z`), untilMs = Date.parse(`${range.to}T00:00:00Z`) + 864e5;
    const posts = [];
    for (const p of pages.filter((x) => x.active !== false && Number(x.typefullySocialSetId) > 0)) {
      const drafts = await publishedDrafts(tf, p.typefullySocialSetId, { sinceMs, untilMs });
      for (const d of drafts) { const id = statusIdOf(d.x_published_url); if (id) posts.push({ page: p.name || p.id, id, handle: p.handle }); }
    }
    const reader = xViews(env);
    const read = new Map();
    for (const handle of [...new Set(posts.map((x) => x.handle))]) {
      const ids = posts.filter((x) => x.handle === handle).map((x) => x.id);
      const r = await reader.lookup(ids, { handle, sinceMs });
      for (const [k, v] of r.views) read.set(k, v);
    }
    views = viewsFrom(posts, read);
  } catch (err) { console.error(`views not read: ${err.message}`); }
}

const text = formatWeekly({
  views,
  range, week, month,
  weekExpenses: inRange(rows, range.from, range.to),
  monthExpenses: inRange(rows, range.monthStart, range.to),
  budget: engine.budget || {},
  operatorPct: engine.profitShare?.operatorPct ?? 50,
  buyerName: engine.buyer?.name || '',
  problems,
});
console.log(text.replace(/<[^>]+>/g, ''));

if (args.includes('--send')) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) { console.error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are needed to send.'); process.exit(1); }
  const topic = Number(engine.telegram?.topics?.weekly) || undefined;
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true, ...(topic ? { message_thread_id: topic } : {}) }),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) { console.error(`Telegram refused the report: ${j.description || r.status}`); process.exit(1); }
  console.log('sent to Telegram');
}
