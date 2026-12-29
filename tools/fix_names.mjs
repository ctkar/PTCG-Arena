import fs from 'fs';
import path from 'path';

const repo = process.argv[2] || 'C:/PTCG-Arena';
const dataDir = path.join(repo, 'data');
const files = ['cards_H.json', 'cards_G.json', 'cards_F.json'];

const dexSet = new Set();
const dbs = {};
for (const f of files) {
  const p = path.join(dataDir, f);
  const db = JSON.parse(fs.readFileSync(p, 'utf8'));
  dbs[f] = { p, db };
  for (const c of Object.values(db)) {
    if (c.cat === 'pokemon' && c.dex > 0 && String(c.id).startsWith('tcgdex_')) dexSet.add(c.dex);
  }
}

const dexList = [...dexSet];
console.log(`Need to check ${dexList.length} unique dex IDs via PokeAPI...`);
const nameMap = new Map();
const CONC = 20;
for (let i = 0; i < dexList.length; i += CONC) {
  const batch = dexList.slice(i, i + CONC);
  await Promise.all(batch.map(async id => {
    try {
      const r = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`);
      if (!r.ok) return;
      const d = await r.json();
      const zh = d.names?.find(x => x.language?.name?.toLowerCase() === 'zh-hant')
        || d.names?.find(x => x.language?.name?.toLowerCase() === 'zh-tw');
      if (zh?.name) nameMap.set(id, zh.name);
    } catch {}
  }));
  if ((i + CONC) % 100 < CONC || i + CONC >= dexList.length) {
    console.log(`Fetched ${Math.min(i + CONC, dexList.length)}/${dexList.length}`);
  }
}

let fixedTotal = 0;
for (const f of files) {
  const { p, db } = dbs[f];
  let fixed = 0;
  for (const c of Object.values(db)) {
    if (c.cat !== 'pokemon' || !c.dex || !String(c.id).startsWith('tcgdex_')) continue;
    const official = nameMap.get(c.dex);
    if (!official) continue;
    const sufMatch = String(c.n || '').match(/(ex|VMAX|VSTAR|V|GX|EX)$/i);
    const suffix = sufMatch ? sufMatch[1] : '';
    const nextName = official + suffix;
    if (c.n !== nextName && !String(c.n || '').includes(official) && !/面具|阿羅拉|伽勒爾|洗翠|帕底亞|血月|起源|靈獸|化身|合體|白馬|黑馬|連擊|一擊|匯流|的/.test(c.n || '')) {
      c.n = nextName;
      fixed++;
    }
  }
  if (fixed > 0) fs.writeFileSync(p, JSON.stringify(db, null, 2) + '\n', 'utf8');
  console.log(`${f}: fixed ${fixed} mismatched pokemon names`);
  fixedTotal += fixed;
}
console.log(`DONE: total fixed=${fixedTotal}`);