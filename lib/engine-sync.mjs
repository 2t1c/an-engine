// The update bridge between the engine and a buyer's clone, while the operator and the buyer work
// together. Engine releases flow into the clone; where a release collides with a change the buyer
// made (his voice, style rules, experiments, or an edit to any engine file), the buyer's version is
// kept. Paths listed in .engine-keep are never touched by a release at all.
//
// This file holds the PURE parts (path rules, plan of what to keep); scripts/engine-sync.mjs runs git.

/** Paths a release never changes in a clone, before .engine-keep adds the buyer's own. */
export const DEFAULT_KEEP = Object.freeze([
  'config/',
  'voice/',
  'experiments/',
  'books/',
  'runs/',
  '.engine-keep',
  '.engine-version.json',
  '.env',
]);

/**
 * PURE. Read .engine-keep: one path or pattern per line, # comments, blank lines ignored.
 * A line ending in / is a folder; * matches within one path segment, ** across segments.
 * @param {string} text
 */
export function parseKeep(text = '') {
  return String(text)
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*$/, '').trim())
    .filter(Boolean)
    .map((l) => l.replace(/^\.\//, ''));
}

const escapeRe = (s) => s.replace(/[.+^${}()|[\]\\]/g, '\\$&');

/** PURE. One keep pattern as a RegExp over repo-relative paths with / separators. */
export function patternToRegExp(pattern) {
  const p = String(pattern).replace(/^\/+/, '');
  const body = escapeRe(p).replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*');
  return p.endsWith('/') ? new RegExp(`^${body}`) : new RegExp(`^${body}(/.*)?$`);
}

/** PURE. Is this path kept as the buyer's (never changed by a release)? */
export function isKept(path, patterns = DEFAULT_KEEP) {
  const p = String(path).replace(/^\.\//, '');
  if (/\.example\.json$/.test(p)) return false; // the shipped examples are the engine's, even inside config/
  return patterns.some((pat) => patternToRegExp(pat).test(p));
}

/**
 * PURE. What a release does to each path, given three lists of changed paths:
 *   buyerChanged:    changed in the clone since the last engine version it took (merge base -> clone)
 *   engineChanged:   changed in the engine since then (merge base -> engine)
 *   keep:            keep patterns
 * Returns { taken, kept, contested }:
 *   taken      engine changes that land as they are (the buyer never touched those paths)
 *   kept       paths in the keep list the engine changed; the buyer's version stays whole
 *   contested  paths both sides changed; git merges what does not collide and the buyer's side wins
 *              every collision (merge -X ours), or the whole file when one side deleted it
 */
export function planRelease({ buyerChanged = [], engineChanged = [], keep = DEFAULT_KEEP }) {
  const buyer = new Set(buyerChanged);
  const taken = [], kept = [], contested = [];
  for (const p of [...new Set(engineChanged)].sort()) {
    if (isKept(p, keep)) kept.push(p);
    else if (buyer.has(p)) contested.push(p);
    else taken.push(p);
  }
  return { taken, kept, contested };
}

/** PURE. The short report a release PR carries. */
export function releaseSummary({ fromSha, toSha, plan, checkOk }) {
  const short = (s) => String(s || '').slice(0, 7) || 'none';
  const list = (xs) => (xs.length ? xs.map((x) => `- \`${x}\``).join('\n') : '- none');
  return [
    `Engine update ${short(fromSha)} -> ${short(toSha)}.`,
    '',
    `**Check:** ${checkOk ? 'passed' : 'FAILED, so this update waits for the operator'}`,
    '',
    `**Engine changes taken (${plan.taken.length})**`,
    list(plan.taken),
    '',
    `**Both sides changed; your version kept where they collide (${plan.contested.length})**`,
    list(plan.contested),
    '',
    `**Your files, left untouched (${plan.kept.length})**`,
    list(plan.kept),
  ].join('\n');
}
