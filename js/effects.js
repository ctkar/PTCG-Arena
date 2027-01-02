/* ================= UNIFIED DECK SEARCH & EFFECT PRIMITIVES (v78) ================= */

export function makeCardFilter(spec, DB) {
  if (typeof spec === 'function') return spec;
  const s = String(spec || '').trim().toLowerCase();
  if (!s || s === 'any' || s === 'all') return () => true;
  return o => {
    const c = DB[o?.id];
    if (!c) return false;
    if (s === 'pokemon') return c.cat === 'pokemon';
    if (s === 'basic' || s === 'basic_pokemon') return c.cat === 'pokemon' && c.st === 0;
    if (s === 'basic_nonrule') return c.cat === 'pokemon' && c.st === 0 && !c.ex && (!c.rule || c.rule === 'normal');
    if (s === 'basic_hp70') return c.cat === 'pokemon' && c.st === 0 && (c.hp || 0) <= 70;
    if (s === 'basic_lightning') return c.cat === 'pokemon' && c.st === 0 && c.type === 'lightning';
    if (s === 'evo') return c.cat === 'pokemon' && (c.st === 1 || c.st === 2);
    if (s === 'stage1') return c.cat === 'pokemon' && c.st === 1;
    if (s === 'stage2') return c.cat === 'pokemon' && c.st === 2;
    if (s === 'retreat0') return c.cat === 'pokemon' && Number(c.ret) === 0;
    if (s === 'future') return c.cat === 'pokemon' && (c.traits?.includes?.('future') || /未來/.test(c.desc || '') || /未來/.test(c.n || ''));
    if (s === 'ancient') return c.cat === 'pokemon' && (c.traits?.includes?.('ancient') || /古代/.test(c.desc || '') || /古代/.test(c.n || ''));
    if (s === 'energy') return c.cat === 'energy';
    if (s === 'basic_energy') return c.cat === 'energy' && (String(c.id || '').startsWith('e_') || c.sub === 'basicE' || /基本/.test(c.n || ''));
    if (s === 'trainer') return c.cat === 'trainer';
    if (s === 'item' || s === 'tool' || s === 'supporter' || s === 'stadium') return c.cat === 'trainer' && c.sub === s;
    if (s === 'grass_or_basic_grass_e') return (c.cat === 'pokemon' && c.type === 'grass') || (c.cat === 'energy' && c.type === 'grass' && (String(c.id || '').startsWith('e_') || c.sub === 'basicE' || /基本/.test(c.n || '')));
    if (s === 'pokemon_or_energy') return c.cat === 'pokemon' || (c.cat === 'energy' && (String(c.id || '').startsWith('e_') || c.sub === 'basicE' || /基本/.test(c.n || '')));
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
    excludeUids = null,
    max = 1,
    min = 0,
    cancel = 0,
    dest = 'hand',
    targetMon = null,
    shuffle = (from === 'deck' || from === 'top_shuf'),
    title = '',
    label = '檢索',
    emptyLog = '',
    tag = 'search',
    bonus = false
  } = opts;

  const g = E?.G, sd = g?.[side];
  if (!g || !sd) return { cancelled: false, picked: [] };
  const baseFn = makeCardFilter(filter, DB);
  const okFn = excludeUids?.size ? (o => baseFn(o) && !excludeUids.has(o?.u)) : baseFn;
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
      if (restTo === 'discard') {
        const _a3 = globalThis.__A3D__?.active && globalThis.__A3D__?.ready ? globalThis.__A3D__ : null;
        if (_a3?.fxPileTransfer) rest.forEach((o, i) => _a3.fxPileTransfer({ from: 'deck', to: 'discard', side, card: DB[o.id], isEnergy: DB[o.id]?.cat === 'energy', delayMs: i * 65, dur: 380 }));
        sd.dis.push(...rest);
      }
      else sd.dk.push(...rest);
    }
  } else if (from === 'top_shuf') {
    const n = Math.min(topN || 7, sd.dk.length);
    if (!n) {
      if (emptyLog) E.log(emptyLog, side);
      return { cancelled: false, picked: [] };
    }
    /* v116-bench-pokemon-guard */
    const _effOk = dest === 'bench' ? o => Boolean(o && DB[o.id]?.cat === 'pokemon' && DB[o.id]?.st === 0 && okFn(o)) : okFn;
    const topCards = sd.dk.slice(0, n);
    if (side === 'p') {
      const uids = await V.deckPick({
        title: title || `${label}：檢視牌庫頂 ${n} 張，選擇最多 ${max} 張`,
        deck: topCards, filterFn: _effOk, maxPick: max, minPick: min, cancel, tag
      });
      if (uids === null) return { cancelled: true, picked: [] };
      picked = E.takeDeck(sd.dk, uids, _effOk);
    } else {
      const uids = topCards.filter(_effOk).slice(0, max).map(x => x.u);
      picked = E.takeDeck(sd.dk, uids, _effOk);
    }
  } else {
    const _effOk = dest === 'bench' ? o => Boolean(o && DB[o.id]?.cat === 'pokemon' && DB[o.id]?.st === 0 && okFn(o)) : okFn;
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
        deck: pool, filterFn: _effOk, maxPick: cap, minPick: min, cancel, tag
      });
      if (uids === null) return { cancelled: true, picked: [] };
      picked = E.takeDeck(pool, uids, _effOk);
    } else {
      picked = pullFromPool(pool, _effOk, cap);
    }
  }

  if (picked.length) {
    const _a3d = window.__A3D__?.active && window.__A3D__?.ready ? window.__A3D__ : null;
    const _srcZ = from === 'discard' ? 'discard' : 'deck';
    if (dest === 'hand') {
      sd.hand.push(...picked);
      if (side === 'p') {
        if (from === 'discard' && _a3d?.fxPileTransfer) {
          picked.forEach((o, i) => _a3d.fxPileTransfer({ from: 'discard', to: 'hand', side: 'p', card: DB[o.id], delayMs: i * 85, dur: 340 }));
        }
        picked.forEach(o => V._flying.add(o.u));
        V.render();
        V.flyNewHand(picked.length, from === 'discard' ? null : V.pileEl('p'), 0);
      } else if (_a3d) {
        if (from === 'discard' && _a3d.fxPileTransfer) {
          picked.forEach((o, i) => _a3d.fxPileTransfer({ from: 'discard', to: 'hand', side: 'a', card: DB[o.id], delayMs: i * 85, dur: 360 }));
        } else {
          _a3d.reserveOppFlight?.(picked.length);
          _a3d.fxDraw?.(picked.length, 'a');
        }
      }
    } else if (dest === 'bench') {
      const free = E.benFree(side);
      let fi = 0;
      picked.forEach(o => {
        const pc = o && DB[o.id];
        if (!pc || pc.cat !== 'pokemon' || pc.st !== 0 || !free[fi]) return;
        const _idx = fi++;
        const bi = +free[_idx].split('-')[2];
        const _tk = `${side}-ben-${bi}`;
        if (_a3d?.fxPileTransfer) {
          _a3d.fxPileTransfer({ from: _srcZ, to: _tk, side, card: pc, delayMs: _idx * 130, dur: 460 });
          sd.ben[bi] = E.mon(o, g.t);
        } else {
          sd.ben[bi] = E.mon(o, g.t);
          FX.slap(V.slotEl(_tk));
        }
      });
    } else if (dest === 'deck') {
      if (_a3d?.fxPileTransfer) {
        picked.forEach((o, i) => _a3d.fxPileTransfer({ from: from === 'discard' ? 'discard' : 'hand', to: 'deck', side, card: DB[o.id], delayMs: i * 95, dur: 420 }));
      }
      sd.dk.push(...picked);
    } else if (dest === 'discard') {
      if (_a3d?.fxPileTransfer) {
        picked.forEach((o, i) => _a3d.fxPileTransfer({ from: _srcZ === 'deck' ? 'deck' : 'hand', to: 'discard', side, card: DB[o.id], delayMs: i * 85, dur: 380 }));
      }
      sd.dis.push(...picked);
    } else if (dest === 'attach' && targetMon) {
      if (_a3d?.fxPileTransfer) {
        const _tk = E.mons(side).find(x => x.m === targetMon)?.k;
        if (_tk) picked.forEach((o, i) => _a3d.fxPileTransfer({ from: _srcZ, to: _tk, side, card: DB[o.id], isEnergy: true, delayMs: i * 100, dur: 440 }));
      }
      targetMon.en.push(...picked);
    }
  }

  if (shuffle && (from === 'deck' || from === 'top_shuf' || dest === 'deck')) sd.dk = E.shuf(sd.dk);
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

