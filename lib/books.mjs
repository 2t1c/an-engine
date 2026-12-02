// The books: approved expenses, the weekly report, and the profit-share settlement, as the
// partnership agreement defines them. PURE: every function here takes data and returns data;
// scripts/weekly-report.mjs and scripts/settle.mjs do the reading, sending and writing.
//
// The rules, from the agreement:
//   - Net profit = commissions - approved expenses - loss carried forward; split by operatorPct.
//   - Whoever paid an approved expense is reimbursed from commissions before the split.
//   - In a short period, the owner's spend is reimbursed first and the operator's after it.
//   - What commissions cannot cover carries forward to the next period (written off at the end).
//   - Commissions are counted by sale date; they are earned, and paid by Levanta about 60 days later.

export const EXPENSE_CATEGORIES = Object.freeze(['rt', 'buffer', 'xPremium', 'typefully', 'airtable', 'ai', 'hosting', 'pages', 'other']);
export const PAYERS = Object.freeze(['owner', 'operator']);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const cents = (x) => Math.round((Number(x) || 0) * 100) / 100;

/**
 * PURE. Read books/expenses.jsonl: one JSON object per line,
 *   {"date":"2026-12-03","category":"rt","amount":24,"paidBy":"owner","approved":true,"rts":12,"note":"T2 on kim"}
 * Amounts are USD. `rts` (optional, rt rows): how many RTs the amount paid for, at the agreed price list
 * (Schedule B), so the weekly report can show the RT count and the cost per RT. Rows with problems are reported, never guessed at.
 */
export function parseExpenses(text = '') {
  const rows = [], problems = [];
  String(text).split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.trim().startsWith('#')) return;
    let r;
    try { r = JSON.parse(line); } catch { problems.push(`line ${i + 1}: not JSON`); return; }
    const p = [];
    if (!DAY.test(String(r.date ?? ''))) p.push('date YYYY-MM-DD');
    if (!EXPENSE_CATEGORIES.includes(r.category)) p.push(`category one of ${EXPENSE_CATEGORIES.join(', ')}`);
    if (!(typeof r.amount === 'number' && r.amount > 0)) p.push('amount > 0 (USD)');
    if (!PAYERS.includes(r.paidBy)) p.push('paidBy owner or operator');
    if (typeof r.approved !== 'boolean') p.push('approved true or false');
    if (r.rts !== undefined && !(Number.isInteger(r.rts) && r.rts > 0)) p.push('rts a whole number above 0');
    if (p.length) { problems.push(`line ${i + 1}: ${p.join('; ')}`); return; }
    rows.push({ date: r.date, category: r.category, amount: cents(r.amount), paidBy: r.paidBy, approved: r.approved, ...(r.rts ? { rts: r.rts } : {}), note: String(r.note || '') });
  });
  return { rows, problems };
}

/** PURE. Rows dated from..to inclusive (YYYY-MM-DD strings compare in order). */
export const inRange = (rows, from, to) => rows.filter((r) => r.date >= from && r.date <= to);

/** PURE. Sum amounts by a key. */
function sumBy(rows, key) {
  const out = {};
  for (const r of rows) out[r[key]] = cents((out[r[key]] || 0) + r.amount);
  return out;
}

/**
 * PURE. One settlement period.
 * @param {{ commission: number, expenses: object[], carry?: { owner?: number, operator?: number }, operatorPct: number }} p
 *   expenses: approved rows for the period (unapproved rows are ignored here)
 *   carry: what earlier periods could not reimburse, by who paid it
 */
