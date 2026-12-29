/* ================= UNIFIED DECK SEARCH & EFFECT PRIMITIVES (v75) ================= */

export function makeCardFilter(spec, DB) {
  if (typeof spec === 'function') return spec;
  const s = String(spec || '').trim().toLowerCase();
  if (!s || s === 'any' || s === 'all') return () => true;
  return o => {
    const c = DB[o?.id];
    if (!c) return false;
    if (s === 'pokemon') return c.cat === 'pokemon';
    if (s === 'basic' || s === 'basic_pokemon') return c.cat === 'pokemon' && c.st === 0;
    if (s === 'basic_hp70') return c.cat === 'pokemon' && c.st === 0 && (c.hp || 0) <= 70;
    if (s === 'basic_lightning') return c.cat === 'pokemon' && c.st === 0 && c.type === 'lightning';
    if (s === 'stage1') return c.cat === 'pokemon' && c.st === 1;
    if (s === 'stage2') return c.cat === 'pokemon' && c.st === 2;
    if (s === 'energy') return c.cat === 'energy';
    if (s === 'basic_energy') return c.cat === 'energy' && String(c.id || '').startsWith('e_');
    if (s === 'trainer') return c.cat === 'trainer';
    if (s === 'item' || s === 'tool' || s === 'supporter' || s === 'stadium') return c.cat === 'trainer' && c.sub === s;
    if (s === 'pokemon_or_energy') return c.cat === 'pokemon' || (c.cat === 'energy' && String(c.id || '').startsWith('e_'));
    if (s.startsWith('id:')) return o.id === s.slice(3);
    if (s.startsWith('type:')) return c.type === s.slice(5);
    if (s.startsWith('basic_type:')) return c.cat === 'pokemon' && c.st === 0 && c.type === s.slice(11);
    if (s.startsWith('basic_hp:')) return c.cat === 'pokemon' && c.st === 0 && (c.hp || 0) <= Number(s.slice(9));
    if (s.startsWith('energy:')) return c.cat === 'energy' && c.type === s.slice(7);
    return false;
  };
}

export function pullFromPool(pool, filterFn, max = 1) {
  if (!Array.isArray(pool) || max <= 0) return [];
  const out = [];
  for (let i = 0; i < pool.length && out.length < max; ) {
    if (!filterFn || filterFn(pool[i])) out.push(pool.splice(i, 1)[0]);
    else i++;
  }
  return out;
}

export async function searchZone({ E, V, DB, FX }, opts = {}) {
  const {
    side = 'p',
    from = 'deck',
    topN = 0,
    restTo = 'bottom',
    filter = null,
    max = 1,
    min = 0,
    cancel = 0,
    dest = 'hand',
    targetMon = null,
    shuffle = (from === 'deck'),
    title = '',
    label = '檢索',
    emptyLog = '',
    tag = 'search',
    bonus = false
  } = opts;

  const g = E?.G, sd = g?.[side];
  if (!g || !sd) return { cancelled: false, picked: [] };
  const okFn = makeCardFilter(filter, DB);
  let picked = [], restLen = 0;

  if (from === 'top') {
    const n = Math.min(topN || max || 1, sd.dk.length);
    if (!n) return { cancelled: false, picked: [] };
    const topCards = sd.dk.slice(0, n);
    let idxs = [];
    if (side === 'p') {
      if (topCards.length > max) {
        const res = await V.pick({
          title: title || `${label}：選 ${max} 張加入手牌`,
          items: topCards.map((o, i) => ({ o, sub: `牌庫頂第 ${i + 1} 張`, val: i })),
          need: max, cancel, tag
        });
        if (res === null) return { cancelled: true, picked: [] };
        idxs = res?.length ? res : [0];
      } else {
        idxs = topCards.map((_, i) => i);
      }
    } else {
      topCards.forEach((o, i) => { if (idxs.length < max && okFn(o)) idxs.push(i); });
      if (!idxs.length) idxs = [0];
    }
    const pulled = sd.dk.splice(0, n);
    const pickSet = new Set(idxs);
    const rest = [];
    pulled.forEach((o, i) => (pickSet.has(i) ? picked : rest).push(o));
    restLen = rest.length;
    if (restLen) {
      if (restTo === 'discard') sd.dis.push(...rest);
      else sd.dk.push(...rest);
    }
  } else {
    const pool = from === 'discard' ? sd.dis : sd.dk;
    const freeBen = dest === 'bench' ? E.benFree(side) : [];
    const cap = dest === 'bench' ? Math.min(max, freeBen.length) : max;
    if (cap <= 0 || !pool.length) {
      if (shuffle && from === 'deck') sd.dk = E.shuf(sd.dk);
      if (emptyLog) E.log(emptyLog, side);
      return { cancelled: false, picked: [] };
    }
    if (side === 'p') {
      const uids = await V.deckPick({
        title: title || `${label}：選擇最多 ${cap} 張卡牌`,
        deck: pool, filterFn: okFn, maxPick: cap, minPick: min, cancel, tag
      });
      if (uids === null) return { cancelled: true, picked: [] };
      picked = E.takeDeck(pool, uids, okFn);
    } else {
      picked = pullFromPool(pool, okFn, cap);
    }
  }

  if (picked.length) {
    if (dest === 'hand') {
      sd.hand.push(...picked);
      if (side === 'p') {
        picked.forEach(o => V._flying.add(o.u));
        V.render();
        V.flyNewHand(picked.length, from === 'discard' ? null : V.pileEl('p'), 0);
      }
    } else if (dest === 'bench') {
      const free = E.benFree(side);
      picked.forEach((o, idx) => {
        if (!free[idx]) return;
        const bi = +free[idx].split('-')[2];
        sd.ben[bi] = E.mon(o, g.t);
        FX.slap(V.slotEl(free[idx]));
      });
    } else if (dest === 'deck') {
      sd.dk.push(...picked);
    } else if (dest === 'discard') {
      sd.dis.push(...picked);
    } else if (dest === 'attach' && targetMon) {
      targetMon.en.push(...picked);
    }
  }

  if (shuffle && (from === 'deck' || dest === 'deck')) sd.dk = E.shuf(sd.dk);
  if (bonus && side === 'p') E.bonus();

  if (picked.length) {
    const names = picked.map(x => DB[x.id]?.n || x.id).join('、');
    if (dest === 'bench') E.log(`${label}：放置 ${names}`, side);
    else if (from === 'top') E.log(`${label}：選取「${names}」入手${restLen ? '，其餘放回牌庫底' : ''}`, side);
    else if (dest === 'deck') E.log(`${label}：將 ${names} 洗回牌庫`, side);
    else E.log(`${label}：檢索「${names}」`, side);
  } else if (emptyLog) {
    E.log(emptyLog, side);
  } else if (side === 'p') {
    E.log(`${label}：未選擇卡牌${shuffle ? '，已重洗牌庫' : ''}`, side);
  }
  return { cancelled: false, picked };
}

