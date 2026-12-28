import fs from 'fs';
import path from 'path';

const repo = process.argv[2] || 'C:/PTCG-Arena';
const dataDir = path.join(repo, 'data');

const TYPE_MAP = {
  '草': 'grass', Grass: 'grass',
  '火': 'fire', Fire: 'fire',
  '水': 'water', Water: 'water',
  '雷': 'lightning', Lightning: 'lightning',
  '超': 'psychic', Psychic: 'psychic',
  '鬥': 'fighting', Fighting: 'fighting',
  '惡': 'darkness', Darkness: 'darkness',
  '鋼': 'metal', Metal: 'metal',
  '龍': 'dragon', Dragon: 'dragon',
  '無': 'colorless', Colorless: 'colorless',
  '妖': 'fairy', Fairy: 'fairy',
};
const mapType = t => TYPE_MAP[t] || 'colorless';

function mapCard(d, era) {
  const isPkm = d.category === 'Pokemon' || d.category === '寶可夢' || Boolean(d.hp);
  const stMap = { Basic: 0, '基礎': 0, Stage1: 1, '1階進化': 1, Stage2: 2, '2階進化': 2, VSTAR: 1, VMAX: 1 };
  const st = isPkm ? (stMap[d.stage] ?? 0) : 0;
  const sub = isPkm
    ? (st === 0 ? 'basic' : st === 1 ? 'stage1' : 'stage2')
    : (d.trainerType === 'Supporter' || d.trainerType === '支援者' ? 'supporter'
      : d.trainerType === 'Stadium' || d.trainerType === '競技場' ? 'stadium'
      : d.trainerType === 'Tool' || d.trainerType === '寶可夢道具' ? 'tool' : 'item');
  const isEx = /\bex\b|\bVMAX\b|\bVSTAR\b|\bV\b/i.test(d.name || '');
  const id = `tcgdex_${era}_${d.id}`.replace(/[^a-zA-Z0-9_]/g, '_');
  const card = {
    id,
    dex: Array.isArray(d.dexId) ? (d.dexId[0] || 0) : 0,
    n: d.name || d.id,
    cat: isPkm ? 'pokemon' : (d.category === 'Energy' || d.category === '能量' ? 'energy' : 'trainer'),
    st,
    from: d.evolveFrom || '',
    ex: isEx ? 1 : 0,
    type: isPkm ? mapType((d.types || [])[0]) : 'colorless',
    hp: d.hp || 0,
    era,
    weak: isPkm && d.weaknesses?.[0] ? mapType(d.weaknesses[0].type) : '',
    ret: isPkm ? (d.retreat ?? 1) : 0,
    atks: isPkm ? (d.attacks || []).map(a => ({
      n: a.name || '',
      c: (a.cost || []).map(mapType),
      d: parseInt(String(a.damage || '0').replace(/\D/g, ''), 10) || 0,
      desc: a.effect || '',
    })) : [],
    artUrl: d.image ? `${d.image}/high.webp` : '',
    sub,
    rule: isEx ? 'ex' : 'normal',
  };
  if (d.abilities?.[0]) {
    card.ab = { n: d.abilities[0].name || '', desc: d.abilities[0].effect || '' };
  }
  if (!isPkm && d.effect) card.desc = d.effect;
  return card;
}

async function fetchEra(era, existingNames) {
  const listRes = await fetch(`https://api.tcgdex.net/v2/zh-tw/cards?regulationMark=${era}`);
  if (!listRes.ok) throw new Error(`TCGdex list ${era} HTTP ${listRes.status}`);
  const list = await listRes.json();
  const seen = new Set(existingNames);
  const picked = [];
  for (const item of list) {
    const nm = (item.name || '').trim();
    if (!nm || seen.has(nm)) continue;
    seen.add(nm);
    picked.push(item);
  }
  console.log(`[${era}] total=${list.length}, unique_new=${picked.length}`);
  const out = {};
  const CONC = 16;
  for (let i = 0; i < picked.length; i += CONC) {
    const batch = picked.slice(i, i + CONC);
    const details = await Promise.all(batch.map(async it => {
      try {
        const r = await fetch(`https://api.tcgdex.net/v2/zh-tw/cards/${it.id}`);
        if (!r.ok) return null;
        return await r.json();
      } catch { return null; }
    }));
    for (const d of details) {
      if (!d) continue;
      const mapped = mapCard(d, era);
      out[mapped.id] = mapped;
    }
    if ((i + CONC) % 160 < CONC || i + CONC >= picked.length) {
      console.log(`[${era}] fetched ${Math.min(i + CONC, picked.length)}/${picked.length}`);
    }
  }
  return out;
}

const gPath = path.join(dataDir, 'cards_G.json');
const gExist = JSON.parse(fs.readFileSync(gPath, 'utf8'));
const existNames = new Set(Object.values(gExist).map(c => (c.n || '').trim()));

const fCards = await fetchEra('F', existNames);
fs.writeFileSync(path.join(dataDir, 'cards_F.json'), JSON.stringify(fCards, null, 2) + '\n', 'utf8');

const gNew = await fetchEra('G', existNames);
const gMerged = { ...gExist, ...gNew };
fs.writeFileSync(gPath, JSON.stringify(gMerged, null, 2) + '\n', 'utf8');

const shardsPath = path.join(dataDir, 'shards.json');
const shards = JSON.parse(fs.readFileSync(shardsPath, 'utf8'));
const list = new Set(shards.shards || []);
list.add('cards_F.json');
list.add('cards_G.json');
shards.shards = [...list];
shards.version = (Number(shards.version) || 63) + 1;
fs.writeFileSync(shardsPath, JSON.stringify(shards, null, 2) + '\n', 'utf8');

console.log(`DONE: cards_F=${Object.keys(fCards).length}, cards_G=${Object.keys(gMerged).length}, version=v${shards.version}`);