export async function execTagCard({ E, V, DB, FX, getTag, fairCoin = () => Math.random() < 0.5 }, { c, o, idx, pt, drawTag = 0, shufDrawTag = 0 }) {
  const g = E.G, p = g.p;
  const disCost = Number(getTag(c, 'discard') || 0);
  let costDiscarded = null;

  const spend = async () => {
    if (disCost > 0) {
      const others = p.hand.filter((_, i) => i !== idx);
      if (others.length < disCost) return false;
      const picked = await V.pick({
        title: `${c.n}：請選擇 ${disCost} 張手牌棄置`,
        items: others.map(h => ({ o: h, sub: '', val: h.u })),
        need: disCost, cancel: 1, tag: 'dis'
      });
      if (!picked || picked.length < disCost) return false;
      costDiscarded = new Set(picked);
      const removed = p.hand.filter(h => h.u === o.u || costDiscarded.has(h.u));
      p.hand = p.hand.filter(h => h.u !== o.u && !costDiscarded.has(h.u));
      p.dis.push(...removed);
      E.fxDiscardHand?.('p', costDiscarded.size, 'discard');
    } else {
      p.hand.splice(idx, 1);
      p.dis.push(o);
    }
    if (c.sub === 'supporter') g.q.sup = 1;
    E.bonus();
    FX.cast(c, pt);
    return true;
  };

  if (c.id === 'research' || getTag(c, 'discard_hand')) {
    const n = drawTag || 7;
    p.hand.splice(idx, 1);
    const _dd = E.fxDiscardHand?.('p', p.hand.length, 'discard') || 1;
    p.dis.push(o, ...p.hand); p.hand = [];
    if (c.sub === 'supporter') g.q.sup = 1;
    E.bonus(); FX.cast(c, pt);
    E.log(`${c.n}：棄牌抽 ${n} 張（不洗牌）`, 'p');
    E.draw('p', n, _dd);
    return true;
  }
  if (c.id === 'iono' || getTag(c, 'tuck_draw') === 'prize') {
    await spend();
    ['p', 'a'].forEach(k => {
      const pl = g[k];
      const _dd = E.fxDiscardHand?.(k, pl.hand.length, 'deck') || 1;
      pl.dk.push(...E.shuf(pl.hand)); pl.hand = [];
      E.draw(k, pl.prz.length, _dd);
    });
    E.log(`${c.n}：手牌洗勻放牌庫底再抽`, 'p');
    V.render();
    return true;
  }
  const sdN = shufDrawTag || Number(getTag(c, 'shuffle_draw') || 0);
  if (c.id === 'judge' || sdN > 0) {
    const n = sdN || 4;
    await spend();
    ['p', 'a'].forEach(k => {
      const pl = g[k];
      const _dd = E.fxDiscardHand?.(k, pl.hand.length, 'deck') || 1;
      pl.dk.push(...pl.hand); pl.hand = [];
      pl.dk = E.shuf(pl.dk);
      E.draw(k, n, _dd);
    });
    E.log(`${c.n}：雙方重洗牌庫抽 ${n} 張`, 'p');
    V.render();
    return true;
  }
  const selfSd = Number(getTag(c, 'self_shuf_draw') || 0);
  if (selfSd > 0) {
    await spend();
    const _dd = E.fxDiscardHand?.('p', p.hand.length, 'deck') || 1;
    p.dk.push(...p.hand); p.hand = [];
    p.dk = E.shuf(p.dk);
    E.draw('p', selfSd, _dd);
    E.log(`${c.n}：手牌重洗牌庫抽 ${selfSd} 張`, 'p');
    V.render();
    return true;
  }
  const drawTo = Number(getTag(c, 'draw_to') || 0);
  if (drawTo > 0) {
    await spend();
    const need = Math.max(0, drawTo - p.hand.length);
    if (need > 0) E.draw('p', need, 1);
    E.log(`${c.n}：補牌至 ${drawTo} 張（抽 ${need} 張）`, 'p');
    V.render();
    return true;
  }
  const topSr = getTag(c, 'top_search');
  if (topSr) {
    if (!(await spend())) return true;
    const [topS = '7', flt = 'pokemon', maxS = '1'] = String(topSr).split(':');
    await E.searchDeck({
      from: 'top_shuf', topN: Number(topS) || 7, shuffle: true,
      title: `${c.n}：檢視牌庫頂 ${Number(topS) || 7} 張，選擇最多 ${Number(maxS) || 1} 張`,
      filter: flt, max: Number(maxS) || 1, min: 0, dest: 'hand', tag: 'sr', label: c.n
    });
    return true;
  }
  const coinSr = getTag(c, 'coin_search');
  if (coinSr) {
    if (!(await spend())) return true;
    const heads = fairCoin();
    if (await V.coin(`發動「${c.n}」`, heads)) {
      const [flt = 'pokemon', dest = 'hand', maxS = '1'] = String(coinSr).split(':');
      await E.searchDeck({
        title: `${c.n}正面：選擇最多 ${Number(maxS) || 1} 張卡牌`,
        filter: flt, max: Number(maxS) || 1, min: 0, dest, tag: 'sr', label: `${c.n}正面`
      });
    } else {
      E.log(`${c.n}：反面`, 'p');
    }
    return true;
  }
  if (getTag(c, 'coin_switch') === 'opp') {
    const occ = E.benOcc('a');
    if (!occ.length) return true;
    if (!(await spend())) return true;
    const heads = fairCoin();
    if (await V.coin(`發動「${c.n}」`, heads)) {
      const tk = occ.length === 1 ? `a-ben-${occ[0].i}` : await V.boardPick({ title: `${c.n}正面：點擊對手 1 隻備戰寶可夢換上戰鬥場`, keys: occ.map(x => `a-ben-${x.i}`) });
      if (tk) {
        const bi = +tk.split('-')[2], t = g.a, nw = t.ben[bi];
        if (nw && t.act) {
          t.act.cond = null; t.ben[bi] = t.act; t.act = nw;
          E.log(`${c.n}正面：將對手「${DB[nw.id]?.n || ''}」拉上戰鬥場`, 'p');
          V.render();
        }
      }
    } else {
      E.log(`${c.n}：反面`, 'p');
    }
    return true;
  }
  const accTag = getTag(c, 'accel_dis_basic_e_draw');
  if (accTag) {
    const [trait = 'ancient', maxMS = '2', drawNS = '3'] = String(accTag).split(':');
    const isBasicE = o => DB[o?.id]?.cat === 'energy' && (DB[o.id]?.sub === 'basicE' || String(o.id).startsWith('e_') || /基本/.test(DB[o.id]?.n || ''));
    const eligMons = E.mons('p').filter(x => trait === 'any' || DB[x.m.id]?.traits?.includes?.(trait) || (trait === 'ancient' && /古代/.test(DB[x.m.id]?.desc || '')));
    const maxMons = Math.min(Number(maxMS) || 2, eligMons.length, p.dis.filter(isBasicE).length);
    if (maxMons <= 0) return true;
    if (!(await spend())) return true;
    const pickedKeys = [];
    let attached = 0;
    for (let step = 0; step < maxMons; step++) {
      const disE = p.dis.map((eo, di) => ({ o: eo, val: di, sub: '棄牌堆' })).filter(x => isBasicE(x.o));
      const remKeys = eligMons.map(x => x.k).filter(k => !pickedKeys.includes(k));
      if (!disE.length || !remKeys.length) break;
      const tk = (remKeys.length === 1 && step === 0)
        ? remKeys[0]
        : await V.boardPick({
            title: `${c.n}：點選第 ${step + 1}/${maxMons} 隻「${trait === 'ancient' ? '古代' : ''}」寶可夢填附 1 張棄牌基本能量${step > 0 ? '（可按取消跳過第 2 隻）' : ''}`,
            keys: remKeys, cancel: step > 0 ? 1 : 0
          });
      if (!tk) break;
      pickedKeys.push(tk);
      const distinctIds = new Set(disE.map(x => x.o.id));
      let chosenDi = disE[0].val;
      if (distinctIds.size > 1) {
        const ep = await V.pickMulti({
          title: `${c.n}：選擇 1 張基本能量附於「${DB[E.byKey(tk)?.id]?.n || ''}」`,
          items: disE, min: 1, max: 1, cancel: 0
        });
        if (Array.isArray(ep) && ep.length) chosenDi = ep[0];
      }
      const tm = E.byKey(tk);
      if (tm && p.dis[chosenDi]) {
        const eo = p.dis.splice(chosenDi, 1)[0];
        tm.en.push(eo);
        attached++;
        window.__A3D__?.fxPileTransfer?.({ from: 'discard', to: tk, side: 'p', card: DB[eo.id], isEnergy: true, dur: 440 });
        V.render();
      }
    }
    const drawN = Number(drawNS) || 0;
    if (attached > 0 && drawN > 0) E.draw('p', drawN, 360);
    E.log(`${c.n}：從棄牌堆為 ${attached} 隻寶可夢各填附 1 張基本能量${attached > 0 && drawN > 0 ? `並抽 ${drawN} 張卡` : ''}`, 'p');
    V.render();
    return true;
  }
  const srTag = getTag(c, 'search');
  if (srTag) {
    if (!(await spend())) return true;
    const [flt = 'pokemon', dest = 'hand', maxS = '1'] = String(srTag).split(':');
    const maxN = dest === 'bench' ? Math.min(Number(maxS) || 1, E.benFree('p').length) : (Number(maxS) || 1);
    await E.searchDeck({
      title: `${c.n}：選擇最多 ${maxN} 張卡牌`,
      filter: flt, max: maxN, min: 0, dest, tag: 'sr', label: c.n
    });
    return true;
  }
  const recTag = getTag(c, 'recover');
  if (recTag) {
    if (!(await spend())) return true;
    const [flt = 'pokemon_or_energy', dest = 'deck', maxS = '3'] = String(recTag).split(':');
    await E.searchDeck({
      from: 'discard', shuffle: dest === 'deck', excludeUids: costDiscarded,
      title: `${c.n}：從棄牌堆選擇最多 ${Number(maxS) || 1} 張`,
      filter: flt, max: Number(maxS) || 1, min: 0, dest, tag: 'rec', label: c.n
    });
    return true;
  }
  if (getTag(c, 'glass_trumpet')) {
    const isBE = o => E._isBasicE(o);
    const clrBen = E.benOcc('p').filter(x => DB[x.m.id]?.type === 'colorless');
    if (!E._hasTera('p') || !p.dis.some(isBE) || !clrBen.length) return true;
    if (!(await spend())) return true;
    const chosenKeys = [];
    for (let step = 0; step < Math.min(2, clrBen.length); step++) {
      const remKeys = clrBen.map(x => 'p-ben-' + x.i).filter(k => !chosenKeys.includes(k));
      if (!remKeys.length || !p.dis.some(isBE)) break;
      const bk = (remKeys.length === 1 && step === 0)
        ? remKeys[0]
        : await V.boardPick({ title: c.n + '：點選第 ' + (step + 1) + ' 隻備戰【無】寶可夢貼附能量', keys: remKeys, cancel: 1 });
      if (!bk) break;
      chosenKeys.push(bk);
      const disPool = p.dis.map((eo, i) => ({ o: eo, val: i, sub: '棄牌堆' })).filter(x => isBE(x.o));
      if (!disPool.length) break;
      let ei = disPool[0].val;
      if (new Set(disPool.map(x => x.o.id)).size > 1) {
        const pk = await V.pick({ title: c.n + '：為「' + (DB[E.byKey(bk)?.id]?.n || '') + '」選 1 張基本能量', items: disPool, need: 1, cancel: 0, tag: 'en' });
        if (pk && pk.length) ei = pk[0];
      }
      const eo = p.dis.splice(ei, 1)[0];
      const tm = E.byKey(bk);
      if (eo && tm) {
        tm.en.push(eo);
        globalThis.__A3D__?.fxPileTransfer?.({ from: 'discard', to: bk, side: 'p', card: DB[eo.id], isEnergy: true, dur: 420 });
        E.log(c.n + '：從棄牌區填附 ' + (DB[eo.id]?.n || '') + ' 至「' + (DB[tm.id]?.n || '') + '」', 'p');
      }
    }
    V.render();
    return true;
  }
  const spTag = getTag(c, 'search_pair');
  if (spTag) {
    if (!(await spend())) return true;
    const [f1 = 'item', f2 = 'tool'] = String(spTag).split(':');
    const lbl = { item: '物品', tool: '寶可夢道具', supporter: '支援者', stadium: '競技場', pokemon: '寶可夢', basic_energy: '基本能量' };
    await E.searchDeck({ title: c.n + '：選擇最多 1 張「' + (lbl[f1] || f1) + '」加入手牌', filter: f1, max: 1, min: 0, dest: 'hand', shuffle: false, tag: 'sr', label: c.n });
    await E.searchDeck({ title: c.n + '：選擇最多 1 張「' + (lbl[f2] || f2) + '」加入手牌', filter: f2, max: 1, min: 0, dest: 'hand', shuffle: true, tag: 'sr', label: c.n });
    return true;
  }
  if (getTag(c, 'scoop_self_discard')) {
    const allKeys = E.mons('p').map(x => x.k);
    if (!allKeys.length) return true;
    const tk = allKeys.length === 1 ? allKeys[0] : await V.boardPick({ title: c.n + '：點選 1 隻我方寶可夢放回手牌（棄能量與道具）', keys: allKeys, cancel: 1 });
    if (!tk) return true;
    const tm = E.byKey(tk);
    if (!tm) return true;
    if (!(await spend())) return true;
    const dropped = [...tm.en, ...(tm.tool ? [tm.tool] : [])];
    dropped.forEach((x, di) => globalThis.__A3D__?.fxPileTransfer?.({ from: tk, to: 'discard', side: 'p', card: DB[x.id], isEnergy: DB[x.id]?.cat === 'energy', delayMs: di * 50, dur: 380 }));
    p.dis.push(...dropped);
    const bounced = [...tm.stack];
    p.hand.push(...bounced);
    if (tk === 'p-act') p.act = null;
    else p.ben[+tk.split('-')[2]] = null;
    E.log(c.n + '：收回 ' + bounced.map(x => DB[x.id]?.n || '').join('、') + '，丟棄 ' + dropped.length + ' 張附屬卡', 'p');
    await E.enforceLimits();
    if (!p.act) {
      const occ = E.benOcc('p');
      if (!occ.length) { E.finish('a', '我方場上無寶可夢'); return true; }
      const pk = occ.length === 1 ? ('p-ben-' + occ[0].i) : await V.boardPick({ title: '選擇 1 隻備戰寶可夢遞補至戰鬥場', keys: occ.map(x => 'p-ben-' + x.i), cancel: 0 });
      const pbi = pk ? +pk.split('-')[2] : occ[0].i;
      p.act = p.ben[pbi]; p.ben[pbi] = null;
    }
    V.render();
    return true;
  }
  if (getTag(c, 'briar_extra_prize')) {
    if (g.a.prz.length !== 2) return true;
    if (!(await spend())) return true;
    g.q.briar = 1;
    E.log(c.n + '：本回合太晶寶可夢招式傷害擊倒對手戰鬥怪時，多獲得 1 張獎賞卡', 'p');
    return true;
  }
  if (drawTag > 0) {
    await spend();
    E.log(`${c.n}：抽 ${drawTag} 張`, 'p');
    E.draw('p', drawTag, 1);
    return true;
  }
  return false;
}

// Phase 3 (v113): Lightweight Hook dispatcher (onPlay / onEvo / onKO / onAttach)
const _HOOKS = { onPlay: [], onEvo: [], onKO: [], onAttach: [] };
export function registerHook(name, fn) { if (_HOOKS[name] && typeof fn === 'function') _HOOKS[name].push(fn); }
export function emitHook(name, ctx) { for (const fn of (_HOOKS[name] || [])) { try { fn(ctx); } catch (e) { console.warn('[hook]', name, e); } } }