export async function execTagCard({ E, V, DB, FX, getTag }, { c, o, idx, pt, drawTag = 0, shufDrawTag = 0 }) {
  const g = E.G, p = g.p;
  const spend = () => {
    p.hand.splice(idx, 1);
    p.dis.push(o);
    if (c.sub === 'supporter') g.q.sup = 1;
    E.bonus();
    FX.cast(c, pt);
  };

  if (c.id === 'research' || getTag(c, 'discard_hand')) {
    const n = drawTag || 7;
    p.hand.splice(idx, 1); p.dis.push(o, ...p.hand); p.hand = [];
    if (c.sub === 'supporter') g.q.sup = 1;
    E.bonus(); FX.cast(c, pt);
    E.log(`${c.n}：棄牌抽 ${n} 張（不洗牌）`, 'p');
    E.draw('p', n, 1);
    return true;
  }
  if (c.id === 'iono' || getTag(c, 'tuck_draw') === 'prize') {
    spend();
    ['p', 'a'].forEach(k => {
      const pl = g[k];
      pl.dk.push(...E.shuf(pl.hand)); pl.hand = [];
      E.draw(k, pl.prz.length, k === 'p');
    });
    E.log('奇樹：手牌洗勻放牌庫底再抽', 'p');
    V.render();
    return true;
  }
  if (c.id === 'judge' || shufDrawTag > 0) {
    const n = shufDrawTag || 4;
    spend();
    ['p', 'a'].forEach(k => {
      const pl = g[k];
      pl.dk.push(...pl.hand); pl.hand = [];
      pl.dk = E.shuf(pl.dk);
      E.draw(k, n, k === 'p');
    });
    E.log(`${c.n}：雙方重洗牌庫抽 ${n} 張`, 'p');
    V.render();
    return true;
  }
  const srTag = getTag(c, 'search');
  if (srTag) {
    const [flt = 'pokemon', dest = 'hand', maxS = '1'] = String(srTag).split(':');
    spend();
    await E.searchDeck({
      title: `${c.n}：選擇最多 ${Number(maxS) || 1} 張卡牌`,
      filter: flt, max: Number(maxS) || 1, min: 0, dest, tag: 'sr', label: c.n
    });
    return true;
  }
  const recTag = getTag(c, 'recover');
  if (recTag) {
    const [flt = 'pokemon_or_energy', dest = 'deck', maxS = '3'] = String(recTag).split(':');
    spend();
    await E.searchDeck({
      from: 'discard', shuffle: dest === 'deck',
      title: `${c.n}：從棄牌堆選擇最多 ${Number(maxS) || 1} 張`,
      filter: flt, max: Number(maxS) || 1, min: 0, dest, tag: 'rec', label: c.n
    });
    return true;
  }
  if (drawTag > 0) {
    spend();
    E.log(`${c.n}：抽 ${drawTag} 張`, 'p');
    E.draw('p', drawTag, 1);
    return true;
  }
  return false;
}
