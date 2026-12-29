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


// 3. Static 3D Spatial, Ownership & Symmetry Invariants
{
  const a3d = fs.readFileSync(path.join(repo, 'js/arena3d.js'), 'utf8');
  const eng = fs.readFileSync(path.join(repo, 'js/engine.js'), 'utf8');
  const css3d = fs.readFileSync(path.join(repo, 'css/arena3d.css'), 'utf8');

  // 3a. Opponent hand clearance behind & above white bezel (MAT_D/2 + 0.44 = 5.14, bezel top = 0.23)
  const mMatD = a3d.match(/MAT_D\s*=\s*([\d.]+)/);
  const mOpp = a3d.match(/this\._oppHandGroup\.position\.set\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/);
  if (!mMatD || !mOpp) errs.push('Spatial gate: missing MAT_D or _oppHandGroup.position.set');
  else {
    const bezelBackZ = -(Number(mMatD[1]) / 2 + 0.44);
    const ohY = Number(mOpp[2]), ohZ = Number(mOpp[3]);
    if (!(ohZ <= bezelBackZ - 0.35)) errs.push(`Spatial gate: _oppHandGroup z=${ohZ} clips white bezel backZ=${bezelBackZ.toFixed(2)}`);
    if (!(ohY >= 0.65)) errs.push(`Spatial gate: _oppHandGroup y=${ohY} too low (clips bezel top 0.23)`);
  }

  // 3b. Single-ownership flight lock symmetry (player V._flying <-> opponent _oppFlyingCount)
  if (!a3d.includes('_oppFlyingCount') || !a3d.includes('reserveOppFlight(')) {
    errs.push('Ownership gate: missing _oppFlyingCount / reserveOppFlight in js/arena3d.js');
  }
  if (!eng.includes('reserveOppFlight?.(')) {
    errs.push('Ownership gate: engine.js does not reserve opponent hand before V.render()');
  }

  // 3c. Rounded 180deg-aligned card backs & no double-flip on opponent faceDown slot
  if (!a3d.includes('_makeRoundedBackCard(')) {
    errs.push('Geometry gate: missing _makeRoundedBackCard in js/arena3d.js');
  }
  if (a3d.includes("so.topGrp.rotation.y = so.key.startsWith('a-') ? Math.PI : 0")) {
    errs.push('Symmetry gate: opponent faceDown slot double-flips Pokeball orientation');
  }

  // 3d. Bench attachment protrusion clamp (prevents clipping bezel or active slot)
  const mMaxOff = a3d.match(/const maxOff = isBench \? ([\d.]+)/);
  if (!mMaxOff || Number(mMaxOff[1]) > 0.36) {
    errs.push('Spatial gate: _attachPose bench maxOff exceeds safe bezel/active clearance (0.36)');
  }

  // 3e. Hand dock must never clip hovered cards
  if (!css3d.includes('overflow:visible!important')) {
    errs.push('Layout gate: css/arena3d.css missing overflow:visible guard on hand dock');
  }
}

if (errs.length) {
  console.error('[VALIDATE FAIL]\n - ' + errs.join('\n - '));
  process.exit(1);
}
console.log(`[VALIDATE OK] shards=${mf.shards.length} cards=${totalCards} appVer=v${ver}`);
