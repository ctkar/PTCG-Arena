// Auto-tag trainer cards across all card shards from Traditional Chinese effect text
import fs from 'fs';
import path from 'path';

const repo = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');

const parseFilter = txt => {
  const s = String(txt || '');
  if (/寶可夢卡與基本能量卡/.test(s)) return 'pokemon_or_energy';
  if (/基本.*?能量/.test(s)) return 'basic_energy';
  if (/能量/.test(s)) return 'energy';
  if (/支援者/.test(s)) return 'supporter';
  if (/競技場/.test(s)) return 'stadium';
  if (/道具/.test(s)) return 'tool';
  if (/物品/.test(s)) return 'item';
  if (/「未來」.*?寶可夢/.test(s)) return 'future';
  if (/「古代」.*?寶可夢/.test(s)) return 'ancient';
  if (/沒有【撤退】所需的能量.*?寶可夢/.test(s)) return 'retreat0';
  if (/HP為70以下.*?基礎.*?寶可夢/.test(s)) return 'basic_hp70';
  if (/基礎.*?寶可夢.*?擁有規則的寶可夢.*?除外/.test(s)) return 'basic_nonrule';
  if (/基礎.*?寶可夢/.test(s)) return 'basic';
  if (/進化.*?寶可夢/.test(s)) return 'evo';
  if (/寶可夢/.test(s)) return 'pokemon';
  return '';
};

