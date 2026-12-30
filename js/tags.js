// PTCG-Arena Centralized Modular Tag Registry (L0–L5)
export const CAT_TAGS = {
  pokemon: { label: '寶可夢' },
  trainer: { label: '訓練家' },
  energy:  { label: '能量' }
};

export const SUB_TAGS = {
  basic:     { cat: 'pokemon', label: '基礎',     stage: 0 },
  stage1:    { cat: 'pokemon', label: '1 階進化', stage: 1 },
  stage2:    { cat: 'pokemon', label: '2 階進化', stage: 2 },
  restored:  { cat: 'pokemon', label: '復原',     stage: 0 },
  vunion:    { cat: 'pokemon', label: 'V-UNION',  stage: 0 },
  item:      { cat: 'trainer', label: '物品',     limitPerTurn: 0 },
  supporter: { cat: 'trainer', label: '支援者',   limitPerTurn: 1 },
  tool:      { cat: 'trainer', label: '寶可夢道具', limitPerTurn: 0 },
  stadium:   { cat: 'trainer', label: '競技場',   limitPerTurn: 1 },
  basicE:    { cat: 'energy',  label: '基本能量', unlimited: true },
  specialE:  { cat: 'energy',  label: '特殊能量', unlimited: false }
};

// 2026 Standard Regulation: H / I / J (reprints remain legal)
export const STANDARD_ERAS = new Set(['H', 'I', 'J']);
export const REPRINT_LEGAL = new Set([
  'e_fire', 'e_light', 'e_psy', 'e_grass', 'e_water', 'e_fighting', 'e_dark', 'e_metal',
  'potion', 'rare_candy', 'ultra_ball', 'switch_c', 'judge', 'boss', 'research'
]);

export const RULE_TAGS = {
  normal:   { prize: 1, marker: '',      label: '',         deckCap: 4 },
  ex:       { prize: 2, marker: '',      label: 'ex',       deckCap: 4 },
  v:        { prize: 2, marker: '',      label: 'V',        deckCap: 4 },
  gx:       { prize: 3, marker: 'gx',    label: 'GX',       deckCap: 4 },
  vstar:    { prize: 3, marker: 'vstar', label: 'VSTAR',    deckCap: 4 },
  vmax:     { prize: 3, marker: '',      label: 'VMAX',     deckCap: 4 },
  tag_team: { prize: 3, marker: 'gx',    label: 'TAG TEAM', deckCap: 4 },
  mega_ex:  { prize: 3, marker: '',      label: 'Mega ex',  deckCap: 4 },
  radiant:  { prize: 1, marker: '',      label: '光輝',     deckCap: 1, uniqueGroup: 'radiant' },
  prism:    { prize: 1, marker: '',      label: '◇',        deckCap: 1 },
  ace_spec: { prize: 1, marker: '',      label: 'ACE SPEC', deckCap: 1, uniqueGroup: 'ace_spec' }
};

export const TRAIT_TAGS = {
  tera:    '太晶（備戰區免受招式傷害）',
  ancient: '古代',
  future:  '未來',
  single:  '一擊',
  rapid:   '連擊',
  fusion:  '匯流',
  ub:      '究極異獸',
  owner:   '訓練家的寶可夢'
};

export const TYPE_NAMES = {
  grass: '草', fire: '火', water: '水', lightning: '雷', psychic: '超',
  fighting: '鬥', dark: '惡', metal: '鋼', dragon: '龍', fairy: '妖', colorless: '無'
};

export function getCardRule(c) {
  if (!c) return RULE_TAGS.normal;
  let base = null;
  const rk = String(c.rule || '').toLowerCase();
  if (rk && RULE_TAGS[rk]) base = RULE_TAGS[rk];
  if (!base && Array.isArray(c.tags)) {
    for (const raw of c.tags) {
      const k = String(raw || '').toLowerCase().replace(/^rule:/, '');
      if (RULE_TAGS[k]) { base = RULE_TAGS[k]; break; }
    }
  }
  if (!base) {
    const n = String(c.n || '');
    if (c.vmax || /\bVMAX\b/i.test(n)) base = RULE_TAGS.vmax;
    else if (c.vstar || c.atks?.some(a => a.vstar) || /\bVSTAR\b/i.test(n)) base = RULE_TAGS.vstar;
    else if (c.tagTeam || /TAG\s*TEAM/i.test(n)) base = RULE_TAGS.tag_team;
    else if (c.gx || c.atks?.some(a => a.gx) || /\bGX\b/.test(n)) base = RULE_TAGS.gx;
    else if (c.ex || /\b(ex|EX)\b/.test(n)) base = RULE_TAGS.ex;
    else if (/\bV\b/.test(n)) base = RULE_TAGS.v;
    else base = RULE_TAGS.normal;
  }
  return (typeof c.prize === 'number' && c.prize > 0) ? { ...base, prize: c.prize } : base;
}

export function isRot(era, card = null) {
  if (card && (card.cat === 'energy' && card.sub !== 'special')) return false;
  if (card && REPRINT_LEGAL.has(card.id)) return false;
  return !STANDARD_ERAS.has(String(era || '').toUpperCase());
}

export function getCardSub(c) {
  if (!c) return '';
  if (c.sub) return c.sub;
  if (c.cat === 'pokemon') return c.st === 2 ? 'stage2' : c.st === 1 ? 'stage1' : 'basic';
  if (c.cat === 'energy') return 'basicE';
  return '';
}

