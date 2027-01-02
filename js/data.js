export const $ = id => document.getElementById(id);
export const qAll = s => document.querySelectorAll(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
export const safeUrl = u => {
  u = String(u || '').trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (/^assets\/arts\/[A-Za-z0-9_./-]+\.(webp|png|jpg|jpeg)$/i.test(u)) return u;
  return '';
};

export const ECN = { fire: '火', lightning: '雷', psychic: '超', grass: '草', water: '水', fighting: '鬥', dark: '惡', darkness: '惡', metal: '鋼', dragon: '龍', colorless: '無' };
export const SUB = { supporter: '支援者 1/回', item: '物品', tool: '道具', stadium: '競技場 1/回' };
export const ORB_COL = { fire: '#ef4444', psychic: '#a855f7', lightning: '#eab308', grass: '#22c55e', water: '#0ea5e9', fighting: '#ea580c', dark: '#475569', darkness: '#475569', metal: '#94a3b8', dragon: '#d97706', colorless: '#cbd5e1' };
export const ORB_ICO = {
  fire: '<path d="M12 4.5c2.2 2.4 4.5 4.8 4.5 8.2a4.5 4.5 0 0 1-9 0c0-1.9 1-3.6 2.1-4.8-.1 1.3.7 2.2 1.5 2.4-.5-2-.1-4.1.9-5.8z" fill="#fff"/>',
  psychic: '<path d="M4.5 12c2-3.4 4.7-5 7.5-5s5.5 1.6 7.5 5c-2 3.4-4.7 5-7.5 5s-5.5-1.6-7.5-5z" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="2.7" fill="#fff"/>',
  lightning: '<polygon points="13.5 4 7 13 11.5 13 10.5 20 17 11 12.5 11" fill="#0f172a"/>',
  grass: '<path d="M12 4C8 7 6 11 6 14a6 6 0 0 0 12 0c0-3-2-7-6-10z" fill="#fff"/>',
  water: '<path d="M12 4.5C9 9 7 11.5 7 14.5a5 5 0 0 0 10 0C17 11.5 15 9 12 4.5z" fill="#fff"/>',
  colorless: '<polygon points="12 4.5 13.8 9.2 18.8 9.2 14.8 12.3 16.3 17.2 12 14.2 7.7 17.2 9.2 12.3 5.2 9.2 10.2 9.2" fill="#1e293b"/>'
};

export const I = {
  ball: (s = 12) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ef4444" stroke="#fff" stroke-width="1.5"/><path d="M2 12h20a10 10 0 0 1-20 0z" fill="#fff"/><line x1="2" y1="12" x2="22" y2="12" stroke="#0f172a" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="#fff" stroke="#0f172a" stroke-width="1.8"/></svg>`,
  realBall: () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#f8fafc" stroke="#0f172a" stroke-width="6"/><path d="M4 50A46 46 0 0 1 96 50Z" fill="#ef4444"/><rect x="4" y="45" width="92" height="10" fill="#0f172a"/><circle cx="50" cy="50" r="15" fill="#0f172a"/><circle cx="50" cy="50" r="9.5" fill="#f8fafc"/></svg>`,
  hex: (s = 9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#fde047" stroke-width="2"><polygon points="12 2 20 7 20 17 12 22 4 17 4 7"/><polygon points="12 7 16 9.5 16 14.5 12 17 8 14.5 8 9.5"/></svg>`,
  cF: () => `<svg viewBox="0 0 100 100" width="96" height="96"><circle cx="50" cy="50" r="48" fill="#f59e0b" stroke="#fff" stroke-width="2"/><circle cx="50" cy="50" r="41" fill="#f8fafc"/><path d="M9 50A41 41 0 0 1 91 50Z" fill="#dc2626"/><rect x="9" y="45" width="82" height="10" fill="#0f172a"/><circle cx="50" cy="50" r="14" fill="#0f172a"/><circle cx="50" cy="50" r="9.5" fill="#fff"/></svg>`,
  cB: () => `<svg viewBox="0 0 100 100" width="96" height="96"><circle cx="50" cy="50" r="48" fill="#0f172a" stroke="#64748b" stroke-width="3"/><circle cx="50" cy="50" r="36" fill="none" stroke="#334155" stroke-width="2" stroke-dasharray="6 4"/><line x1="20" y1="50" x2="80" y2="50" stroke="#475569" stroke-width="6"/><circle cx="50" cy="50" r="12" fill="#0f172a" stroke="#64748b" stroke-width="3.5"/></svg>`
};

/* Pure CSS Energy Orbs (zero duplicate SVG defs IDs) */
export const orb = (t, s = 15) => `<span class="orb orb-${t || 'colorless'}" style="width:${s}px;height:${s}px"><svg width="${s - 3}" height="${s - 3}" viewBox="0 0 24 24">${ORB_ICO[t] || ORB_ICO.colorless}</svg></span>`;
export const orbs = (a, s = 14) => {
  if (!a.length) return '';
  if (a.length <= 3) return `<span class="e-stk">${a.map(t => orb(t, s)).join('')}</span>`;
  const m = {};
  a.forEach(t => (m[t] = (m[t] || 0) + 1));
  return `<span class="e-stk">${Object.entries(m).map(([k, v]) => `${orb(k, s)}${v > 1 ? `<span class="e-cnt">×${v}</span>` : ''}`).join('')}</span>`;
};
export const stCls = c => c.cat === 'trainer' ? `st-${c.sub}` : `st-${c.type || 'colorless'}`;
export { CAT_TAGS, SUB_TAGS, STANDARD_ERAS, REPRINT_LEGAL, RULE_TAGS, TRAIT_TAGS, TYPE_NAMES, getCardRule, isRot, getCardSub, stampCardTags, validateDeck } from './tags.js?v=143';
import { isRot, validateDeck } from './tags.js?v=143';

export const DB = {};
[
  ['dreepy', 885, '多龍梅西亞', 0, '', 'dragapult', 0, 'psychic', 70, 'H', 'psychic', 1, [['小咬', ['psychic'], 20, '基礎超能攻擊']]],
  ['drakloak', 886, '多龍奇', 1, '多龍梅西亞', 'dragapult', 0, 'psychic', 90, 'H', 'psychic', 1, [['龍頭衝撞', ['fire', 'psychic'], 70, '雙屬性衝撞']], undefined, '特性【偵查指令】：每回合 1 次，查看牌庫頂 2 張牌，選 1 張加入手牌，其餘放回牌庫底', 'recon'],
  ['dragapult', 887, '多龍巴魯托 ex', 2, '多龍奇', 'dragapult', 1, 'psychic', 320, 'H', 'psychic', 1, [['噴射頭錘', ['colorless'], 70, '1 能快攻'], ['幻影俯衝', ['fire', 'psychic'], 200, '自由分配 60 點後場傷害', { spread: 60 }]]],
  ['charmander', 4, '小火龍', 0, '', 'charizard', 0, 'fire', 70, 'G', 'lightning', 1, [['火苗', ['fire'], 20, '基礎火焰攻擊'], ['高溫衝撞', ['fire', 'colorless'], 30, '自身受 10 點反傷', { rec: 10 }]]],
  ['charmeleon', 5, '火恐龍', 1, '小火龍', 'charizard', 0, 'fire', 100, 'G', 'lightning', 2, [['火焰爪', ['fire', 'fire'], 60, '高溫利爪'], ['高溫衝撞', ['fire', 'fire', 'colorless'], 70, '自身受 20 點反傷', { rec: 20 }]]],
  ['charizard', 6, '噴火龍 ex', 2, '火恐龍', 'charizard', 1, 'fire', 330, 'G', 'lightning', 2, [['燃燒黑暗', ['fire', 'fire'], 180, '對手每拿 1 獎賞 +30', { ps: 30 }]], 'infernal', '特性【煉獄支配】：進化時從牌庫填附 2 張火能量並洗牌'],
  ['moltres', 146, '火焰鳥', 0, '', '', 0, 'fire', 120, 'G', 'lightning', 1, [['烈焰俯衝', ['fire', 'colorless'], 120, '選擇棄置 1 張能量', { disE: 1 }], ['紅蓮風暴', ['fire', 'fire', 'colorless'], 220, '反傷 30 並棄置 2 張能量', { rec: 30, disE: 2 }]]],
  ['miraidon', 1008, '密勒頓 ex', 0, '', '', 1, 'lightning', 220, 'G', 'psychic', 1, [['光子爆裂', ['lightning', 'lightning', 'colorless'], 220, '雷屬性高傷重擊']], undefined, '特性【聯合隊伍】：每回合 1 次，從牌庫搜尋最多 2 隻基礎雷屬性寶可夢放置到備戰區並洗牌', 'tandem'],
  ['pikachu', 25, '皮卡丘 ex', 0, '', '', 1, 'lightning', 190, 'G', 'fighting', 0, [['皮卡拳', ['colorless'], 30, '1 無色快攻'], ['極限伏特', ['lightning', 'lightning', 'colorless'], 220, '擲 1 次硬幣若為反面，將此寶可夢身上附加的能量全部丟棄', { coinDisAllE: 1 }]]],
    ['zapdos', 145, '閃電鳥', 0, '', '', 0, 'lightning', 120, 'G', 'lightning', 2, [['雷電球', ['lightning', 'lightning', 'colorless'], 110, '高壓雷球直擊']], undefined, '特性【電氣象徵】：只要這隻寶可夢在場上，自己的基礎雷屬性寶可夢（「閃電鳥」除外）使用的招式，對對手戰鬥寶可夢造成的傷害 +10'],
  ['mareep', 179, '咩利羊', 0, '', '', 0, 'lightning', 60, 'G', 'psychic', 1, [['麻痺電擊', ['lightning'], 20, '令對手戰鬥寶可夢麻痺', { cond: 'paralyzed' }], ['電球', ['lightning', 'colorless'], 40, '雙能雷擊']]],
  ['gardevoir', 282, '沙奈朵 ex', 0, '', '', 1, 'psychic', 310, 'G', 'psychic', 2, [['奇蹟力量', ['psychic', 'psychic', 'colorless'], 190, '回復自身所有異常狀態']], undefined, '特性【精神擁抱】：每回合任意次數，從棄牌堆填附 1 張基本超能量至我方超屬性寶可夢，並放置 20 點傷害', 'embrace'],
  ['mewtwo_gx', 150, '超夢 GX', 0, '', '', 1, 'psychic', 190, 'A', 'psychic', 2, [['全力爆發', ['psychic'], 0, '造成此寶可夢身上附加的能量數量×30 點傷害', { perE: 30 }], ['超吸收', ['psychic', 'colorless'], 60, '將此寶可夢恢復 30 HP', { heal: 30 }], ['精神擊破 GX', ['psychic', 'psychic', 'psychic'], 200, '傷害不計算對手戰鬥寶可夢身上的附加效果（每局限 1 次 GX 招式）', { gx: 1, ignoreEff: 1 }]]]
].forEach(r => {
  DB[r[0]] = {
    id: r[0], dex: r[1], n: r[2], cat: 'pokemon', st: r[3], from: r[4], chain: r[5], ex: r[6],
    type: r[7], hp: r[8], era: r[9], weak: r[10], ret: r[11],
    atks: r[12].map(a => ({ n: a[0], c: a[1], d: a[2], desc: a[3], ...(a[4] || {}) })),
    onEvo: r[13], ab: r[14], abAct: r[15]
  };
});
[
  ['research', '博士的研究', 'trainer', 'supporter', 'G', '棄置所有手牌，從牌庫頂抽 7 張牌（不洗牌）。', ['discard_hand', 'draw:7']],
  ['iono', '奇樹', 'trainer', 'supporter', 'G', '雙方手牌洗勻放回各自牌庫底（原牌庫不洗），從牌庫頂抽等同剩餘獎賞張數。', ['tuck_draw:prize']],
  ['judge', '裁判', 'trainer', 'supporter', 'G', '雙方手牌放回牌庫重洗，各自從牌庫頂抽 4 張牌。', ['shuffle_draw:4']],
  ['boss', '老大的指令', 'trainer', 'supporter', 'G', '拖至對手備戰寶可夢發動：將該寶可夢拉上戰鬥場。', ['switch:opp']],
  ['rare_candy', '神奇糖果', 'trainer', 'item', 'G', '手牌有此卡時，可直接將 2 階進化卡拖上對應基礎寶可夢完成糖果進化。', ['rare_candy']],
  ['ultra_ball', '高級球', 'trainer', 'item', 'G', '棄置 2 張其他手牌，從牌庫檢索任意 1 隻寶可夢並洗牌。', ['discard:2', 'search:pokemon']],
  ['potion', '傷藥', 'trainer', 'item', 'G', '回復 1 隻寶可夢 30 點 HP。', ['heal:30']],
  ['switch_c', '寶可夢交替', 'trainer', 'item', 'G', '我方戰鬥怪與備戰怪互換並解除異常。', ['switch:self']],
  ['charm', '勇氣護符', 'trainer', 'tool', 'G', '裝備於基礎怪：最大 HP +50。', ['hp_bonus:50']],
  ['belt', '講究腰帶', 'trainer', 'tool', 'G', '裝備後招式對對手傷害 +30。', ['dmg_bonus:30']],
  ['mesagoza', '桌台市', 'trainer', 'stadium', 'G', '每回合手動點擊發動 1 次：擲硬幣正面檢索 1 隻寶可夢並洗牌。', ['coin_search:pokemon']],
  ['e_fire', '基本火能量', 'energy', 'fire', 'G', '提供 1 火能量（每回合限填 1 張）。'],
  ['e_light', '基本雷能量', 'energy', 'lightning', 'G', '提供 1 雷能量（每回合限填 1 張）。'],
  ['e_psy', '基本超能量', 'energy', 'psychic', 'G', '提供 1 超能量（每回合限填 1 張）。'],
  ['e_grass', '基本草能量', 'energy', 'grass', 'G', '提供 1 草能量（每回合限填 1 張）。'],
  ['e_water', '基本水能量', 'energy', 'water', 'G', '提供 1 水能量（每回合限填 1 張）。'],
  ['e_fighting', '基本鬥能量', 'energy', 'fighting', 'G', '提供 1 鬥能量（每回合限填 1 張）。'],
  ['e_dark', '基本惡能量', 'energy', 'dark', 'G', '提供 1 惡能量（每回合限填 1 張）。'],
  ['e_metal', '基本鋼能量', 'energy', 'metal', 'G', '提供 1 鋼能量（每回合限填 1 張）。']
].forEach(r => {
  DB[r[0]] = { id: r[0], n: r[1], cat: r[2], sub: r[2] === 'trainer' ? r[3] : null, type: r[2] === 'energy' ? r[3] : null, era: r[4], desc: r[5], tags: r[6] || [] };
});

if (DB.pikachu && !DB.pikachu.ab) DB.pikachu.ab = {"n":"堅毅之心","desc":"若這隻寶可夢的 HP 為全滿狀態，受到招式傷害而氣絕時，不會氣絕並以剩餘 HP 10 留在場上","endure":1};
export const PRESETS = [
  {"id":"d_pika_blissey","n":"皮卡丘 ex & 幸福蛋 ex 玻璃喇叭 (實卡 60 張)","w":0,"l":0,"c":{"tcgdex_H_SV8_033":3,"tcgdex_H_SV6_084":3,"tcgdex_H_SV6_085":3,"tcgdex_G_SV4a_076":1,"tcgdex_H_SV8a_075":2,"tcgdex_G_SV2P_065":1,"tcgdex_H_SV8a_104":1,"earthen_vessel":3,"tcgdex_H_SV8a_140":4,"tcgdex_G_SVB_004":2,"precious_trolley":1,"tcgdex_G_SVB_001":4,"ultra_ball":4,"switch_c":2,"tcgdex_H_SV8a_151":2,"tcgdex_G_SV8a_139":1,"tcgdex_G_SV3a_056":1,"tcgdex_G_SV4a_168":1,"tcgdex_H_SV65_063":1,"iono":2,"boss":2,"tcgdex_G_SV1V_076":3,"tcgdex_G_SV8a_175":1,"tcgdex_H_SV8a_176":1,"tcgdex_H_SV7_102":1,"e_grass":3,"e_dark":2,"e_light":3,"e_metal":2}},
  { id: 'd_raging', n: '猛雷鼓 ex & 碧草厄鬼椪 (實卡 60 張)', w: 0, l: 0, c: {"tcgdex_H_SV8a_124":3,"ogerpon_teal_ex":4,"tcgdex_H_SV7_077":2,"tcgdex_H_SV7_076":2,"tcgdex_H_SV8a_087":1,"tcgdex_H_SV8a_104":1,"tcgdex_F_SVF_004":1,"tcgdex_G_SV2P_065":1,"tcgdex_G_SVHK_017":4,"boss":2,"iono":1,"ultra_ball":3,"tcgdex_G_SVB_001":4,"switch_c":3,"tcgdex_G_SVHK_011":4,"tcgdex_G_SVEL_009":1,"tcgdex_G_SVAW_011":2,"tcgdex_H_SV8a_151":1,"tcgdex_G_SV1S_069":1,"charm":2,"precious_trolley":1,"tcgdex_H_SV7_102":2,"tcgdex_G_SVF_035":2,"e_grass":6,"e_light":3,"e_fighting":3} },
  { id: 'd_oger', n: '厄鬼椪 ex 四面具 & 多龍 翠綠疾風 (H代)', w: 0, l: 0, c: { ogerpon_teal_ex: 4, ogerpon_teal: 2, ogerpon_hearth_ex: 1, ogerpon_well_ex: 1, ogerpon_corner_ex: 1, dreepy: 3, drakloak: 3, dragapult: 2, rare_candy: 3, bug_catching_set: 4, earthen_vessel: 3, ultra_ball: 3, switch_c: 3, research: 3, boss: 3, iono: 3, charm: 2, mesagoza: 2, e_grass: 9, e_fire: 3, e_psy: 2 } },
  { id: 'd_gh', n: '多龍巴魯托 ex 幻影控制', w: 0, l: 0, c: { dreepy: 4, drakloak: 3, dragapult: 3, charmander: 3, charmeleon: 2, charizard: 2, moltres: 3, rare_candy: 4, ultra_ball: 3, potion: 2, switch_c: 3, research: 3, boss: 3, iono: 2, judge: 2, charm: 2, mesagoza: 2, e_fire: 7, e_psy: 7 } },
  { id: 'd_af', n: '密勒頓 ex & 超夢 雷超速攻 (含A代)', w: 0, l: 0, c: { miraidon: 3, pikachu: 3, zapdos: 4, mareep: 3, gardevoir: 3, mewtwo_gx: 3, ultra_ball: 3, potion: 4, switch_c: 4, research: 3, boss: 3, iono: 2, judge: 2, belt: 2, mesagoza: 2, e_light: 9, e_psy: 7 } }
];

/* Universal Effect-Tag Interpreter helpers */
export function getTag(card, prefix) {
  const tags = card?.tags;
  if (!Array.isArray(tags)) return null;
  const hit = tags.find(t => t === prefix || t.startsWith(prefix + ':'));
  if (!hit) return null;
  const idx = hit.indexOf(':');
  return idx >= 0 ? hit.slice(idx + 1) : true;
}

export function mergeCardMap(map) {
  if (!map || typeof map !== 'object') return 0;
  let n = 0;
  Object.entries(map).forEach(([id, c]) => {
    if (!c || typeof c !== 'object') return;
    DB[id] = { ...(DB[id] || {}), ...c, id };
    n++;
  });
  return n;
}

export const CARD_INDEX = { all: [], byCat: {}, byType: {}, byEra: {}, _count: -1 };

export function buildCardIndex() {
  const all = Object.values(DB);
  const byCat = {}, byType = {}, byEra = {};
  for (const c of all) {
    const abTxt = typeof c.ab === 'string' ? c.ab : [c.ab?.n, c.ab?.desc].filter(Boolean).join(' ');
    const atkTxt = Array.isArray(c.atks) ? c.atks.map(a => [a?.n, a?.desc].filter(Boolean).join(' ')).join(' ') : '';
    const trTxt = Array.isArray(c.traits) ? c.traits.join(' ') : '';
    c._q = [c.id, c.n, c.cat, c.sub, c.type, c.era, c.rule, abTxt, atkTxt, c.desc, trTxt, ...(c.tags || [])].filter(Boolean).join(' ').toLowerCase();
    (byCat[c.cat || 'other'] ||= []).push(c);
    if (c.type) (byType[c.type] ||= []).push(c);
    if (c.era) (byEra[c.era] ||= []).push(c);
  }
  CARD_INDEX.all = all; CARD_INDEX.byCat = byCat; CARD_INDEX.byType = byType; CARD_INDEX.byEra = byEra; CARD_INDEX._count = all.length;
  return CARD_INDEX;
}

export function searchCards(opts = {}) {
  if (CARD_INDEX._count !== Object.keys(DB).length) buildCardIndex();
  const { q = '', cat = '', sub = '', type = '', era = '', stage = '', rule = '', trait = '', hasEffect = false, hpMin = 0, hpMax = 9999, legalOnly = false } = opts;
  let pool = cat ? (CARD_INDEX.byCat[cat] || []) : type ? (CARD_INDEX.byType[type] || []) : era ? (CARD_INDEX.byEra[era] || []) : CARD_INDEX.all;
  const kw = String(q || '').trim().toLowerCase();
  return pool.filter(c => {
    if (cat && c.cat !== cat) return false;
    if (sub && c.sub !== sub) return false;
    if (type && c.type !== type) return false;
    if (era && c.era !== era) return false;
    if (stage !== '' && stage !== null && stage !== undefined && String(c.stg ?? '') !== String(stage)) return false;
    if (hpMin > 0 && (c.hp || 0) < hpMin) return false;
    if (hpMax < 9999 && c.hp && c.hp > hpMax) return false;
    if (rule && String(c.rule || 'normal').toLowerCase() !== String(rule).toLowerCase()) return false;
    if (trait && !(Array.isArray(c.traits) && c.traits.includes(trait))) return false;
    if (hasEffect && !(c.ab || c.abAct || (Array.isArray(c.tags) && c.tags.length))) return false;
    if (legalOnly && isRot(c.era, c)) return false;
    if (kw && !(c._q || '').includes(kw)) return false;
    return true;
  });
}
if (typeof window !== 'undefined') window.PTCG_SEARCH = searchCards;
buildCardIndex();

export async function loadExternalCards() {
  try {
    let shards = ['cards_G.json'];
    try {
      const mRes = await fetch('./data/shards.json?v=143', { cache: 'no-store' });
      if (mRes.ok) {
        const mf = await mRes.json();
        if (Array.isArray(mf?.shards) && mf.shards.length) shards = mf.shards;
      }
    } catch {}
    const results = await Promise.all(shards.map(async f => {
      try {
        const r = await fetch('./data/' + f + '?v=143', { cache: 'no-store' });
        return r.ok ? await r.json() : null;
      } catch { return null; }
    }));
    let loaded = 0;
    for (const map of results) {
      if (map && typeof map === 'object') { mergeCardMap(map); loaded += Object.keys(map).length; }
    }
    buildCardIndex();
    return loaded;
  } catch { return 0; }
}

export const S = {
  K: 'ptcg_v11_save',
  d: null,
  load() {
    try {
      const r = localStorage.getItem(this.K) || localStorage.getItem('ptcg_v8_save');
      if (r) {
        this.d = JSON.parse(r); migrateSave(this.d);
        this.d.art ||= {};
        this.d.hist ||= [];
        this.d.deckMeta ||= {};
        this.syncPresets(this.d);
        return;
      }
    } catch (_) {}
    this.d = { user: null, thm: 'vibrant', mode: null, w: 0, l: 0, actDk: 'd_gh', art: {}, hist: [], deckMeta: {}, decks: structuredClone(PRESETS) };
  },
  syncPresets(d = this.d) {
    if (!d || !Array.isArray(d.decks)) return false;
    let dirty = false;
    const seen = new Set();
    d.decks = d.decks.filter(x => x && x.id && !seen.has(x.id) && seen.add(x.id));
    PRESETS.forEach(pr => {
      const ex = d.decks.find(x => x.id === pr.id);
      if (!ex) {
        d.decks.unshift(structuredClone(pr));
        dirty = true;
      } else {
        const curTot = Object.values(ex.c || {}).reduce((a, b) => a + b, 0);
        const prTot = Object.values(pr.c || {}).reduce((a, b) => a + b, 0);
        if (curTot !== 60 && prTot === 60) {
          ex.n = pr.n;
          ex.c = structuredClone(pr.c);
          dirty = true;
        }
      }
    });
    return dirty;
  },
  save() {
    try { localStorage.setItem(this.K, JSON.stringify(this.d)); } catch (_) {}
  },
  wr: (w, l) => (w + l ? ((w / (w + l)) * 100).toFixed(1) + '%' : '0.0%'),
  val(dk) { return validateDeck(dk, DB); }
};


/* ptcg-mobile-art-helpers */
export const toLowArt = u => {
  const s = String(u || '');
  return /^https:\/\/assets\.tcgdex\.net\/[^?#]+\/high\.(webp|png|jpg)(\?[^#]*)?$/i.test(s)
    ? s.replace(/\/high\.(webp|png|jpg)(\?[^#]*)?$/i, '/low.$1$2')
    : s;
};
export const toHighArt = u => {
  const s = String(u || '');
  return /^https:\/\/assets\.tcgdex\.net\/[^?#]+\/low\.(webp|png|jpg)(\?[^#]*)?$/i.test(s)
    ? s.replace(/\/low\.(webp|png|jpg)(\?[^#]*)?$/i, '/high.$1$2')
    : s;
};
export const isCorsArt = u => {
  const s = String(u || '');
  if (!s || /^(data|blob):/i.test(s)) return false;
  if (/^assets\/arts\//i.test(s)) return true;
  try {
    const h = new URL(s, location.href);
    return h.origin === location.origin || ['assets.tcgdex.net', 'raw.githubusercontent.com', 'images.pokemontcg.io'].includes(h.hostname);
  } catch (_) { return false; }
};
export const corsAttr = u => isCorsArt(u) ? 'crossorigin="anonymous"' : '';
export const makeArtFbSvg = c => {
  const col = { fire: '#ef4444', psychic: '#a855f7', lightning: '#eab308', grass: '#22c55e', water: '#0ea5e9', colorless: '#64748b' }[c?.type] || '#334155';
  const nm = String(c?.n || '卡牌').replace(/[<>&"']/g, '').slice(0, 12);
  const hp = c?.hp ? 'HP ' + String(c.hp).replace(/[<>&"']/g, '') : (c?.cat === 'energy' ? '能量' : '訓練家');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350"><rect width="250" height="350" rx="18" fill="#0b1528" stroke="' + col + '" stroke-width="10"/><rect x="18" y="18" width="214" height="314" rx="12" fill="#13223f" stroke="rgba(255,255,255,.2)"/><text x="125" y="155" fill="#f8fafc" font-size="24" font-weight="900" text-anchor="middle" font-family="sans-serif">' + nm + '</text><text x="125" y="200" fill="' + col + '" font-size="20" font-weight="800" text-anchor="middle" font-family="sans-serif">' + hp + '</text></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
};
export const preloadDeckArts = (cards, onProg, maxMs = 4500) => {
  const uniq = new Map();
  for (const c of cards || []) {
    if (!c) continue;
    const raw = safeUrl(S?.d?.art?.[c.id]?.url) || safeUrl(c.artUrl);
    if (!raw) continue;
    const lo = toLowArt(raw);
    if (!uniq.has(lo)) uniq.set(lo, { lo, hi: toHighArt(raw), dex: Number(c.dex) > 0 ? Math.floor(Number(c.dex)) : 0 });
  }
  const list = [...uniq.values()];
  if (!list.length) return Promise.resolve({ ok: 0, total: 0 });
  let idx = 0, done = 0, ok = 0, settled = false;
  const loadOne = (url, tMs = 3000) => new Promise(res => {
    const img = new Image();
    img.decoding = 'async';
    if (isCorsArt(url)) img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    let fin = false;
    const end = v => { if (fin) return; fin = true; clearTimeout(tm); res(v); };
    const tm = setTimeout(() => { img.src = ''; end(false); }, tMs);
    img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).finally(() => end(true)); };
    img.onerror = () => end(false);
    img.src = url;
  });
  const work = async () => {
    while (idx < list.length && !settled) {
      const it = list[idx++];
      let got = await loadOne(it.lo, 2800);
      if (!got && !settled) { await new Promise(r => setTimeout(r, 450)); got = await loadOne(it.lo, 2800); }
      if (!got && it.hi !== it.lo && !settled) got = await loadOne(it.hi, 3000);
      if (!got && it.dex && !settled) got = await loadOne('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/' + it.dex + '.png', 2800);
      if (got) ok++;
      done++;
      try { onProg?.(done, list.length); } catch (_) {}
    }
  };
  const workers = Array.from({ length: Math.min(4, list.length) }, () => work());
  return new Promise(res => {
    const cap = setTimeout(() => { settled = true; res({ ok, total: list.length }); }, maxMs);
    Promise.all(workers).finally(() => { clearTimeout(cap); if (!settled) { settled = true; res({ ok, total: list.length }); } });
  });
};

export const fairCoin = () => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] & 1) === 1; } catch (_) { return Math.random() < 0.5; } };

export function migrateSave(d) {
  if (!d || typeof d !== 'object') return d;
  if (!Array.isArray(d.decks)) d.decks = [];
  if (!Array.isArray(d.hist)) d.hist = [];
  if (typeof d.w !== 'number') d.w = 0;
  if (typeof d.l !== 'number') d.l = 0;
  if (!d.schemaVer || d.schemaVer < 2) d.schemaVer = 2;
  return d;
}
