// Where a clone keeps its own run data. Every path can be moved with an environment variable; the
// defaults live inside the clone so a cloud session that commits them keeps them.
//   runs/            work folders and the CTA log (kept by the engine update bridge, see lib/engine-sync.mjs)
//   config/about-me/ the about-me tweet per page (about-me.json) and its images (images/)
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** The CTA test log: one row per shipped thread (date, account, products, arm, close words). */
export const ctaLogFile = () => process.env.CTA_LOG || path.join(ROOT, 'runs', 'cta-log.json');
/** The about-me tweet per page: { accounts: { <key>: { x: "<text>", images: ["a.png"] } } }. */
export const aboutMeFile = () => process.env.ABOUT_ME_FILE || path.join(ROOT, 'config', 'about-me', 'about-me.json');
