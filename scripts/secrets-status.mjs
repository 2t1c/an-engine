#!/usr/bin/env node
// node scripts/secrets-status.mjs   which secrets are set (never their values); exit 1 if a required one is missing
import { secretsStatus, ONE_OF } from '../lib/secrets.mjs';

const s = secretsStatus();
const tag = (r) => { const g = ONE_OF.find((x) => x.includes(r.name)); return g ? ` (one of: ${g.join(' / ')})` : r.required ? '' : ' (optional)'; };
for (const r of s.rows) console.log(`${r.set ? 'set    ' : 'MISSING'}  ${r.name.padEnd(24)} ${r.owner.padEnd(9)} ${r.feature}${tag(r)}`);
for (const pair of s.halfPairs) console.log(`HALF    ${pair.join(' + ')}: set both or neither`);
for (const group of s.missingGroups) console.log(`NONE    ${group.join(' / ')}: set one of them`);
console.log(s.ok ? 'secrets: ok' : `secrets: ${s.missing.length} required missing, ${s.halfPairs.length} half pair(s), ${s.missingGroups.length} one-of group(s) with none set`);
process.exit(s.ok ? 0 : 1);