export function settle({ commission, expenses = [], carry = {}, operatorPct = 50 }) {
  const approved = expenses.filter((r) => r.approved);
  const spent = sumBy(approved, 'paidBy');
  const due = {
    owner: cents((carry.owner || 0) + (spent.owner || 0)),
    operator: cents((carry.operator || 0) + (spent.operator || 0)),
  };
  let left = cents(Math.max(0, commission));
  const reimburse = {};
  for (const who of ['owner', 'operator']) { // owner first (agreement 3.3)
    reimburse[who] = cents(Math.min(left, due[who]));
    left = cents(left - reimburse[who]);
  }
  const net = left;
  const operatorShare = cents(net * operatorPct / 100);
  const ownerShare = cents(net - operatorShare);
  const carryOut = { owner: cents(due.owner - reimburse.owner), operator: cents(due.operator - reimburse.operator) };
  return {
    commission: cents(commission),
    expenses: cents((spent.owner || 0) + (spent.operator || 0)),
    carryIn: { owner: cents(carry.owner || 0), operator: cents(carry.operator || 0) },
    reimburse, net, operatorShare, ownerShare, carryOut,
    // What the owner transfers to the operator: the operator's share plus the operator's reimbursed spend.
    ownerPaysOperator: cents(operatorShare + reimburse.operator),
  };
}

/** PURE. Which page a Levanta subid belongs to, by each page's levantaSubidPrefix. */
export function pageOfSubid(sid, pages = []) {
  const s = String(sid || '');
  const hit = [...pages].sort((a, b) => String(b.levantaSubidPrefix).length - String(a.levantaSubidPrefix).length)
    .find((p) => p.levantaSubidPrefix && s.startsWith(p.levantaSubidPrefix));
  return hit ? hit.name || hit.id : 'other links';
}

/**
 * PURE. Commissions from Levanta report rows (v1 /reports), by page and by link, in a date range.
 * Clicks are deduped per (day, link) as a running max, as Levanta repeats link-level clicks per ASIN row.
 */
export function commissionsFrom(reports = [], pages = [], { from, to } = {}) {
  const byPage = {}, byLink = new Map(), seenClicks = new Map();
  let commission = 0, sales = 0, orders = 0, clicks = 0;
  for (const r of reports) {
    const d = String(r.date || '').slice(0, 10);
    if ((from && d < from) || (to && d > to)) continue;
    const c = Number(r.commissionEarned) || 0, s = Number(r.sales) || 0, o = Number(r.conversions) || 0;
    const id = r.link?.id || '', sid = r.link?.sourceId || '';
    const k = `${d}|${id}`, prev = seenClicks.get(k) || 0, rc = Number(r.clicks) || 0;
    const addClicks = rc > prev ? rc - prev : 0;
    if (rc > prev) seenClicks.set(k, rc);
    commission += c; sales += s; orders += o; clicks += addClicks;
    const page = pageOfSubid(sid, pages);
    const pg = byPage[page] || (byPage[page] = { commission: 0, orders: 0, clicks: 0 });
    pg.commission += c; pg.orders += o; pg.clicks += addClicks;
    if (id) {
      const l = byLink.get(id) || { id, sid, page, commission: 0, orders: 0 };
      l.commission += c; l.orders += o; byLink.set(id, l);
    }
  }
  for (const v of Object.values(byPage)) v.commission = cents(v.commission);
  const top = [...byLink.values()].map((l) => ({ ...l, commission: cents(l.commission) }))
    .filter((l) => l.commission > 0).sort((a, b) => b.commission - a.commission).slice(0, 3);
  return { commission: cents(commission), sales: cents(sales), orders, clicks, byPage, top };
}

/** PURE. The Monday-to-Sunday week before `today` (YYYY-MM-DD), or the week starting `weekStart`. */
export function weekRange(today, weekStart) {
  const d = (s) => new Date(`${s}T00:00:00Z`);
  const fmt = (t) => t.toISOString().slice(0, 10);
  let start;
  if (weekStart) start = d(weekStart);
  else {
    const t = d(today);
    const dow = (t.getUTCDay() + 6) % 7; // Monday = 0
    start = new Date(t.getTime() - (dow + 7) * 86400000);
  }
  const end = new Date(start.getTime() + 6 * 86400000);
  return { from: fmt(start), to: fmt(end), monthStart: `${fmt(end).slice(0, 7)}-01` };
}

/**
 * PURE. Views per page for the week: the X view count of each thread posted that week (its first
 * tweet, read when the report runs). A thread whose views could not be read is counted as unread,
 * never as 0.
 * @param {{ page: string, id: string }[]} posts
 * @param {Map<string, { views: number }>} views
 */
