/* v124-card-motion: unified symmetric (p & a, AI & PvP) zero-teleport card motion controller */

const canFly = a3d => Boolean(a3d?.active && a3d?.ready && typeof a3d.fxPileTransfer === 'function');

export function emitMonDiscard(a3d, DB, { side = 'p', slotKey = '', mon = null, kind = 'ko', baseDelayMs = 0 } = {}) {
  if (!mon || !slotKey || !canFly(a3d)) return 0;
  const sd = side === 'a' ? 'a' : 'p';
  const startDelay = Math.max(0, baseDelayMs) + (kind === 'ko' ? 115 : 20);
  if (kind === 'ko') {
    if (baseDelayMs > 0 && a3d._sched) a3d._sched(() => a3d.fxKO?.(slotKey), baseDelayMs);
    else a3d.fxKO?.(slotKey);
  }
  const stack = Array.isArray(mon.stack) && mon.stack.length ? mon.stack : [{ id: mon.id, u: mon.u }];
  const topObj = stack[stack.length - 1];
  const queue = [{ card: DB?.[topObj.id] || DB?.[mon.id], isEnergy: false, dur: 490 }];
  if (mon.tool) queue.push({ card: DB?.[mon.tool.id], isEnergy: false, dur: 430 });
  for (let i = stack.length - 2; i >= 0; i--) {
    queue.push({ card: DB?.[stack[i].id], isEnergy: false, dur: 440 });
  }
  (mon.en || []).forEach(eo => {
    queue.push({ card: DB?.[eo.id], isEnergy: true, dur: 420 });
  });
  let maxEnd = 0;
  queue.slice(0, 7).forEach((item, idx) => {
    const delayMs = startDelay + (idx === 0 ? 0 : 65 + (idx - 1) * 48);
    const end = a3d.fxPileTransfer({
      from: slotKey,
      to: 'discard',
      side: sd,
      card: item.card || null,
      isEnergy: item.isEnergy,
      delayMs,
      dur: item.dur
    });
    if (end > maxEnd) maxEnd = end;
  });
  return maxEnd;
}

export function emitEnergyDiscard(a3d, DB, { side = 'p', slotKey = '', cards = [], baseDelayMs = 0 } = {}) {
  if (!slotKey || !Array.isArray(cards) || !cards.length || !canFly(a3d)) return 0;
  const sd = side === 'a' ? 'a' : 'p';
  let maxEnd = 0;
  cards.slice(0, 7).forEach((o, i) => {
    const end = a3d.fxPileTransfer({
      from: slotKey,
      to: 'discard',
      side: sd,
      card: DB?.[o?.id] || null,
      isEnergy: true,
      delayMs: Math.max(0, baseDelayMs) + i * 65,
      dur: 410
    });
    if (end > maxEnd) maxEnd = end;
  });
  return maxEnd;
}

export function emitHandDiscard(a3d, DB, { side = 'p', cards = [], dest = 'discard', baseDelayMs = 0 } = {}) {
  if (!Array.isArray(cards) || !cards.length || !canFly(a3d)) return 0;
  const sd = side === 'a' ? 'a' : 'p';
  let maxEnd = 0;
  cards.slice(0, 6).forEach((o, i) => {
    const c = DB?.[o?.id] || null;
    const end = a3d.fxPileTransfer({
      from: 'hand',
      to: dest,
      side: sd,
      card: c,
      isEnergy: c?.cat === 'energy',
      delayMs: Math.max(0, baseDelayMs) + i * 70,
      dur: 380
    });
    if (end > maxEnd) maxEnd = end;
  });
  return maxEnd;
}

export function snapshotBoardState(G) {
  if (!G?.p || !G?.a) return null;
  const capMon = m => m ? {
    u: m.u,
    id: m.id,
    stack: (m.stack || []).map(x => ({ u: x.u, id: x.id })),
    en: (m.en || []).map(x => ({ u: x.u, id: x.id })),
    tool: m.tool ? { u: m.tool.u, id: m.tool.id } : null
  } : null;
  const capSide = sd => {
    const slots = {};
    if (G[sd]?.act) slots[sd + '-act'] = capMon(G[sd].act);
    (G[sd]?.ben || []).forEach((bm, bi) => {
      if (bm) slots[sd + '-ben-' + bi] = capMon(bm);
    });
    return { slots, disU: new Set((G[sd]?.dis || []).map(x => x.u)) };
  };
  return { p: capSide('p'), a: capSide('a') };
}

export function emitPvpBoardDiff(a3d, DB, prevSnap, nextG, { baseDelayMs = 60 } = {}) {
  if (!prevSnap || !nextG?.p || !nextG?.a || !canFly(a3d)) return 0;
  let maxEnd = 0;
  for (const sd of ['p', 'a']) {
    const prev = prevSnap[sd];
    const nextSide = nextG[sd];
    if (!prev || !nextSide) continue;
    const nextBoardU = new Set();
    const nextMonByU = new Map();
    const addNext = m => {
      if (!m) return;
      nextBoardU.add(m.u);
      nextMonByU.set(m.u, m);
      (m.stack || []).forEach(x => nextBoardU.add(x.u));
    };
    addNext(nextSide.act);
    (nextSide.ben || []).forEach(addNext);

    const newDisU = new Set();
    (nextSide.dis || []).forEach(o => { if (!prev.disU.has(o.u)) newDisU.add(o.u); });
    if (!newDisU.size) continue;

    for (const [slotKey, prevMon] of Object.entries(prev.slots)) {
      const stillOnBoard = nextBoardU.has(prevMon.u) || prevMon.stack.some(x => nextBoardU.has(x.u));
      const wentToDiscard = newDisU.has(prevMon.u) || prevMon.stack.some(x => newDisU.has(x.u));
      if (!stillOnBoard && wentToDiscard) {
        const end = emitMonDiscard(a3d, DB, { side: sd, slotKey, mon: prevMon, kind: 'ko', baseDelayMs });
        if (end > maxEnd) maxEnd = end;
      } else if (stillOnBoard) {
        const liveMon = nextMonByU.get(prevMon.u);
        const liveEnU = new Set((liveMon?.en || []).map(x => x.u));
        const droppedEn = (prevMon.en || []).filter(eo => !liveEnU.has(eo.u) && newDisU.has(eo.u));
        if (droppedEn.length) {
          const end = emitEnergyDiscard(a3d, DB, { side: sd, slotKey, cards: droppedEn, baseDelayMs: Math.min(baseDelayMs, 160) });
          if (end > maxEnd) maxEnd = end;
        }
      }
    }
  }
  return maxEnd;
}
