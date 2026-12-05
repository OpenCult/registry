#!/usr/bin/env node
// Import every Dokploy blueprint whose project has an OSI-approved license, as unreviewed listings.
//   node scripts/import-dokploy-all.mjs [--templates <dokploy/templates checkout>]
// Needs: node 18+, git, gh (signed in; licenses come from the GitHub API), opencult (or OPENCULT=path).
//
// What it does, in order:
//   1. Reads every blueprints/<id>/meta.json from Dokploy/templates (MIT, Copyright (c) 2024 Dokploy and Carlos Ortiz).
//   2. Looks up each project's GitHub repo: license, archived. Dokploy records neither.
//   3. Skips: no OSI license per GitHub (NOASSERTION, none), not on GitHub, archived, excluded in
//      dokploy-overrides.json, and repos already covered by a hand-written listing. Keeps one blueprint per repo.
//   4. Deletes listings it imported before (first line "# Imported from Dokploy"), imports again, applies overrides.
//   5. Writes scripts/dokploy-skipped.md so skipped projects can be reviewed by hand.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const listings = join(root, 'listings');
const opencult = process.env.OPENCULT ?? 'opencult';
const overrides = JSON.parse(readFileSync(join(root, 'scripts/dokploy-overrides.json'), 'utf8'));
// SPDX ids GitHub reports that the OSI has approved.
const OSI = new Set(['MIT', 'MIT-0', 'Apache-2.0', 'AGPL-3.0', 'GPL-2.0', 'GPL-3.0', 'LGPL-2.1', 'LGPL-3.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'MPL-2.0', 'ISC', 'Unlicense', 'EPL-2.0', 'EUPL-1.2', 'Zlib', 'OSL-3.0', 'Artistic-2.0', 'BSL-1.0', 'UPL-1.0', 'MS-PL', 'ECL-2.0', 'PostgreSQL', 'NCSA', 'CDDL-1.0', 'MulanPSL-2.0', 'AFL-3.0']);

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20, ...opts });