export function viewsFrom(posts = [], views = new Map()) {
  const byPage = {};
  let total = 0, threads = 0, unread = 0;
  for (const { page, id } of posts) {
    const pg = byPage[page] || (byPage[page] = { views: 0, threads: 0, unread: 0 });
    pg.threads++; threads++;
    const v = views.get(String(id));
    if (v && Number.isFinite(v.views)) { pg.views += v.views; total += v.views; } else { pg.unread++; unread++; }
  }
  return { total, threads, unread, byPage };
}

const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

const usd = (x) => `$${cents(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * PURE. The weekly report as Telegram HTML.
 * @param {{ range, week, month, weekExpenses, monthExpenses, budget, operatorPct, buyerName, problems }} s
 */
export function formatWeekly(s) {
  const { range, week, month, weekExpenses, monthExpenses, budget = {}, operatorPct = 50, buyerName = '', problems = [], views = null } = s;
  const approved = (rows) => rows.filter((r) => r.approved);
  const wk = settle({ commission: week.commission, expenses: approved(weekExpenses), operatorPct });
  const rtMonth = cents(approved(monthExpenses).filter((r) => r.category === 'rt').reduce((a, r) => a + r.amount, 0));
  const bufMonth = cents(approved(monthExpenses).filter((r) => r.category === 'buffer').reduce((a, r) => a + r.amount, 0));
  const byCat = sumBy(approved(weekExpenses), 'category');
  const pending = weekExpenses.filter((r) => !r.approved);
  const lines = [
    `<b>Weekly report${buyerName ? ` · ${esc(buyerName)}` : ''}</b>`,
    `${range.from} to ${range.to} (by sale date)`,
    '',
    `<b>Commissions: ${usd(week.commission)}</b> · ${week.orders} orders · ${week.clicks} clicks`,
    `Month to date: ${usd(month.commission)}`,
  ];
  if (views) {
    const unread = views.unread ? ` (${views.unread} not readable yet)` : '';
    lines.splice(3, 0, `<b>Views: ${compact(views.total)}</b> on ${views.threads} thread(s) posted this week${unread}`);
  }
  const names = [...new Set([...Object.keys(week.byPage), ...Object.keys(views?.byPage || {})])];
  const pages = names.map((n) => [n, week.byPage[n] || { commission: 0, orders: 0, clicks: 0 }, views?.byPage?.[n]])
    .sort((a, b) => b[1].commission - a[1].commission);
  if (pages.length) {
    lines.push('', '<b>By page</b>');
    for (const [name, v, pv] of pages) {
      const seen = pv ? `${compact(pv.views)} views (${pv.threads} thread${pv.threads === 1 ? '' : 's'}${pv.unread ? `, ${pv.unread} unread` : ''}) · ` : '';
      lines.push(`${esc(name)}: ${seen}${v.clicks} clicks · ${v.orders} orders · ${usd(v.commission)}`);
    }
  }
  if (week.top.length) {
    lines.push('', '<b>Top threads</b>');
    week.top.forEach((l, i) => lines.push(`${i + 1}. ${esc(l.page)} · ${esc(l.sid || l.id)}: ${usd(l.commission)}`));
  }
  lines.push('', `<b>Expenses this week: ${usd(wk.expenses)}</b>`);
  for (const [cat, amt] of Object.entries(byCat).sort((a, b) => b[1] - a[1])) lines.push(`${esc(cat)}: ${usd(amt)}`);
  const rtRows = approved(weekExpenses).filter((r) => r.category === 'rt');
  const rtCounted = rtRows.filter((r) => r.rts);
  if (rtCounted.length) {
    const n = rtCounted.reduce((a, r) => a + r.rts, 0), cost = cents(rtCounted.reduce((a, r) => a + r.amount, 0));
    const uncounted = rtRows.length - rtCounted.length;
    lines.push(`RTs this week: ${n}, ${usd(cost)} (${usd(cost / n)} per RT at the price list)${uncounted ? ` · ${uncounted} RT expense(s) without a count` : ''}`);
  }
  if (budget.rtMonthly) lines.push(`RT budget, month to date: ${usd(rtMonth)} of ${usd(budget.rtMonthly)} (${Math.round((rtMonth / budget.rtMonthly) * 100)}%)`);
  if (budget.bufferMonthlyCap) lines.push(`Buffer, month to date: ${usd(bufMonth)} of ${usd(budget.bufferMonthlyCap)} cap`);
  if (pending.length) lines.push(`Waiting for approval: ${pending.length} expense(s), ${usd(pending.reduce((a, r) => a + r.amount, 0))}`);
  lines.push(
    '',
    `<b>Estimated net this week: ${usd(wk.net)}</b>`,
    `Operator ${operatorPct}%: ${usd(wk.operatorShare)} · Owner ${100 - operatorPct}%: ${usd(wk.ownerShare)}`,
    wk.carryOut.owner || wk.carryOut.operator ? `Not covered this week (carries forward): ${usd(wk.carryOut.owner + wk.carryOut.operator)}` : '',
    '<i>Estimate. Commissions settle when Levanta pays (about 60 days); the split is settled then.</i>',
  );
  if (problems.length) lines.push('', `<b>Books need fixing:</b> ${problems.length} line(s) in books/expenses.jsonl were skipped.`);
  return lines.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** PURE. The settlement statement as plain text, for the record and the operator's invoice. */
export function formatStatement({ from, to, result, operatorPct = 50 }) {
  const r = result;
  return [
    `Settlement ${from} to ${to} (sales in this period, paid by Levanta)`,
    `Commissions received:          ${usd(r.commission)}`,
    `Carried in (owner / operator): ${usd(r.carryIn.owner)} / ${usd(r.carryIn.operator)}`,
    `Approved expenses this period: ${usd(r.expenses)}`,
    `Reimbursed to owner:           ${usd(r.reimburse.owner)}`,
    `Reimbursed to operator:        ${usd(r.reimburse.operator)}`,
    `Net profit:                    ${usd(r.net)}`,
    `Operator share (${operatorPct}%):         ${usd(r.operatorShare)}`,
    `Owner share (${100 - operatorPct}%):            ${usd(r.ownerShare)}`,
    `Carried forward (owner / op):  ${usd(r.carryOut.owner)} / ${usd(r.carryOut.operator)}`,
    `Owner pays operator:           ${usd(r.ownerPaysOperator)}  (share + operator's reimbursed spend)`,
  ].join('\n');
}

