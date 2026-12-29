import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];

// 1. Validate shards.json & all card shards
const mfPath = path.join(repo, 'data/shards.json');
if (!fs.existsSync(mfPath)) errs.push('Missing data/shards.json');
const mf = fs.existsSync(mfPath) ? JSON.parse(fs.readFileSync(mfPath, 'utf8')) : { shards: [] };
if (!Array.isArray(mf.shards) || !mf.shards.length) errs.push('data/shards.json has empty shards array');

const seenIds = new Set();
let totalCards = 0;
for (const file of mf.shards || []) {
  const sp = path.join(repo, 'data', file);
  if (!fs.existsSync(sp)) { errs.push('Missing shard: data/' + file); continue; }
  const data = JSON.parse(fs.readFileSync(sp, 'utf8'));
  for (const [id, c] of Object.entries(data)) {
    totalCards++;
    if (seenIds.has(id)) errs.push('Duplicate card id across shards: ' + id);
    seenIds.add(id);
    if (c.cat === 'pokemon' && (c.hp !== undefined && (typeof c.hp !== 'number' || c.hp <= 0))) errs.push('Invalid hp on ' + id);
    if (c.artUrl && !/^https?:\/\//i.test(c.artUrl)) {
      const cleanRel = c.artUrl.replace(/^\.\//, '').split('?')[0];
      if (!fs.existsSync(path.join(repo, cleanRel))) errs.push('Missing local art for ' + id + ': ' + cleanRel);
    }
  }
}

// 2. Validate single APP_VER consistency across sw.js, index.html & js/*.js
const sw = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
const mVer = sw.match(/const APP_VER = '(\d+)';/);
if (!mVer) errs.push('Missing APP_VER in sw.js');
const ver = mVer ? mVer[1] : null;
if (ver) {
  for (const rel of ['index.html', 'js/tags.js', 'js/bus.js', 'js/fsm.js', 'js/effects.js', 'js/board-theme.js', 'js/mobile-shell.js', 'js/data.js', 'js/engine.js', 'js/fx.js', 'js/net.js', 'js/arena3d.js', 'js/view.js']) {
    const txt = fs.readFileSync(path.join(repo, rel), 'utf8');
    const bad = [...txt.matchAll(/\?v=(\d+)/g)].map(m => m[1]).filter(v => v !== ver);
    if (bad.length) errs.push(rel + ' has stale ?v= tags: ' + [...new Set(bad)].join(','));
  }
}

if (errs.length) {
  console.error('[VALIDATE FAIL]\n - ' + errs.join('\n - '));
  process.exit(1);
}
console.log(`[VALIDATE OK] shards=${mf.shards.length} cards=${totalCards} appVer=v${ver}`);