let templates = process.argv.includes('--templates') ? process.argv[process.argv.indexOf('--templates') + 1] : null;
if (!templates) {
  templates = join(mkdtempSync(join(tmpdir(), 'dokploy-')), 'templates');
  run('git', ['clone', '-q', '--depth', '1', 'https://github.com/Dokploy/templates.git', templates]);
}
const commit = run('git', ['-C', templates, 'rev-parse', 'HEAD']).trim();
const blueprints = readdirSync(join(templates, 'blueprints')).filter((d) => existsSync(join(templates, 'blueprints', d, 'meta.json')));
const metas = blueprints.map((dir) => {
  const m = JSON.parse(readFileSync(join(templates, 'blueprints', dir, 'meta.json'), 'utf8'));
  const repo = (m.links?.github ?? '').match(/github\.com\/([^/\s#?]+)\/([^/\s#?]+)/i);
  return { dir, name: m.name, repo: repo ? [repo[1], repo[2].replace(/\.git$/, '')] : null };
});

// GitHub GraphQL, 40 repos per request. gh exits non-zero when some repos don't resolve; the data for the rest is still on stdout.
const withRepo = metas.filter((m) => m.repo);
for (let i = 0; i < withRepo.length; i += 40) {
  const batch = withRepo.slice(i, i + 40);
  const query = 'query{' + batch.map((m, j) => `r${j}: repository(owner: ${JSON.stringify(m.repo[0])}, name: ${JSON.stringify(m.repo[1])}) { nameWithOwner isArchived licenseInfo { spdxId } }`).join('\n') + '}';
  let out;
  try { out = run('gh', ['api', 'graphql', '-f', `query=${query}`]); } catch (e) { out = e.stdout; }
  const data = JSON.parse(out).data ?? {};
  batch.forEach((m, j) => { m.gh = data[`r${j}`] ?? null; });
}

const own = readdirSync(listings).filter((d) => !readFileSync(join(listings, d, 'opencult.toml'), 'utf8').startsWith('# Imported from Dokploy'));
const ownRepos = new Set(own.map((d) => readFileSync(join(listings, d, 'opencult.toml'), 'utf8').match(/source = "https:\/\/github\.com\/([^"]+?)\/?"/)?.[1]?.toLowerCase()).filter(Boolean));
const skipped = { 'Not on GitHub (license not checked automatically)': [], 'GitHub repo not found': [], 'Archived on GitHub': [], 'GitHub found no license': [], 'License GitHub could not identify (NOASSERTION)': [], 'License not OSI-approved': [], 'Excluded by hand': [], 'Variant of another blueprint': [], 'Import failed': [] };
const chosen = new Map();
for (const m of metas) {
  if (own.includes(m.dir)) continue;
  if (overrides.exclude[m.dir]) { skipped['Excluded by hand'].push(`${m.dir}: ${overrides.exclude[m.dir]}`); continue; }
  if (!m.repo) { skipped['Not on GitHub (license not checked automatically)'].push(m.dir); continue; }
  if (!m.gh) { skipped['GitHub repo not found'].push(`${m.dir} (${m.repo.join('/')})`); continue; }
  if (m.gh.isArchived) { skipped['Archived on GitHub'].push(`${m.dir} (${m.gh.nameWithOwner})`); continue; }
  const spdx = m.gh.licenseInfo?.spdxId;
  if (!spdx) { skipped['GitHub found no license'].push(`${m.dir} (${m.gh.nameWithOwner})`); continue; }
  if (spdx === 'NOASSERTION') { skipped['License GitHub could not identify (NOASSERTION)'].push(`${m.dir} (${m.gh.nameWithOwner})`); continue; }
  if (!OSI.has(spdx)) { skipped['License not OSI-approved'].push(`${m.dir} (${spdx})`); continue; }
  const key = m.gh.nameWithOwner.toLowerCase();
  if (ownRepos.has(key)) continue;
  // One listing per repo: the blueprint named after the repo, else the shortest id.
  const prev = chosen.get(key);
  const better = (x, y) => (x.dir === key.split('/')[1]) - (y.dir === key.split('/')[1]) || y.dir.length - x.dir.length;
  if (!prev) chosen.set(key, { ...m, spdx });
  else if (better(m, prev) > 0) { skipped['Variant of another blueprint'].push(`${prev.dir} (variant of ${m.dir})`); chosen.set(key, { ...m, spdx }); }
  else skipped['Variant of another blueprint'].push(`${m.dir} (variant of ${prev.dir})`);
}

for (const d of readdirSync(listings)) if (!own.includes(d)) rmSync(join(listings, d), { recursive: true });
const tomlString = (s) => JSON.stringify(s);
let imported = 0;
for (const m of chosen.values()) {
  const o = overrides.listing[m.dir] ?? {};
  const out = join(listings, m.dir.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  try {
    run(opencult, ['import', 'dokploy', join(templates, 'blueprints', m.dir), '--out', out, '--license', o.license ?? m.spdx, '--force']);
  } catch (e) {
    skipped['Import failed'].push(`${m.dir}: ${(e.stderr ?? '').split('\n').find((l) => /^error/.test(l.trim())) ?? 'unknown error'}`);
    rmSync(out, { recursive: true, force: true });
    continue;
  }
  const file = join(out, 'opencult.toml');
  let t = readFileSync(file, 'utf8').replace('# Imported from Dokploy (blueprints/', `# Imported from Dokploy (Dokploy/templates@${commit.slice(0, 7)}, blueprints/`);
  const set = (key, value) => { t = t.replace(new RegExp(`^${key} = .*$`, 'm'), `${key} = ${value}`); };
  if (o.name) set('name', tomlString(o.name));
  if (o.source) set('source', tomlString(o.source));
  if (o.categories) set('categories', `[${o.categories.map(tomlString).join(', ')}]`);
  if (o.license) set('notes', tomlString(`Imported from Dokploy, whose image is a third-party wrapper. License ${o.license} is the upstream project's (checked: ${o.checked}). Cost and data practices not yet reviewed against the charter.`));
  writeFileSync(file, t);
  imported++;
}

const total = Object.values(skipped).reduce((n, v) => n + v.length, 0);
let md = `# Dokploy blueprints not imported\n\nGenerated by \`scripts/import-dokploy-all.mjs\` from Dokploy/templates@${commit.slice(0, 7)}: ${imported} imported, ${total} skipped. Each can still be added by hand after checking its license (\`scripts/import-dokploy.sh <id>\`).\n`;
for (const [k, v] of Object.entries(skipped)) if (v.length) md += `\n## ${k} (${v.length})\n\n${v.sort().map((x) => `- ${x}`).join('\n')}\n`;
writeFileSync(join(root, 'scripts/dokploy-skipped.md'), md);
console.log(`Dokploy/templates@${commit.slice(0, 7)}: imported ${imported}, skipped ${total} (see scripts/dokploy-skipped.md)`);