/** PURE. A new expense row from command-line options, or the problems with it. Same rules as parseExpenses. */
export function newExpense({ date, category, amount, paidBy, rts, note = '', approved = true } = {}) {
  const row = { date, category, amount: Number(amount), paidBy, approved, ...(rts !== undefined ? { rts: Number(rts) } : {}), note };
  const { rows, problems } = parseExpenses(JSON.stringify(row));
  return problems.length ? { problems: problems.map((p) => p.replace(/^line 1: /, '')) } : { row: rows[0] };
}

/** PURE. The Telegram line for one logged expense (the expense topic gets one message per cost). */
export function expenseLine(r) {
  const who = r.paidBy === 'operator' ? 'operator pays, billed at month end' : 'owner pays';
  return `🧾 ${r.date} · ${r.category}${r.rts ? ` · ${r.rts} RTs` : ''} · <b>${usd(r.amount)}</b> · ${who}${r.note ? ` · ${r.note}` : ''}`;
}

/**
 * PURE. The month-end bill (agreement 3.3A): approved costs the operator paid in a month, which the owner
 * pays the operator and then recovers from commissions before the split. `month` is YYYY-MM.
 */
export function monthBill(rows = [], month) {
  const items = rows.filter((r) => r.approved && r.paidBy === 'operator' && String(r.date).slice(0, 7) === month);
  const byCategory = sumBy(items, 'category');
  const rts = items.reduce((a, r) => a + (r.rts || 0), 0);
  const total = cents(items.reduce((a, r) => a + r.amount, 0));
  const lines = [`<b>Month-end bill ${month}</b> (shared expenses the operator paid)`];
  for (const [k, v] of Object.entries(byCategory)) lines.push(`${k}: ${usd(v)}`);
  if (rts) lines.push(`RTs: ${rts}`);
  lines.push(`<b>Owner pays the operator ${usd(total)}</b>, then recovers it from commissions before the split.`);
  return { month, items, byCategory, rts, total, text: lines.join('\n') };
}
