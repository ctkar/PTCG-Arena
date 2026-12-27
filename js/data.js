export const $ = id => document.getElementById(id);
export const qAll = s => document.querySelectorAll(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
export const safeUrl = u => {
  u = String(u || '').trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (/^assets\/arts\/[A-Za-z0-9_./-]+\.webp$/i.test(u)) return u;
  return '';
};

export const ECN = { fire: '火', lightning: '雷', psychic: '超', grass: '草', water: '水', colorless: '無' };
export const SUB = { supporter: '支援者 1/回', item: '物品', tool: '道具', stadium: '競技場 1/回' };
export const ORB_COL = { fire: '#ef4444', psychic: '#a855f7', lightning: '#eab308', grass: '#22c55e', water: '#0ea5e9', colorless: '#cbd5e1' };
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
export const isRot = e => 'ABCDEF'.includes(e);

export const DB = {};
[
  ['dreepy', 885, '多龍梅西亞', 0, '', 'dragapult', 0, 'psychic', 70, 'H', 'psychic', 1, [['小咬', ['psychic'], 20, '基礎超能攻擊']]],
  ['drakloak', 886, '多龍奇', 1, '多龍梅西亞', 'dragapult', 0, 'psychic', 90, 'H', 'psychic', 1, [['龍頭衝撞', ['fire', 'psychic'], 70, '雙屬性衝撞']]],
  ['dragapult', 887, '多龍巴魯托 ex', 2, '多龍奇', 'dragapult', 1, 'psychic', 320, 'H', 'psychic', 1, [['噴射頭錘', ['colorless'], 70, '1 能快攻'], ['幻影俯衝', ['fire', 'psychic'], 200, '自由分配 60 點後場傷害', { spread: 60 }]]],
  ['charmander', 4, '小火龍', 0, '', 'charizard', 0, 'fire', 70, 'G', 'lightning', 1, [['火苗', ['fire'], 20, '基礎火焰攻擊'], ['高溫衝撞', ['fire', 'colorless'], 30, '自身受 10 點反傷', { rec: 10 }]]],
  ['charmeleon', 5, '火恐龍', 1, '小火龍', 'charizard', 0, 'fire', 100, 'G', 'lightning', 2, [['火焰爪', ['fire', 'fire'], 60, '高溫利爪'], ['高溫衝撞', ['fire', 'fire', 'colorless'], 70, '自身受 20 點反傷', { rec: 20 }]]],
  ['charizard', 6, '噴火龍 ex', 2, '火恐龍', 'charizard', 1, 'fire', 330, 'G', 'lightning', 2, [['燃燒黑暗', ['fire', 'fire'], 180, '對手每拿 1 獎賞 +30', { ps: 30 }]], 'infernal', '特性【煉獄支配】：進化時從牌庫填附 2 張火能量並洗牌'],
  ['moltres', 146, '火焰鳥', 0, '', '', 0, 'fire', 120, 'G', 'lightning', 1, [['烈焰俯衝', ['fire', 'colorless'], 120, '選擇棄置 1 張能量', { disE: 1 }], ['紅蓮風暴', ['fire', 'fire', 'colorless'], 220, '反傷 30 並棄置 2 張能量', { rec: 30, disE: 2 }]]],
  ['miraidon', 1008, '密勒頓 ex', 0, '', '', 1, 'lightning', 220, 'G', 'psychic', 1, [['光子爆裂', ['lightning', 'lightning', 'colorless'], 220, '雷屬性高傷重擊']], undefined, '特性【聯合隊伍】：每回合 1 次，從牌庫搜尋最多 2 隻基礎雷屬性寶可夢放置到備戰區並洗牌', 'tandem'],
  ['pikachu', 25, '皮卡丘 ex', 0, '', '', 1, 'lightning', 200, 'G', 'psychic', 1, [['電光一閃', ['lightning'], 40, '1 能快攻'], ['雷電狂潮', ['lightning', 'lightning', 'colorless'], 200, '選擇棄置 2 張能量', { disE: 2 }]], undefined, '特性【堅定之心】：滿 HP 時若因對手招式傷害氣絕，改為保留 10 HP 不氣絕'],
  ['zapdos', 145, '閃電鳥', 0, '', '', 0, 'lightning', 120, 'G', 'psychic', 1, [['電光奔襲', ['lightning', 'colorless'], 90, '自身受到 10 點傷害', { rec: 10 }], ['多重雷電', ['lightning', 'lightning', 'colorless'], 120, '將 9 個傷害指示物自由放置於對手備戰寶可夢', { spread: 90 }]], undefined, '特性【浮電】：若身上附有雷能量，撤退費用變為 0'],
  ['mareep', 179, '咩利羊', 0, '', '', 0, 'lightning', 60, 'G', 'psychic', 1, [['麻痺電擊', ['lightning'], 20, '令對手戰鬥寶可夢麻痺', { cond: 'paralyzed' }], ['電球', ['lightning', 'colorless'], 40, '雙能雷擊']]],
  ['gardevoir', 282, '沙奈朵 ex', 0, '', '', 1, 'psychic', 310, 'G', 'psychic', 2, [['奇蹟力量', ['psychic', 'psychic', 'colorless'], 190, '回復自身所有異常狀態']], undefined, '特性【精神擁抱】：每回合任意次數，從棄牌堆填附 1 張基本超能量至我方超屬性寶可夢，並放置 20 點傷害', 'embrace'],
  ['mewtwo_gx', 150, '超夢 GX', 0, '', '', 1, 'psychic', 190, 'A', 'psychic', 2, [['念力爆破', ['psychic', 'psychic', 'colorless'], 200, '選擇棄置 1 張能量', { disE: 1 }]]]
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
  ['e_psy', '基本超能量', 'energy', 'psychic', 'G', '提供 1 超能量（每回合限填 1 張）。']
].forEach(r => {
  DB[r[0]] = { id: r[0], n: r[1], cat: r[2], sub: r[2] === 'trainer' ? r[3] : null, type: r[2] === 'energy' ? r[3] : null, era: r[4], desc: r[5], tags: r[6] || [] };
});

export const PRESETS = [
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

export async function loadExternalCards() {
  try {
    const res = await fetch('./data/cards_G.json?v=17', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      mergeCardMap(json);
    }
  } catch (_) {}
  Object.values(DB).forEach(c => {
    if ((c.cat === 'pokemon' || c.cat === 'energy') && /pokemontcg\.io/i.test(c.artUrl || '')) delete c.artUrl;
  });
  if (S.d?.art) {
    Object.keys(S.d.art).forEach(k => {
      if (/pokemontcg\.io\/sve\//i.test(S.d.art[k]?.url || '')) delete S.d.art[k];
    });
  }
  return DB;
}

export const S = {
  K: 'ptcg_v11_save',
  d: null,
  load() {
    try {
      const r = localStorage.getItem(this.K) || localStorage.getItem('ptcg_v8_save');
      if (r) {
        this.d = JSON.parse(r);
        this.d.art ||= {};
        this.d.hist ||= [];
        return;
      }
    } catch (_) {}
    this.d = { user: null, thm: 'vibrant', mode: null, w: 0, l: 0, actDk: 'd_gh', art: {}, hist: [], decks: structuredClone(PRESETS) };
  },
  save() {
    try { localStorage.setItem(this.K, JSON.stringify(this.d)); } catch (_) {}
  },
  wr: (w, l) => (w + l ? ((w / (w + l)) * 100).toFixed(1) + '%' : '0.0%'),
  val(dk) {
    let t = 0, b = 0, rs = new Set();
    Object.entries(dk.c).forEach(([id, q]) => {
      const c = DB[id];
      if (!c) return;
      t += q;
      if (c.cat === 'pokemon' && c.st === 0) b += q;
      if (isRot(c.era)) rs.add(c.era);
    });
    return { t, b, ok: t === 60 && b >= 1, rot: rs.size > 0, eras: [...rs].sort() };
  }
};
