// Builds the public privacy policy web page from the same text the app shows.
// Run: node --experimental-strip-types scripts/make-privacy-page.mjs
// (plain JS, so the app's TypeScript check skips it; Node reads the .ts policy file itself)
// Writes docs/privacy-policy.html. Host it anywhere public (e.g. GitHub Pages
// from the docs/ folder) and put its URL in App Store Connect and Play Console.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  APP_NAME,
  CONTACT_EMAIL,
  LAST_UPDATED,
  SECTIONS,
  SUMMARY,
} from '../src/legal/privacyPolicy.ts';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs');

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// On the web page the email can be a link (in the app it's plain text).
const withLinks = (text) =>
  escape(text)
    .replace(escape(CONTACT_EMAIL), `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`)
    .replace(/\n/g, '<br>');

const block = (b) =>
  typeof b === 'string'
    ? `<p>${withLinks(b)}</p>`
    : `<ul>${b.bullets.map((item) => `<li>${withLinks(item)}</li>`).join('')}</ul>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(APP_NAME)}: Privacy Policy</title>
<meta name="description" content="Privacy policy for ${escape(APP_NAME)}, a math game for kids. No data is collected.">
<style>
  :root { --bg: #FFF6E5; --card: #FFFFFF; --ink: #2D2A4A; --muted: #6E6A8F; --line: #F0E2C6; --green: #22A06B; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 680px; margin: 0 auto; padding: 32px 20px 56px; }
  h1 { font-size: 30px; line-height: 1.2; margin: 0 0 4px; }
  .updated { color: var(--muted); margin: 0 0 24px; font-weight: 600; }
  .card { background: var(--card); border: 2px solid var(--line); border-radius: 20px; padding: 20px 22px; margin-bottom: 18px; }
  .summary { border-bottom-width: 5px; }
  .summary p { display: flex; gap: 12px; align-items: center; margin: 6px 0; font-weight: 700; }
  .summary span { font-size: 24px; }
  h2 { font-size: 19px; margin: 22px 0 6px; }
  h2:first-child { margin-top: 0; }
  p, li { margin: 6px 0; }
  ul { padding-left: 22px; margin: 6px 0; }
  a { color: var(--green); font-weight: 700; }
</style>
</head>
<body>
<main>
  <h1>${escape(APP_NAME)}: Privacy Policy</h1>
  <p class="updated">Last updated: ${escape(LAST_UPDATED)}</p>
  <div class="card summary">
    ${SUMMARY.map((s) => `<p><span aria-hidden="true">${s.emoji}</span>${escape(s.text)}</p>`).join('\n    ')}
  </div>
  <div class="card">
    ${SECTIONS.map((s) => `<h2>${escape(s.heading)}</h2>\n    ${s.blocks.map(block).join('\n    ')}`).join('\n    ')}
  </div>
</main>
</body>
</html>
`;

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'privacy-policy.html'), html);
console.log('wrote', join(outDir, 'privacy-policy.html'));