export function stampCardTags(c) {
  if (!c || typeof c !== 'object') return c;
  const sub = getCardSub(c);
  const ruleKey = (() => {
    if (c.rule && RULE_TAGS[String(c.rule).toLowerCase()]) return String(c.rule).toLowerCase();
    const n = String(c.n || '');
    if (/VMAX/i.test(n)) return 'vmax';
    if (/VSTAR/i.test(n) || c.atks?.some(a => a.vstar)) return 'vstar';
    if (/TAGs*TEAM/i.test(n)) return 'tag_team';
    if (/GX/.test(n) || c.atks?.some(a => a.gx)) return 'gx';
    if (c.ex || /(ex|EX)/.test(n)) return 'ex';
    if (/V/.test(n)) return 'v';
    return 'normal';
  })();
  return { ...c, sub, rule: c.cat === 'pokemon' ? ruleKey : (c.rule || 'normal'), era: c.era || 'G' };
}

export function validateDeck(dk, DB) {
  let t = 0, b = 0;
  const rs = new Set(), errs = [], groups = {};
  Object.entries(dk?.c || {}).forEach(([id, q]) => {
    const c = DB?.[id];
    if (!c || q <= 0) return;
    t += q;
    if (c.cat === 'pokemon' && (c.st === 0 || getCardSub(c) === 'basic')) b += q;
    if (isRot(c.era, c)) rs.add(c.era);
    const rule = getCardRule(c);
    const isBasicE = c.cat === 'energy' && c.sub !== 'special';
    if (!isBasicE && q > (rule.deckCap || 4)) errs.push(`${c.n} 超過上限 ${rule.deckCap || 4} 張`);
    if (rule.uniqueGroup) {
      groups[rule.uniqueGroup] = (groups[rule.uniqueGroup] || 0) + q;
      if (groups[rule.uniqueGroup] > 1) errs.push(`${rule.label} 卡全副限 1 張`);
    }
  });
  return { t, b, ok: t === 60 && b >= 1 && errs.length === 0, rot: rs.size > 0, eras: [...rs].sort(), errs };
}


// #21 Modular Energy Cost Solver (supports basic, multi-unit & rainbow special energy)
export function solveEnergyCost(enObjs, cost, DB) {
  if (!Array.isArray(cost) || !cost.length) return true;
  if (!Array.isArray(enObjs) || !enObjs.length) return false;
  const pool = [];
  for (const e of enObjs) {
    const c = DB?.[e.id] || {};
    const provides = Array.isArray(c.provides) ? c.provides : [c.type || 'colorless'];
    for (const p of provides) pool.push(p);
  }
  if (pool.length < cost.length) return false;
  const spec = cost.filter(t => t !== 'colorless');
  const flex = cost.length - spec.length;
  const used = new Array(pool.length).fill(false);
  const dfs = idx => {
    if (idx === spec.length) return true;
    const need = spec[idx];
    for (let i = 0; i < pool.length; i++) {
      if (used[i]) continue;
      if (pool[i] === need || pool[i] === 'any' || pool[i] === 'rainbow') {
        used[i] = true;
        if (dfs(idx + 1)) return true;
        used[i] = false;
      }
    }
    return false;
  };
  return dfs(0) && (pool.length - spec.length) >= flex;
}

// #14 Aura & Modifier Stack Hook (ready for F-J era stadiums / tools / abilities)
export function getAuraModifiers(G, side, mon, DB) {
  const out = { hpBonus: 0, dmgBonus: 0, retreatDelta: 0, blockAbilities: false, blockTools: false };
  const std = G?.stad ? DB?.[G.stad.id] : null;
  if (std?.aura) {
    out.hpBonus += Number(std.aura.hpBonus || 0);
    out.dmgBonus += Number(std.aura.dmgBonus || 0);
    out.retreatDelta += Number(std.aura.retreatDelta || 0);
    if (std.aura.blockAbilities) out.blockAbilities = true;
    if (std.aura.blockTools) out.blockTools = true;
  }
  return out;
}

export function solveDamage({ base = 0, perE = 0, enCount = 0, toolBonus = 0, auraBonus = 0, prizeTaken = 0, perPrize = 0, weak = false, resist = 0 } = {}) {
  const raw = Math.max(0, Number(base || 0) + Number(perE || 0) * Number(enCount || 0) + Number(toolBonus || 0) + Number(auraBonus || 0) + Number(perPrize || 0) * Number(prizeTaken || 0));
  const afterWeak = weak ? raw * 2 : raw;
  return Math.max(0, afterWeak - Math.max(0, Number(resist || 0)));
}

// Phase 1 (v111): Two-Layer Official Aura Stack (Layer 1 Locks -> Layer 2 Modifiers)
export function calcAura(G, DB) {
  const sta = G?.sta || '';
  const lockAbility = sta === '頂雪道';
  const lockTool = sta === '干擾塔';
  const hasTera = side => {
    const p = G?.[side];
    if (!p) return false;
    const all = [p.act, ...(p.ben || [])].filter(Boolean);
    return all.some(m => {
      const c = DB?.[m.id];
      return Boolean(c?.traits?.includes('tera') || m.id === 'ogerpon_teal_ex' || /太晶/.test(String(c?.ab?.desc || c?.ab || '')));
    });
  };
  return {
    lockAbility,
    lockTool,
    benchMax(side) {
      if (sta === '崩塌競技場') return 4;
      if (sta === '零之大空洞' && hasTera(side)) return 8;
      return 5;
    },
    retreatMod(side, mon) {
      const c = DB?.[mon?.id];
      if (sta === '海灘場地' && c?.st === 0) return -1;
      return 0;
    },
    hpMod(side, mon) {
      if (lockTool) return 0;
      const c = DB?.[mon?.id];
      if (mon?.tool?.id === 'charm' && c?.st === 0) return 50;
      return 0;
    },
    dmgMod() { return 0; }
  };
}
