/* ================= TURN FSM & SPECIAL CONDITION LIFECYCLE (v76) ================= */

export const PHASE_RULES = {
  coin:  { allow: new Set([]), label: '擲幣', isOpp: false, blockMsg: () => '請先完成開局擲幣' },
  setup: { allow: new Set(['setupDrop', 'setupSwap', 'confirmSetup']), label: '擺陣', isOpp: false, blockMsg: () => '擺陣階段：請先按「準備完成」開戰' },
  main:  { allow: new Set(['play', 'attack', 'retreat', 'ability', 'stadium', 'endTurn', 'bonus']), label: '我方', isOpp: false, blockMsg: () => '' },
  opp:   { allow: new Set([]), label: '對手', isOpp: true,  blockMsg: act => '對手回合無法' + act },
  ai:    { allow: new Set([]), label: '電腦', isOpp: true,  blockMsg: act => '對手回合無法' + act },
  over:  { allow: new Set([]), label: '結束', isOpp: false, blockMsg: () => '對戰已結束' }
};

export const COND_RULES = {
  paralyzed: {
    label: '麻痺', icon: '⚡', blockAtk: true, blockRetreat: true,
    atkMsg: '⚡ 因麻痺狀態，本回合無法使用招式！',
    retreatMsg: '⚡ 因麻痺狀態，本回合無法撤退！',
    clearOnSwitch: true, clearOnEvo: true
  },
  asleep: {
    label: '睡眠', icon: '💤', blockAtk: true, blockRetreat: true,
    atkMsg: '💤 因睡眠狀態，本回合無法使用招式！',
    retreatMsg: '💤 因睡眠狀態，本回合無法撤退！',
    clearOnSwitch: true, clearOnEvo: true
  },
  poisoned: {
    label: '中毒', icon: '☠', dmg: 10, popCls: 'poison',
    blockAtk: false, blockRetreat: false,
    clearOnSwitch: true, clearOnEvo: true
  },
  burned: {
    label: '灼傷', icon: '🔥', dmg: 20, popCls: 'weak',
    blockAtk: false, blockRetreat: false,
    clearOnSwitch: true, clearOnEvo: true
  }
};

export function canPhaseAct(g, action) {
  return Boolean(g && PHASE_RULES[g.ph]?.allow?.has(action));
}

export function phaseBlockMsg(g, action, actLabel = '操作') {
  if (!g) return '對戰尚未開始';
  if (canPhaseAct(g, action)) return '';
  const rule = PHASE_RULES[g.ph];
  return rule ? rule.blockMsg(actLabel) : ('對手回合無法' + actLabel);
}

export function isOppPhase(g) {
  return Boolean(PHASE_RULES[g?.ph]?.isOpp);
}

export function phaseLabel(g) {
  return PHASE_RULES[g?.ph]?.label || '結束';
}

export function condBlockMsg(mon, action) {
  const rule = mon?.cond ? COND_RULES[mon.cond] : null;
  if (!rule) return '';
  if (action === 'attack' && rule.blockAtk) return rule.atkMsg;
  if (action === 'retreat' && rule.blockRetreat) return rule.retreatMsg;
  return '';
}

export function isCondBlocked(mon, action) {
  return Boolean(condBlockMsg(mon, action));
}

export function clearCondOn(mon, trigger = 'switch') {
  if (!mon?.cond) return false;
  const rule = COND_RULES[mon.cond];
  if (!rule) { mon.cond = null; return true; }
  const shouldClear = trigger === 'evo' ? rule.clearOnEvo : rule.clearOnSwitch;
  if (shouldClear) { mon.cond = null; return true; }
  return false;
}

export function runBetweenTurnConditions({ G, DB, FX, V, fairCoin, log }, endingSide) {
  if (!G) return;
  for (const sd of ['p', 'a']) {
    const am = G[sd]?.act;
    if (!am?.cond) continue;
    const rule = COND_RULES[am.cond];
    if (!rule?.dmg) continue;
    am.dmg += rule.dmg;
    FX?.pop?.(V?.slotEl?.(sd + '-act'), '-' + rule.dmg, rule.popCls);
    const name = DB?.[am.id]?.n || '';
    if (am.cond === 'poisoned') {
      log(`☠ 「${name}」中毒受到 ${rule.dmg} 點傷害`, sd);
    } else if (am.cond === 'burned') {
      if (fairCoin()) { am.cond = null; log(`🔥 「${name}」灼傷扣 ${rule.dmg} 後回復`, sd); }
      else log(`🔥 「${name}」灼傷受到 ${rule.dmg} 點傷害`, sd);
    }
  }
  const m = G[endingSide]?.act;
  if (m?.cond === 'paralyzed') {
    m.cond = null;
    log(`⚡ 「${DB?.[m.id]?.n || ''}」麻痺狀態已解除`, endingSide);
  } else if (m?.cond === 'asleep' && fairCoin()) {
    m.cond = null;
    log(`💤 「${DB?.[m.id]?.n || ''}」醒來了`, endingSide);
  }
}