export function inferTrainerTags(c) {
  if (!c || c.cat !== 'trainer') return [];
  const n = String(c.n || '').trim();
  const d = String(c.desc || '').replace(/\s+/g, '');
  if (!d) return [];

  // Skip complex conditional / multi-mode / Lost Zone cards to avoid mis-tagging
  if (/只可在|從2種效果中選擇|放逐區|獎賞卡.*互換/.test(d)) return [];

  const tags = [];
  if (c.sub === 'tool') {
    const hpM = d.match(/最大HP「?\+(\d+)」?/);
    if (hpM) tags.push('hp_bonus:' + hpM[1]);
    const dmgM = d.match(/造成的傷害「?\+(\d+)」?/);
    if (dmgM) tags.push('dmg_bonus:' + dmgM[1]);
    return tags;
  }
  if (c.sub === 'stadium') {
    if (/擲1?次硬幣若為正面.*?從自己的牌庫選擇1張寶可夢/.test(d)) tags.push('coin_search:pokemon');
    return tags;
  }

  // Exact high-confidence trainer patterns
  if (/^神奇糖果$/.test(n)) return ['rare_candy'];
  const disHandM = d.match(/將自己的手牌全部丟棄.*?抽出(\d+)張/);
  if (disHandM) return ['discard_hand', 'draw:' + disHandM[1]];
  if (/^奇樹/.test(n) || /雙方玩家各將手牌全部翻回反面並重洗，放回牌庫下方/.test(d)) return ['tuck_draw:prize'];
  const bothShufM = d.match(/雙方玩家各將手牌全部放回牌庫並重洗.*?(?:各自)?抽出(\d+)張/);
  if (bothShufM) return ['shuffle_draw:' + bothShufM[1]];
  const selfShufM = d.match(/將自己的手牌全部放回牌庫並重洗.*?抽出(\d+)張/);
  if (selfShufM && !/雙方/.test(d)) return ['self_shuf_draw:' + selfShufM[1]];
  const drawToM = d.match(/^從牌庫抽卡直到自己的手牌滿(\d+)張為止。?$/);
  if (drawToM) return ['draw_to:' + drawToM[1]];
  const pureDrawM = d.match(/^從自己的牌庫抽出(\d+)張卡。?$/);
  if (pureDrawM) return ['draw:' + pureDrawM[1]];

  if (/^選擇1隻對手的備戰寶可夢，與戰鬥寶可夢互換。?$/.test(d)) return ['switch:opp'];
  if (/擲1次硬幣若為正面，則選擇(?:1隻)?對手的(?:1隻)?備戰寶可夢，與戰鬥寶可夢互換/.test(d)) return ['coin_switch:opp'];
  if (/^將自己的戰鬥(?:場的.*?)?寶可夢與備戰寶可夢互換/.test(d) && !/擲/.test(d)) return ['switch:self'];

  const healM = d.match(/^(?:選擇)?(?:自己的)?1隻寶可夢.*?恢復「?(\d+)」?(?:點傷害|HP)/);
  if (healM && !/硬幣|丟棄/.test(d)) return ['heal:' + healM[1]];

  // Discard cost prefix (e.g. 大地之容器, 超級能量回收, 高級球, 高科技雷達)
  const disM = d.match(/必須將自己的(\d+)張手牌丟棄才可使用/);
  if (disM) tags.push('discard:' + disM[1]);

  // Top-deck search & shuffle (超級球, 寶可裝置3.0, 能量籤)
  const topM = d.match(/查看自己的牌庫上方(\d+)張卡[。，,]*(?:從其中)?選擇(?:其中|最多)?(?:最多)?(\d+)張([^。，,]+?)卡.*?加入手牌.*?放回牌庫並重洗/);
  if (topM) {
    const flt = parseFilter(topM[3]);
    if (flt) { tags.push(`top_search:${topM[1]}:${flt}:${topM[2]}`); return tags; }
  }

  // Coin-gated deck search (精靈球)
  const coinSrM = d.match(/擲1次硬幣若為正面，則從自己的牌庫選擇(?:最多)?(\d+)張([^。，,]+?)卡.*?加入手牌/);
  if (coinSrM) {
    const flt = parseFilter(coinSrM[2]);
    if (flt) { tags.push(`coin_search:${flt}:hand:${coinSrM[1]}`); return tags; }
  }

  // Direct deck search (巢穴球, 仲夏寶芬, 大地之容器, 能量輸送, 吉尼亞, 飛羽球, 高科技雷達, 高級球)
  if (!/擲.*硬幣|各1張|附於/.test(d)) {
    const srM = d.match(/從自己的牌庫選擇(?:最多)?(\d+)張([^。]+?)卡[，,]*(?:在給對手看過後)?(放置於備戰區|加入手牌)/);
    if (srM) {
      const flt = parseFilter(srM[2]);
      const dest = /備戰區/.test(srM[3]) ? 'bench' : 'hand';
      if (flt) { tags.push(`search:${flt}:${dest}:${srM[1]}`); return tags; }
    }
  }

  // Discard recovery (能量回收, 超級能量回收, 超級釣竿, 黑夜擔架)
  if (!/擲.*硬幣|附於/.test(d)) {
    const rodM = d.match(/從自己的棄牌區選擇寶可夢卡與基本能量卡合計最多(\d+)張.*?放回牌庫/);
    if (rodM) { tags.push(`recover:pokemon_or_energy:deck:${rodM[1]}`); return tags; }
    const recM = d.match(/從自己的棄牌區選擇(?:最多)?(\d+)張([^。，,]+?)卡[，,]*(?:在給對手看過後)?(加入手牌|放回牌庫)/);
    if (recM) {
      const flt = parseFilter(recM[2]);
      const dest = /牌庫/.test(recM[3]) ? 'deck' : 'hand';
      if (flt) { tags.push(`recover:${flt}:${dest}:${recM[1]}`); return tags; }
    }
  }

  return [];
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const mf = JSON.parse(fs.readFileSync(path.join(repo, 'data/shards.json'), 'utf8'));
  let grand = 0;
  const byTag = {};
  for (const sh of mf.shards) {
    const raw = typeof sh === 'string' ? sh : sh.file;
    const rel = /^data[\\/]/i.test(raw) ? raw : path.join('data', raw);
    const fp = path.join(repo, rel);
    const db = JSON.parse(fs.readFileSync(fp, 'utf8'));
    let added = 0;
    for (const c of Object.values(db)) {
      if (c.cat !== 'trainer' || (Array.isArray(c.tags) && c.tags.length > 0)) continue;
      const inferred = inferTrainerTags(c);
      if (inferred.length) {
        c.tags = inferred;
        added++; grand++;
        inferred.forEach(t => { const k = t.split(':')[0]; byTag[k] = (byTag[k] || 0) + 1; });
      }
    }
    fs.writeFileSync(fp, JSON.stringify(db, null, 2) + '\n', 'utf8');
    console.log(`[TAGGER] ${rel}: auto-tagged +${added} trainers`);
  }
  console.log(`[TAGGER SUMMARY] total=+${grand} breakdown=${JSON.stringify(byTag)}`);
}
