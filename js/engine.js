import { $, DB, S, getTag, fairCoin } from './data.js?v=144';
import { getCardRule, solveEnergyCost, getAuraModifiers, solveDamage , calcAura } from './tags.js?v=144';
import { Arena3D } from './arena3d.js?v=144';
import { FX } from './fx.js?v=144';
import { Net } from './net.js?v=144';
import { Bus } from './bus.js?v=144';
import { canPhaseAct, phaseBlockMsg, condBlockMsg, isCondBlocked, clearCondOn, runBetweenTurnConditions } from './fsm.js?v=144';
import { makeCardFilter, pullFromPool, searchZone, execTagCard } from './effects.js?v=144';
import { emitMonDiscard, emitEnergyDiscard, emitHandDiscard, snapshotBoardState, emitPvpBoardDiff } from './card-motion.js?v=144';
import { MAX_TURN_SEC, otherRole, canCallCoin, canChooseFirst, canConfirmSetup, canExtendTimer, nextTurnEndsAt, computeRemainingSeconds, extendTurnEndsAt } from './pvp-perms.js?v=144';

let V = null;
export const bindView = view => { V = view; };

export const Clock = {
  t: null, a: null,
  clear() { clearInterval(this.t); clearInterval(this.a); this.t = this.a = null; },
  turn(fn) { clearInterval(this.t); this.t = setInterval(fn, 1000); },
  aux(fn) { clearInterval(this.a); this.a = setInterval(fn, 1000); }
};

/* ================= ENGINE (Pure Rules + 60-Card Conservation + 3-Tier Local AI) ================= */
export const E = {
  G: null,
  busy: false,
  _busyTimer: null,
  _pvpRole: null,
  _spectating: false,
  _specCode: null,
  _specPov: 'orbit',
  _specData: null,
  onAction: null, // Optional PvP broadcast hook set by net.js
  setBusy(v) {
    clearTimeout(this._busyTimer);
    this._busyTimer = null;
    this.busy = !!v;
    if (this.busy) {
      const guard = () => {
        const m = $('modal');
        if (this._spectating || (m?.classList.contains('open') && m.dataset.lk === '1') || V?.boardSel || (this.G?.mode === 'pvp' && this.G.pendingPromote && this.G.pendingPromote !== this._pvpRole)) {
          this._busyTimer = setTimeout(guard, 2000);
          return;
        }
        this.busy = false;
        this._busyTimer = null;
        V?.render?.();
      };
      this._busyTimer = setTimeout(guard, 4000);
    }
  },
  wait: ms => new Promise(r => setTimeout(r, ms)),
  _rng(seed) {
    let s = Math.floor((Number(seed) || 0.123456) * 0x100000000) >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  shuf(a, rand = Math.random) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },
  exp(dk, rand = Math.random) {
    const a = [];
    let u = 1;
    Object.entries(dk.c).forEach(([id, q]) => {
      for (let i = 0; i < q; i++) a.push({ u: id + '_' + u++, id });
    });
    return this.shuf(a, rand);
  },
  mon: (o, t) => ({ u: o.u, id: o.id, stack: [o], en: [], tool: null, dmg: 0, cond: null, t }),
  enTypes: m => m.en.map(e => DB[e.id]?.type || 'colorless'),
  prizeVal(c) {
    return getCardRule(c).prize;
  },
  mHp: m => {
    const base = DB[m.id]?.hp || 0;
    const tool = m.tool ? DB[m.tool.id] : null;
    const bonus = tool ? Number(getTag(tool, 'hp_bonus') || (tool.id === 'charm' ? 50 : 0)) : 0;
    return base + (DB[m.id]?.cat === 'pokemon' && DB[m.id]?.st === 0 ? bonus : 0);
  },
  dmgBonus(att, side = null) {
    const tool = att?.tool ? DB[att.tool.id] : null;
    if (!tool) return 0;
    const lockTool = Boolean(this.G && calcAura(this.G, DB).lockTool);
    let bonus = lockTool ? 0 : Number(getTag(tool, 'dmg_bonus') || (tool.id === 'belt' ? 30 : 0));
    const defDmg = lockTool ? 0 : Number(getTag(tool, 'defiance_dmg') || 0);
    if (defDmg && this.G) {
      const s = side || (this.G.a?.act === att ? 'a' : 'p');
      const opp = s === 'p' ? 'a' : 'p';
      if (this.G[s]?.prz?.length > this.G[opp]?.prz?.length) bonus += defDmg;
    }
    return bonus;
  },
  _isBasicE(o) {
    const c = DB[o?.id];
    return Boolean(c && c.cat === 'energy' && (c.sub === 'basicE' || String(c.id || '').startsWith('e_') || /基本/.test(c.n || '')));
  },
  _isTeraMon(mObj) {
    const mc = DB[mObj?.id];
    return Boolean(mc?.traits?.includes?.('tera') || /太晶/.test(mc?.ab?.n || '') || /太晶/.test(mc?.ab?.desc || ''));
  },
  _hasTera(s) {
    return this.mons(s).some(x => this._isTeraMon(x.m));
  },
  _getAtks(m) {
    if (!m) return [];
    const base = DB[m.id]?.atks || [];
    const tool = m.tool ? DB[m.tool.id] : null;
    const lockTool = Boolean(this.G && calcAura(this.G, DB).lockTool);
    if (!lockTool && tool?.grantedAtk) return [...base, tool.grantedAtk];
    return base;
  },
  _pickAtkChoice(atks, title) {
    if (typeof document === 'undefined' || !document.body) return Promise.resolve(0);
    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,.78);display:flex;align-items:center;justify-content:center;padding:16px';
      const box = document.createElement('div');
      box.style.cssText = 'background:#0f172a;border:1px solid rgba(148,163,184,.35);border-radius:12px;padding:14px;max-width:340px;width:100%;color:#f8fafc';
      const hd = document.createElement('div');
      hd.style.cssText = 'font-weight:700;font-size:13px;margin-bottom:10px';
      hd.textContent = title;
      box.appendChild(hd);
      const close = v => { ov.remove(); resolve(v); };
      atks.forEach((a, idx) => {
        const btn = document.createElement('button');
        btn.className = 'btn';
        btn.style.cssText = 'width:100%;margin-bottom:6px;text-align:left;justify-content:space-between';
        btn.textContent = a.n + (a.d ? (' (' + a.d + ')') : '');
        btn.onclick = () => close(idx);
        box.appendChild(btn);
      });
      const can = document.createElement('button');
      can.className = 'btn';
      can.style.cssText = 'width:100%;margin-top:4px;opacity:.8';
      can.textContent = '取消';
      can.onclick = () => close(-1);
      box.appendChild(can);
      ov.appendChild(box);
      document.body.appendChild(ov);
    });
  },
  _confirmOpt(msg, yesLbl = '確認', noLbl = '跳過') {
    if (typeof document === 'undefined' || !document.body) return Promise.resolve(true);
    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,.78);display:flex;align-items:center;justify-content:center;padding:16px';
      const box = document.createElement('div');
      box.style.cssText = 'background:#0f172a;border:1px solid rgba(148,163,184,.35);border-radius:12px;padding:14px;max-width:300px;width:100%;color:#f8fafc';
      const hd = document.createElement('div');
      hd.style.cssText = 'font-weight:700;font-size:13px;margin-bottom:12px';
      hd.textContent = msg;
      box.appendChild(hd);
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px';
      const close = v => { ov.remove(); resolve(v); };
      const yb = document.createElement('button'); yb.className = 'btn btn-p'; yb.textContent = yesLbl; yb.onclick = () => close(true);
      const nb = document.createElement('button'); nb.className = 'btn'; nb.textContent = noLbl; nb.onclick = () => close(false);
      row.appendChild(nb); row.appendChild(yb); box.appendChild(row); ov.appendChild(box); document.body.appendChild(ov);
    });
  },
  elecBonus(s, att) {
    const c = att && DB[att.id];
    if (!c || c.st !== 0 || c.type !== 'lightning' || c.id === 'zapdos') return 0;
    return this.mons(s).filter(x => x.m.id === 'zapdos').length * 10;
  },
  mons(s) {
    const o = [];
    if (this.G[s].act) o.push({ m: this.G[s].act, k: s + '-act' });
    this.G[s].ben.forEach((m, i) => { if (m) o.push({ m, k: `${s}-ben-${i}` }); });
    return o;
  },
  benOcc(s) { return this.G[s].ben.map((m, i) => (m ? { m, i } : null)).filter(Boolean); },
  /* v133-bench-order-lr-tb */
  benFree(s) {
    const b = this.G?.[s]?.ben || [], mx = this.getBenchMax(s);
    const ord = mx > 5 ? [0, 1, 3, 4, 5, 2, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
    const r = [];
    for (const i of ord) if (i < Math.min(mx, b.length) && !b[i]) r.push(s + '-ben-' + i);
    return r;
  },
  byKey(k) { const [s, p, i] = k.split('-'); return p === 'act' ? this.G[s].act : this.G[s].ben[+i]; },
  canEvo(m) { return this.G.t > 2 && m.t < this.G.t; },
  canCandyStage2(idx) {
    const g = this.G, o = g?.p?.hand?.[idx], c = o && DB[o.id];
    if (!g || g.ph !== 'main' || this.busy || g.candy || g.t <= 2 || !c || c.cat !== 'pokemon' || c.st !== 2 || !c.chain) return false;
    if (!g.p.hand.some(h => h.id === 'rare_candy' || getTag(DB[h.id], 'rare_candy'))) return false;
    return this.mons('p').some(x => this.canEvo(x.m) && DB[x.m.id]?.cat === 'pokemon' && DB[x.m.id]?.st === 0 && DB[x.m.id]?.chain === c.chain);
  },
  takeDeck(dk, uids, filterFn) {
    if (!Array.isArray(uids)) return [];
    return uids.reduce((acc, u) => {
      const i = dk.findIndex(x => x.u === u);
      if (i >= 0 && (!filterFn || filterFn(dk[i]))) acc.push(dk.splice(i, 1)[0]);
      return acc;
    }, []);
  },
  searchDeck(opts) {
    if (opts?.side === 'a') { Arena3D.sfx?.('oppSearchHand'); (Arena3D._sched ? Arena3D._sched(() => Arena3D.sfx?.('deckShuffle'), 420) : setTimeout(() => Arena3D.sfx?.('deckShuffle'), 420)); }
    else { Arena3D.sfx?.('deckOpen'); }
    return searchZone({ E: this, V, DB, FX }, opts);
  },
  _phMsg(g, act, action = 'play') {
    return phaseBlockMsg(g, action, act);
  },
  whyNoAbility(k) {
    const g = this.G, m = g && k?.startsWith('p-') ? this.byKey(k) : null, c = m && DB[m.id];
    if (!g || !c?.abAct) return '此寶可夢沒有主動特性';
    if (g.ph !== 'main') return this._phMsg(g, '發動特性');
    if (this.busy) return '操作進行中，請稍候';
    if (calcAura(g, DB).lockAbility) return '受競技場效果影響，特性目前被封鎖';
    if (c.abAct === 'tandem') {
      if (m.abUsed) return '此寶可夢本回合已發動過【聯合隊伍】';
      if (!this.benFree('p').length) return '備戰區已滿，無法發動【聯合隊伍】';
      if (!g.p.dk.length) return '牌庫已空，無法發動【聯合隊伍】';
      return '';
    }
    if (c.abAct === 'recon') {
      if (m.abUsed) return '此多龍奇本回合已發動過【偵查指令】';
      if (!g.p.dk.length) return '牌庫已空，無法發動【偵查指令】';
      return '';
    }
    if (c.abAct === 'teal_dance') {
      if (m.abUsed) return '此厄鬼椪本回合已發動過【碧綠之舞】';
      if (!g.p.hand.some(x => DB[x.id]?.cat === 'energy' && DB[x.id]?.type === 'grass')) return '手牌沒有基本草能量可填附';
      return '';
    }
    if (c.abAct === 'concealed_cards') {
      if (m.abUsed) return '本回合已發動過【隱藏牌】';
      if (!g.p.hand.some(x => DB[x.id]?.cat === 'energy')) return '手牌沒有可丟棄的能量卡';
      if (!g.p.dk.length) return '牌庫已空，無法發動【隱藏牌】';
      return '';
    }
    if (c.abAct === 'flip_the_script') {
      if (g.q.flipUsed) return '本回合已發動過【扭轉乾坤】';
      if (!(g.pKoTurn && g.pKoTurn === g.t - 1)) return '上個對手回合沒有我方寶可夢昏厥';
      if (!g.p.dk.length) return '牌庫已空，無法發動【扭轉乾坤】';
      return '';
    }
    if (c.abAct === 'squawk_and_seize') {
      if (g.t > 2) return '【裝酷重抽】僅限自己最初回合使用';
      if (g.q.squawkUsed) return '本回合已發動過【裝酷重抽】';
      if (!g.p.dk.length) return '牌庫已空，無法發動【裝酷重抽】';
      return '';
    }
    if (c.abAct === 'embrace') {
      if (!g.p.dis.some(x => x.id === 'e_psy')) return '棄牌堆沒有基本超能量';
      if (!this.mons('p').some(x => DB[x.m.id]?.type === 'psychic' && (this.mHp(x.m) - x.m.dmg) > 20)) return '沒有可承受 20 傷害的超屬性寶可夢';
      return '';
    }
    if (c.abAct === 'happy_switch') {
      if (m.abUsed) return '此寶可夢本回合已發動過【幸福切換】';
      if (this.mons('p').length < 2) return '場上須有至少 2 隻我方寶可夢才可轉移能量';
      if (!this.mons('p').some(x => x.m.en.some(e => this._isBasicE(e)))) return '場上沒有可轉移的基本能量';
      return '';
    }
    if (c.abAct === 'adrena_brain') {
      if (m.abUsed) return '此寶可夢本回合已發動過【腎上腺腦力】';
      if (!m.en.some(e => DB[e.id]?.type === 'dark')) return '【願增猿】身上須附有惡能量才可發動';
      if (!this.mons('p').some(x => x.m.dmg >= 10)) return '我方場上沒有受傷的寶可夢';
      if (!this.mons('a').length) return '對手場上沒有可放置傷害指示物的寶可夢';
      return '';
    }
    if (c.abAct === 'restart') {
      if (m.abUsed) return '此寶可夢本回合已發動過【重啟】';
      if (g.p.hand.length >= 3) return '手牌已滿 3 張，無法發動【重啟】';
      if (!g.p.dk.length) return '牌庫已空，無法發動【重啟】';
      return '';
    }
    return '';
  },
  canUseAbility(k) { return !this.whyNoAbility(k); },
  async useAbility(k) {
    const rsn = this.whyNoAbility(k);
    if (rsn) { V.toast(rsn); FX.shake(V.slotEl(k)); return; }
    const g = this.G, m = this.byKey(k), c = DB[m.id];
    this.setBusy(true); g.candy = null; V.swapMode = null;
    try {
      if (c.abAct === 'tandem') {
        const res = await this.searchDeck({
          title: '聯合隊伍：最多選 2 隻基礎雷屬性寶可夢放上備戰區',
          filter: 'basic_lightning', max: Math.min(2, this.benFree('p').length), min: 0, cancel: 1,
          dest: 'bench', tag: 'ab', label: '聯合隊伍', emptyLog: '聯合隊伍：已重洗牌庫', bonus: true
        });
        if (!res.cancelled) { m.abUsed = true; V.render(); this.syncPvpState(); }
      } else if (c.abAct === 'recon') {
        const res = await this.searchDeck({
          from: 'top', topN: 2, restTo: 'bottom', shuffle: false,
          title: '偵查指令：選 1 張加入手牌（另 1 張放回牌庫底）',
          max: 1, min: 1, dest: 'hand', tag: 'ab', label: '偵查指令', bonus: true
        });
        if (!res.cancelled) { m.abUsed = true; this.syncPvpState(); }
      } else if (c.abAct === 'teal_dance') {
        const hi = g.p.hand.findIndex(x => DB[x.id]?.cat === 'energy' && DB[x.id]?.type === 'grass');
        if (hi >= 0) {
          const eObj = g.p.hand.splice(hi, 1)[0];
          V.render();
          await FX.tuckCard({ x: innerWidth * 0.45, y: innerHeight - 60 }, V.slotEl(k), DB[eObj.id]);
          m.en.push(eObj);
          m.abUsed = true;
          this.bonus();
          let drew = 0;
          if (g.p.dk.length) {
            const dCard = g.p.dk.shift();
            g.p.hand.push(dCard);
            V._flying.add(dCard.u);
            drew = 1;
          }
          this.log(`碧綠之舞：從手牌填附基本草能量至「${c.n}」${drew ? '並抽 1 張牌' : ''}`, 'p');
          V.render();
          if (drew) V.flyNewHand(1, V.pileEl('p'), 0);
          this.syncPvpState();
        }
      } else if (c.abAct === 'concealed_cards') {
        const ens = g.p.hand.map((o, i) => ({ o, val: i, sub: '手牌' })).filter(x => DB[x.o.id]?.cat === 'energy');
        const pick = ens.length === 1 ? [ens[0].val] : await V.pickMulti({ title: '隱藏牌：選擇丟棄 1 張能量卡並抽 2 張', items: ens, min: 1, max: 1, cancel: 1 });
        if (pick?.length) {
          const eo = g.p.hand.splice(pick[0], 1)[0];
          emitHandDiscard(globalThis.__A3D__, DB, { side: 'p', cards: [eo] });
          g.p.dis.push(eo); m.abUsed = true; this.bonus();
          this.draw('p', 2, 1);
          this.log(`隱藏牌：丟棄「${DB[eo.id]?.n || '能量'}」並抽 2 張卡`, 'p');
          V.render(); this.syncPvpState();
        }
      } else if (c.abAct === 'flip_the_script') {
        g.q.flipUsed = 1; m.abUsed = true; this.bonus();
        this.draw('p', 3, 1);
        this.log('扭轉乾坤：從牌庫抽出 3 張卡', 'p');
        V.render(); this.syncPvpState();
      } else if (c.abAct === 'squawk_and_seize') {
        g.q.squawkUsed = 1; m.abUsed = true; this.bonus();
        const dropped = g.p.hand.length;
        const _dd = this.fxDiscardHand('p', dropped, 'discard');
        g.p.dis.push(...g.p.hand); g.p.hand = [];
        this.draw('p', 6, _dd);
        this.log(`裝酷重抽：丟棄全部 ${dropped} 張手牌並抽 6 張卡`, 'p');
        V.render(); this.syncPvpState();
      } else if (c.abAct === 'embrace') {
        const tgs = this.mons('p').filter(x => DB[x.m.id]?.type === 'psychic' && (this.mHp(x.m) - x.m.dmg) > 20);
        const tk = tgs.length === 1 ? tgs[0].k : await V.boardPick({ title: '精神擁抱：直接點擊我方超屬性寶可夢填超能 (-20 HP)', keys: tgs.map(x => x.k) });
        if (tk) {
          const ei = g.p.dis.findIndex(x => x.id === 'e_psy'), tm = this.byKey(tk);
          if (ei >= 0 && tm) {
            const _eo = g.p.dis.splice(ei, 1)[0]; tm.en.push(_eo); tm.dmg += 20; this.bonus(); window.__A3D__?.fxPileTransfer?.({ from: 'discard', to: tk, side: 'p', card: DB[_eo.id], isEnergy: true, dur: 420 });
            FX.slap(V.slotEl(tk), '#c084fc'); FX.pop(V.slotEl(tk), '-20', 'weak');
            this.log(`精神擁抱：填附超能至「${DB[tm.id].n}」(-20)`, 'p');
            V.render(); this.syncPvpState();
          }
        }
      } else if (c.abAct === 'happy_switch') {
        const srcKeys = this.mons('p').filter(x => x.m.en.some(e => this._isBasicE(e))).map(x => x.k);
        const srcK = srcKeys.length === 1 ? srcKeys[0] : await V.boardPick({ title: '幸福切換：點擊要移走基本能量的我方寶可夢', keys: srcKeys, cancel: 1 });
        if (srcK) {
          const srcM = this.byKey(srcK);
          const eItems = srcM.en.map((eo, i) => ({ o: eo, val: i, sub: DB[eo.id]?.n || '' })).filter(x => this._isBasicE(x.o));
          let ei = eItems.length ? eItems[0].val : -1;
          if (new Set(eItems.map(x => x.o.id)).size > 1) {
            const pk = await V.pick({ title: '幸福切換：選擇要轉移的基本能量', items: eItems, need: 1, cancel: 1, tag: 'en' });
            ei = (pk && pk.length) ? pk[0] : -1;
          }
          if (ei >= 0) {
            const dstKeys = this.mons('p').filter(x => x.k !== srcK).map(x => x.k);
            const dstK = dstKeys.length === 1 ? dstKeys[0] : await V.boardPick({ title: '幸福切換：點擊接收能量的我方其他寶可夢', keys: dstKeys, cancel: 1 });
            if (dstK) {
              const dstM = this.byKey(dstK);
              const eo = srcM.en.splice(ei, 1)[0];
              if (eo && dstM) {
                dstM.en.push(eo); m.abUsed = true; this.bonus();
                window.__A3D__?.fxPileTransfer?.({ from: srcK, to: dstK, side: 'p', card: DB[eo.id], isEnergy: true, dur: 380 });
                this.log('幸福切換：' + (DB[eo.id]?.n || '') + ' 由「' + (DB[srcM.id]?.n || '') + '」轉至「' + (DB[dstM.id]?.n || '') + '」', 'p');
                V.render(); this.syncPvpState();
              }
            }
          }
        }
      } else if (c.abAct === 'adrena_brain') {
        const srcKeys = this.mons('p').filter(x => x.m.dmg >= 10).map(x => x.k);
        const srcK = srcKeys.length === 1 ? srcKeys[0] : await V.boardPick({ title: '腎上腺腦力：點擊要移走傷害的我方寶可夢', keys: srcKeys, cancel: 1 });
        if (srcK) {
          const oppKeys = this.mons('a').map(x => x.k);
          const oppK = oppKeys.length === 1 ? oppKeys[0] : await V.boardPick({ title: '腎上腺腦力：點擊要放置傷害的對手寶可夢', keys: oppKeys, cancel: 1 });
          if (oppK) {
            const srcM = this.byKey(srcK), oppM = this.byKey(oppK);
            const amt = Math.min(30, Math.floor((srcM?.dmg || 0) / 10) * 10);
            if (srcM && oppM && amt >= 10) {
              srcM.dmg = Math.max(0, srcM.dmg - amt); oppM.dmg += amt; m.abUsed = true; this.bonus();
              FX.pop(V.slotEl(srcK), '+' + amt, 'heal'); FX.pop(V.slotEl(oppK), '-' + amt, 'weak');
              this.log('腎上腺腦力：移動 ' + amt + ' 傷害由「' + (DB[srcM.id]?.n || '') + '」至敵方「' + (DB[oppM.id]?.n || '') + '」', 'p');
              V.render(); await this.checkKO(); this.syncPvpState();
            }
          }
        }
      } else if (c.abAct === 'restart') {
        const need = Math.max(0, 3 - g.p.hand.length);
        m.abUsed = true; this.bonus();
        this.draw('p', need, 1);
        this.log('重啟：抽 ' + need + ' 張卡（補至手牌 3 張）', 'p');
        V.render(); this.syncPvpState();
      }
    } finally { this.setBusy(false); V.render(); }
  },
  getAura() { return calcAura(this.G, DB); },
  getBenchMax(side) { return calcAura(this.G, DB).benchMax(side); },
  async enforceLimits() {
    const g = this.G;
    if (!g || g.ph === 'over') return;
    const order = g.cur === 'a' ? ['a', 'p'] : ['p', 'a'];
    for (const s of order) {
      const mx = this.getBenchMax(s), me = g[s];
      if (!me?.ben) continue;
      while (me.ben.length < 8) me.ben.push(null);
      const occ = [];
      me.ben.forEach((m, i) => { if (m) occ.push({ m, i }); });
      const excess = occ.length - mx;
      if (excess <= 0) continue;
      let dropIdxs = [];
      if (s === 'p') {
        const items = occ.map(x => ({ o: x.m.stack[x.m.stack.length - 1] || { id: x.m.id, u: x.m.u }, val: x.i }));
        const picks = await V.pick({ title: `備戰區上限縮減至 ${mx} 隻：請選擇 ${excess} 隻寶可夢丟棄（不計昏厥）`, items, need: excess, cancel: 0, tag: 'limit' });
        dropIdxs = Array.isArray(picks) && picks.length === excess ? picks : occ.slice(-excess).map(x => x.i);
      } else {
        dropIdxs = [...occ].sort((x, y) => ((x.m.en?.length || 0) * 100 + this.mHp(x.m)) - ((y.m.en?.length || 0) * 100 + this.mHp(y.m))).slice(0, excess).map(x => x.i);
      }
      const names = [];
      for (const bi of dropIdxs) {
        const m = me.ben[bi];
        if (!m) continue;
        names.push(DB[m.id]?.n || m.id);
        emitMonDiscard(globalThis.__A3D__, DB, { side: s, slotKey: `${s}-ben-${bi}`, mon: m, kind: 'limit' });
        me.dis.push(...m.stack, ...m.en, ...(m.tool ? [m.tool] : []));
        me.ben[bi] = null;
      }
      if (names.length) this.log(`${s === 'p' ? '我方' : '對手'}備戰上限縮至 ${mx}：丟棄 ${names.join('、')}`, s);
      for (let i = mx; i < me.ben.length; i++) {
        if (me.ben[i]) {
          const free = me.ben.findIndex((x, j) => j < mx && !x);
          if (free >= 0) { me.ben[free] = me.ben[i]; me.ben[i] = null; }
        }
      }
      V.render();
    }
  },
  retCost(m) {
    if (!m) return 0;
    const _r = DB[m.id]?.ret ?? 0; const _a = calcAura(this.G, DB); return Math.max(0, _r + _a.retreatMod('p', m));
  },
  whyNoRetreat() {
    const g = this.G, act = g?.p?.act;
    if (!g || g.ph !== 'main') return this._phMsg(g, '撤退');
    if (this.busy) return '操作進行中，請稍候';
    if (!act) return '場上沒有戰鬥寶可夢';
    const _cb = condBlockMsg(act, 'retreat');
    if (_cb) return _cb;
    if (g.q.ret) return '本回合已經撤退過 (1/1)';
    if (!this.benOcc('p').length) return '備戰區沒有可替換的寶可夢';
    const cost = this.retCost(act);
    if (act.en.length < cost) return `能量不足：撤退需要棄置 ${cost} 張能量（現有 ${act.en.length} 張）`;
    return '';
  },
  canRetreatNow() { return !this.whyNoRetreat(); },
  cancelCandy() {
    if (this.G?.candy) { this.G.candy = null; V?.render?.(); }
  },
  candyS2(bm) {
    const bc = DB[bm.id];
    if (!bc || bc.st !== 0 || !bc.chain || !this.canEvo(bm)) return -1;
    return this.G.p.hand.findIndex(h => DB[h.id]?.st === 2 && DB[h.id]?.chain === bc.chain);
  },
  canPay(enObjs, cost) {
    return solveEnergyCost(enObjs, cost, DB);
  },
  whyNoAtk(ai) {
    const g = this.G, att = g?.p?.act, def = g?.a?.act;
    if (!g || g.ph !== 'main') return this._phMsg(g, '攻擊');
    if (this.busy) return '操作進行中，請稍候';
    if (!att || !def) return '雙方戰鬥場須有寶可夢才可攻擊';
    if (g.t === 1 && g.f === 'p') return '先攻第 1 回合無法使用招式攻擊';
    const _cb = condBlockMsg(att, 'attack');
    if (_cb) return _cb;
    if (att.cantAtkTurn && att.cantAtkTurn === g.t) return '上回合使用【潛力】，本回合無法使用招式';
    const atk = this._getAtks(att)?.[ai];
    if (!atk) return '招式無效';
    if (atk.gx && g.p.gxUsed) return 'GX 招式每局限用 1 次';
    if (!this.canPay(att.en, atk.c)) return `能量不足，無法使用【${atk.n}】`;
    return '';
  },
  canAtkNow() {
    const g = this.G, m = g?.p.act;
    return m && g.a.act && canPhaseAct(g, 'attack') && !(g.t === 1 && g.f === 'p') && !isCondBlocked(m, 'attack') && !(m.cantAtkTurn && m.cantAtkTurn === g.t) &&
      this._getAtks(m).some(a => (!a.gx || !g.p.gxUsed) && this.canPay(m.en, a.c));
  },
  _syncClockTick() {
    const g = this.G;
    if (!g || g.ph === 'over' || g.ph === 'setup') return;
    if (g.mode === 'pvp') {
      const rem = computeRemainingSeconds(g.turnEndsAt, g.tm, Date.now(), MAX_TURN_SEC);
      g.tm = rem;
      V?.syncTimer?.();
      if (g.ph === 'main' && rem <= 0 && (!this.busy || this._isPlayerInputOpen())) {
        V.abortOpenInput?.();
        this.endCheck('p');
      }
      return;
    }
    if (g.ph !== 'main' || (this.busy && !this._isPlayerInputOpen())) return;
    g.tm = Math.max(0, Math.min(MAX_TURN_SEC, (g.tm ?? MAX_TURN_SEC) - 1));
    V?.syncTimer?.();
    if (g.tm <= 0) {
      V.abortOpenInput?.();
      this.endCheck('p');
    }
  },
  _scheduleBonusSync() {
    if (!this.G || this.G.mode !== 'pvp') return;
    clearTimeout(this._bonusSyncTimer);
    this._bonusSyncTimer = setTimeout(() => {
      this._bonusSyncTimer = null;
      if (this.G && this.G.mode === 'pvp' && this.G.ph === 'main') this.syncPvpState();
    }, 180);
  },
  bonus() { /* v50-bonus */
    const g = this.G;
    if (!g || !canExtendTimer(g, this._pvpRole)) return;
    if (g.mode === 'pvp') {
      g.turnEndsAt = extendTurnEndsAt(g.turnEndsAt, 5, g.tm, Date.now(), MAX_TURN_SEC);
      g.tm = computeRemainingSeconds(g.turnEndsAt, g.tm, Date.now(), MAX_TURN_SEC);
      this._scheduleBonusSync();
    } else {
      g.tm = Math.min(MAX_TURN_SEC, (g.tm ?? MAX_TURN_SEC) + 5);
    }
    V?.syncTimer?.(5);
  },
  log(m, c = '') {
    this.G.log.unshift({ m, c });
    if (this.G.log.length > 30) this.G.log.pop();
    V.syncLog();
  },
  emit(type, payload) {
    if (typeof this.onAction === 'function') this.onAction({ type, ...payload });
  },

  targets(idx) {
    const g = this.G, o = g?.p.hand[idx];
    if (!o || this.busy) return [];
    const c = DB[o.id];
    if (!c) return [];
    if (g.ph === 'setup') {
      if (g.mode === 'pvp' && g.p.prz.length > 0) return [];
      if (c.cat !== 'pokemon' || c.st !== 0) return [];
      return [...(!g.p.act ? ['p-act'] : []), ...this.benFree('p')];
    }
    if (g.ph !== 'main') return [];
    if (g.candy) {
      if (o.u === g.candy.u) return [];
      if (c.cat === 'pokemon' && c.st === 2 && c.chain === g.candy.chain) {
        const tm = this.byKey(g.candy.tk);
        if (tm && tm.u === g.candy.mu) return [g.candy.tk];
      }
      return [];
    }
    if (c.cat === 'pokemon' && c.st === 0) return this.benFree('p');
    if (c.cat === 'pokemon' && c.st > 0) {
      if (g.t <= 2) return [];
      const norm = this.mons('p').filter(x => this.canEvo(x.m) && DB[x.m.id].n === c.from).map(x => x.k);
      if (c.st === 2 && c.chain && g.p.hand.some(h => h.id === 'rare_candy' || getTag(DB[h.id], 'rare_candy'))) {
        const candyT = this.mons('p').filter(x => this.canEvo(x.m) && DB[x.m.id]?.cat === 'pokemon' && DB[x.m.id]?.st === 0 && DB[x.m.id]?.chain === c.chain).map(x => x.k);
        return [...new Set([...norm, ...candyT])];
      }
      return norm;
    }
    if (c.cat === 'energy') return g.q.en ? [] : this.mons('p').map(x => x.k);
    if (c.id === 'rare_candy' || getTag(c, 'rare_candy')) return g.t <= 2 ? [] : this.mons('p').filter(x => this.candyS2(x.m) >= 0).map(x => x.k);
    if (c.id === 'potion' || getTag(c, 'heal')) return this.mons('p').filter(x => x.m.dmg > 0).map(x => x.k);
    if (c.sub === 'tool') return this.mons('p').filter(x => !x.m.tool).map(x => x.k);
    if (c.id === 'switch_c' || getTag(c, 'switch') === 'self') return g.p.act && this.benOcc('p').length ? ['p-act', ...this.benOcc('p').map(x => `p-ben-${x.i}`)] : [];
    if (c.id === 'boss' || getTag(c, 'switch') === 'opp') return (g.q.sup || (g.t === 1 && g.f === 'p')) ? [] : this.benOcc('a').map(x => `a-ben-${x.i}`);
    if (getTag(c, 'counter_catch') === 'opp') return g.p.prz.length > g.a.prz.length ? this.benOcc('a').map(x => `a-ben-${x.i}`) : [];
    if (getTag(c, 'glass_trumpet')) return (this._hasTera('p') && g.p.dis.some(x => this._isBasicE(x)) && this.benOcc('p').some(x => DB[x.m.id]?.type === 'colorless')) ? ['CAST'] : [];
    const _disN = Number(getTag(c, 'discard') || 0);
    if (c.id === 'ultra_ball' || _disN > 0) {
      if (g.p.hand.length < (c.id === 'ultra_ball' ? 3 : _disN + 1)) return [];
      if (getTag(c, 'recover') && !g.p.dis.length) return [];
      const _sr = getTag(c, 'search');
      if (_sr && String(_sr).includes(':bench') && !this.benFree('p').length) return [];
      return ['CAST'];
    }
    if (c.sub === 'supporter') {
      if (g.q.sup || (g.t === 1 && g.f === 'p')) return [];
      if (getTag(c, 'briar_extra_prize') && g.a.prz.length !== 2) return [];
      if (getTag(c, 'scoop_self_discard') && !this.mons('p').length) return [];
      const _acc = getTag(c, 'accel_dis_basic_e_draw');
      if (_acc) {
        const [_tr = 'ancient'] = String(_acc).split(':');
        const _hasE = g.p.dis.some(x => DB[x.id]?.cat === 'energy' && (DB[x.id]?.sub === 'basicE' || String(x.id).startsWith('e_') || /基本/.test(DB[x.id]?.n || '')));
        const _hasM = this.mons('p').some(x => _tr === 'any' || DB[x.m.id]?.traits?.includes?.(_tr) || (_tr === 'ancient' && /古代/.test(DB[x.m.id]?.desc || '')));
        return (_hasE && _hasM) ? ['CAST'] : [];
      }
      return ['CAST'];
    }
    if (c.sub === 'stadium') return (g.q.sta || g.sta === c.n) ? [] : ['CAST'];
    if (c.sub === 'item' && (getTag(c, 'draw') || getTag(c, 'search') || getTag(c, 'recover') || getTag(c, 'top_search') || getTag(c, 'coin_search') || getTag(c, 'coin_switch') || getTag(c, 'self_shuf_draw') || getTag(c, 'draw_to') || getTag(c, 'shuf_draw') || getTag(c, 'shuffle_draw') || getTag(c, 'discard_hand'))) {
      const sr = getTag(c, 'search');
      if ((sr || getTag(c, 'top_search')) && !g.p.dk.length) return [];
      if (sr && String(sr).includes(':bench') && !this.benFree('p').length) return [];
      if (getTag(c, 'recover') && !g.p.dis.length) return [];
      if (getTag(c, 'coin_switch') === 'opp' && !this.benOcc('a').length) return [];
      return ['CAST'];
    }
    return [];
  },
  canPlay(i) { return this.targets(i).length > 0; },

  _isPlayerInputOpen() {
    const m = $('modal');
    return Boolean((m?.classList.contains('open') && m.dataset.lk === '1') || V?.boardSel);
  },
  fxDiscardHand(s, count, dest = 'discard') {
    if (!count || !window.__A3D__?.active || !window.__A3D__?.ready || typeof window.__A3D__.fxHandToPile !== 'function') return 1;
    const ms = window.__A3D__.fxHandToPile(s, count, dest);
    return ms > 0 ? ms : 1;
  },
  draw(s, n, anim = 0) {
    const p = this.G[s], added = [];
    for (let i = 0; i < n; i++) {
      if (!p.dk.length) break;
      const o = p.dk.shift(); // Top draw
      p.hand.push(o);
      added.push(o);
    }
    if (anim && added.length) {
      if (s === 'p') {
        added.forEach(o => V._flying.add(o.u));
        V.render();
        const go = () => { if (this.G) V.flyNewHand(added.length, V.pileEl('p'), 0); };
        if (anim > 1) (Arena3D._sched ? Arena3D._sched(go, anim) : setTimeout(go, anim));
        else go();
      } else if (s === 'a' && window.__A3D__?.active && window.__A3D__?.ready) {
        window.__A3D__.reserveOppFlight?.(added.length);
        const go = () => { if (this.G) window.__A3D__?.fxDraw?.(added.length, 'a'); };
        if (anim > 1) (Arena3D._sched ? Arena3D._sched(go, anim) : setTimeout(go, anim));
        else go();
      }
    }
    return added.length;
  },
  /* v132-mull-note */
  mullNote(pm = 0, am = 0) {
    if (am > pm) return (am === 1 ? '對面無基礎怪' : '對面重抽×' + am) + ' · 你+' + (am - pm) + '張';
    if (pm > am) return (pm === 1 ? '你無基礎怪' : '你重抽×' + pm) + ' · 對面+' + (pm - am) + '張';
    return pm > 0 ? '雙方重抽×' + pm : '';
  },
  /* v137-pvp-mull-trace */
  _clearMullBar() {
    if (this._mullBarTm) { clearTimeout(this._mullBarTm); this._mullBarTm = null; }
    if (typeof document !== 'undefined') document.getElementById('pvp-mull-bar')?.remove();
  },
  _showMullBar(title, ids = [], maxMs = 2400) {
    this._clearMullBar();
    if (!Array.isArray(ids) || !ids.length || typeof document === 'undefined') return;
    const bar = document.createElement('div');
    bar.id = 'pvp-mull-bar';
    bar.style.cssText = 'position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:88;display:flex;flex-direction:column;align-items:center;gap:5px;padding:7px 10px;border-radius:10px;background:rgba(15,23,42,.92);border:1.5px solid rgba(250,204,21,.72);box-shadow:0 12px 28px rgba(0,0,0,.68);pointer-events:none;max-width:92vw';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'font-size:11px;font-weight:900;color:#facc15;letter-spacing:.3px;white-space:nowrap';
    hdr.textContent = title;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:5px;align-items:center;justify-content:center;flex-wrap:nowrap;overflow:hidden';
    ids.slice(0, 7).forEach(id => {
      const c = DB[id];
      const cell = document.createElement('div');
      cell.style.cssText = 'position:relative;width:48px;height:67px;border-radius:5px;overflow:hidden;border:1px solid rgba(148,163,184,.55);background:#1e293b;flex:0 0 auto;display:flex;align-items:center;justify-content:center;color:#e2e8f0;font-size:8px;text-align:center;line-height:1.15';
      if (V?.art && c) cell.innerHTML = V.art(c, 0, 'pick');
      const cap = document.createElement('div');
      cap.style.cssText = 'position:absolute;left:0;right:0;bottom:0;background:rgba(2,6,23,.8);color:#f8fafc;font-size:7px;font-weight:700;padding:1px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      cap.textContent = c?.n || id;
      cell.appendChild(cap);
      row.appendChild(cell);
    });
    bar.appendChild(hdr);
    bar.appendChild(row);
    document.body.appendChild(bar);
    this._mullBarTm = setTimeout(() => this._clearMullBar(), maxMs);
  },
  async playPvpSetupDeal(seed) {
    const g = this.G;
    if (!g || g.seed !== seed || g.ph !== 'setup' || !g.p.hand.length) return;
    const has3d = () => Boolean(window.__A3D__?.active && window.__A3D__?.ready);
    const alive = () => Boolean(this.G && this.G.seed === seed && this.G.ph === 'setup');
    const pm = Number(g.mull?.p || 0), am = Number(g.mull?.a || 0);
    const pBonus = Math.max(0, am - pm), aBonus = Math.max(0, pm - am);
    const boardDirty = Boolean(g.p.act || (g.p.ben || []).some(Boolean));
    const pAll = [...g.p.hand];
    const pAllU = pAll.map(o => o.u);
    const pBaseCount = Math.max(0, pAll.length - pBonus);
    const pBase = pAll.slice(0, pBaseCount);
    const pExtras = pAll.slice(pBaseCount);
    const traceP = Array.isArray(g.mullTrace?.p) ? g.mullTrace.p : [];
    const traceA = Array.isArray(g.mullTrace?.a) ? g.mullTrace.a : [];
    const note = g.mullNote || this.mullNote(pm, am);
    pAllU.forEach(u => V._flying.add(u));
    window.__A3D__?.reserveOppFlight?.(g.a.hand.length);
    V.render();
    if ((pm === 0 && am === 0) || boardDirty) {
      const go = () => { if (!alive()) return; V.flyNewHand(this.G.p.hand.length, V.pileEl('p'), 0); window.__A3D__?.fxDraw?.(this.G.a.hand.length, 'a'); };
      if (Arena3D._sched) Arena3D._sched(go, 180); else setTimeout(go, 180);
      return;
    }
    this._mullPlayingSeed = seed;
    this.setBusy(true);
    const showMyFail = (idx, roundNum) => {
      const ids = traceP[idx]?.ids;
      if (Array.isArray(ids) && ids.length && has3d() && typeof window.__A3D__?.fxRevealToHand === 'function') {
        const fObjs = ids.map((id, i) => ({ u: 'mp_' + roundNum + '_' + i, id }));
        window.__A3D__.fxRevealToHand(fObjs, 'deck', [], () => {});
      } else if (Array.isArray(ids) && ids.length) {
        this._showMullBar('你無基礎怪 · 重抽×' + roundNum, ids);
      } else {
        window.__A3D__?.fxDraw?.(7, 'p');
      }
    };
    const revealMine = objs => {
      if (!objs.length) return;
      if (typeof V._run3dReveal === 'function') V._run3dReveal(objs, 'deck');
      else objs.forEach(o => V._flying.delete(o.u));
    };
    try {
      await this.wait(180);
      if (!alive()) return;
      // 1) Opening 7 cards (valid side keeps its 7 cards untouched throughout opponent redraws)
      if (pm === 0) revealMine(pBase);
      else showMyFail(0, 1);
      window.__A3D__?.fxDraw?.(7, 'a');
      await this.wait(has3d() ? 1900 : 880);
      if (!alive()) return;
      // 2) Live round-by-round redraws
      const maxR = Math.max(pm, am);
      for (let r = 1; r <= maxR; r++) {
        if (!alive()) return;
        this.setBusy(true);
        const pNeed = r <= pm, aNeed = r <= am;
        if (pNeed && aNeed) V.toast?.('雙方無基礎怪 · 重抽');
        else if (pNeed) V.toast?.('你無基礎怪 · 重抽×' + r);
        else V.toast?.('對面無基礎怪 · 重抽×' + r);
        if (aNeed) {
          const aIds = traceA[r - 1]?.ids;
          if (Array.isArray(aIds) && aIds.length) {
            this._showMullBar('對面無基礎怪 · 重抽×' + r, aIds);
            await this.wait(has3d() ? 1100 : 880);
            if (!alive()) return;
          }
        }
        let retWait = 0;
        if (pNeed) retWait = Math.max(retWait, this.fxDiscardHand('p', 7, 'deck'));
        if (aNeed) retWait = Math.max(retWait, this.fxDiscardHand('a', 7, 'deck'));
        await this.wait(has3d() ? Math.max(680, retWait) : 260);
        this._clearMullBar();
        if (!alive()) return;
        if (pNeed) {
          if (r < pm) showMyFail(r, r + 1);
          else revealMine(pBase);
        }
        if (aNeed) window.__A3D__?.fxDraw?.(7, 'a');
        await this.wait(has3d() ? 1900 : 380);
        if (!alive()) return;
      }
      // 3) Net bonus draw ONE BY ONE (left-to-right)
      if (note) V.toast?.(note);
      if (pExtras.length) {
        for (let k = 0; k < pExtras.length; k++) {
          if (!alive()) return;
          this.setBusy(true);
          revealMine([pExtras[k]]);
          await this.wait(has3d() ? 1320 : 280);
        }
      }
      if (aBonus > 0) {
        for (let k = 0; k < aBonus; k++) {
          if (!alive()) return;
          this.setBusy(true);
          window.__A3D__?.fxDraw?.(1, 'a');
          await this.wait(has3d() ? 560 : 240);
        }
      }
    } finally {
      this._clearMullBar();
      if (this._mullPlayingSeed === seed) this._mullPlayingSeed = null;
      pAllU.forEach(u => V._flying.delete(u));
      if (this.G && this.G.seed === seed) {
        const stillOpp = this.G.mode === 'pvp' && this.G.ph === 'opp' && this.G.pendingPromote !== this._pvpRole;
        this.setBusy(stillOpp);
        V.render();
      }
    }
  },
  /* v131-mulligan-replay */
  mull(s, trace = null) {
    const p = this.G[s];
    let m = 0;
    while (m < 8) {
      this.draw(s, 7);
      if (p.hand.some(x => DB[x.id]?.cat === 'pokemon' && DB[x.id]?.st === 0)) break;
      if (Array.isArray(trace)) trace.push([...p.hand]);
      m++;
      p.dk = this.shuf([...p.dk, ...p.hand]);
      p.hand = [];
    }
    return m;
  },

  _dealSide(dk, rand) {
    const side = { dk: this.exp(dk, rand), hand: [], act: null, ben: Array(8).fill(null), prz: [], dis: [] };
    const trace = [];
    let m = 0;
    while (m < 8) {
      for (let i = 0; i < 7 && side.dk.length; i++) side.hand.push(side.dk.shift());
      if (side.hand.some(x => DB[x.id]?.cat === 'pokemon' && DB[x.id]?.st === 0)) break;
      if (trace.length < 5) trace.push({ ids: side.hand.map(x => x.id) });
      m++;
      side.dk = this.shuf([...side.dk, ...side.hand], rand);
      side.hand = [];
    }
    return { side, mull: m, trace };
  },
  serializeState() {
    const g = this.G;
    if (!g || !this._pvpRole) return null;
    const isHost = this._pvpRole === 'host';
    const turnRole = g.ph === 'main' ? this._pvpRole : g.ph === 'opp' ? (isHost ? 'guest' : 'host') : g.turnRole;
    return {
      rev: (g.rev || 0) + 1, seed: g.seed,
      coinCall: g.coinCall || null, coinWinner: g.coinWinner || null, firstChosen: Boolean(g.firstChosen),
      firstTurn: g.firstTurn, turn: turnRole || g.firstTurn || 'host',
      t: g.t, ph: g.ph === 'setup' || g.ph === 'over' ? g.ph : 'playing',
      pendingPromote: g.pendingPromote || null, pendingNextTurn: g.pendingNextTurn || null,
      winner: g.winner || null, endReason: g.endReason || null, coinEvt: g.coinEvt || null, atkEvt: g.atkEvt || null,
      sta: g.sta || null, q: { ...g.q },
      tm: Number.isFinite(g.turnEndsAt) ? computeRemainingSeconds(g.turnEndsAt, g.tm, Date.now(), MAX_TURN_SEC) : g.tm,
      turnEndsAt: Number.isFinite(g.turnEndsAt) ? g.turnEndsAt : null,
      dmg: g.dmg, log: g.log.slice(0, 30),
      mull: g.mull ? { host: isHost ? (g.mull.p || 0) : (g.mull.a || 0), guest: isHost ? (g.mull.a || 0) : (g.mull.p || 0) } : null,
      mullTrace: g.mullTrace ? { host: isHost ? (g.mullTrace.p || []) : (g.mullTrace.a || []), guest: isHost ? (g.mullTrace.a || []) : (g.mullTrace.p || []) } : null,
      host: isHost ? g.p : g.a, guest: isHost ? g.a : g.p
    };
  },
  syncPvpState(onError = null) {
    if (this._spectating || !this.G || this.G.mode !== 'pvp') return;
    clearTimeout(this._bonusSyncTimer);
    this._bonusSyncTimer = null;
    const st = this.serializeState(); if (!st) return;
    const prevRev = this.G.rev || 0;
    this.G.rev = st.rev;
    return Net.pushRoomState(st).catch(err => {
      if (this.G && this.G.rev === st.rev) this.G.rev = prevRev;
      if (typeof onError === 'function') onError(err);
      V?.toast?.('狀態同步失敗：' + (err?.message || err));
    });
  },
  buildPvpInitState(hostDeck, guestDeck, seed, firstTurn = 'host') {
    const rand = this._rng(seed), hDeal = this._dealSide(hostDeck, rand), gDeal = this._dealSide(guestDeck, rand);
    /* v131-net-mulligan-pvp */
    const hBonus = Math.max(0, gDeal.mull - hDeal.mull), gBonus = Math.max(0, hDeal.mull - gDeal.mull);
    for (let i = 0; i < hBonus && hDeal.side.dk.length; i++) hDeal.side.hand.push(hDeal.side.dk.shift());
    for (let i = 0; i < gBonus && gDeal.side.dk.length; i++) gDeal.side.hand.push(gDeal.side.dk.shift());
    const log = [{ m: '請完成開局擲幣並擺放基礎寶可夢', c: '' }];
    if (hDeal.mull) log.unshift({ m: '房主重抽 ×' + hDeal.mull, c: 'p' });
    if (gDeal.mull) log.unshift({ m: '對手重抽 ×' + gDeal.mull, c: 'a' });
    if (hBonus) log.unshift({ m: '對手重抽淨差，房主補抽 ' + hBonus + ' 張', c: 'p' });
    if (gBonus) log.unshift({ m: '房主重抽淨差，對手補抽 ' + gBonus + ' 張', c: 'a' });
    return {
      rev: 1, seed, coinCall: null, coinWinner: null, firstChosen: false,
      firstTurn, turn: firstTurn, t: 0, ph: 'setup',
      pendingPromote: null, pendingNextTurn: null, winner: null, endReason: null,
      sta: null, q: { en: 0, sup: 0, sta: 0, staU: 0, ret: 0 }, tm: MAX_TURN_SEC, turnEndsAt: null, dmg: 0, log,
      /* v132-pvp-mull-meta */ mull: { host: hDeal.mull, guest: gDeal.mull },
      mullTrace: { host: hDeal.trace || [], guest: gDeal.trace || [] },
      host: hDeal.side, guest: gDeal.side
    };
  },
  clearLeaveTimer() {
    if (this._leaveTimer) { clearInterval(this._leaveTimer); this._leaveTimer = null; }
  },
  exitBattleToLobby() {
    this.clearLeaveTimer();
    Clock.clear();
    if (this._promoWait) { const fn = this._promoWait; this._promoWait = null; fn(); }
    const role = this._pvpRole;
    const isPvp = this.G?.mode === 'pvp';
    const wasSpec = this._spectating;
    this._pvpRole = null;
    this._spectating = false;
    this._specCode = null;
    this._specPov = 'orbit';
    this._specData = null;
    this.G = null;
    this.setBusy(false);
    document.body?.classList?.remove('spec-on');
    if (wasSpec) {
      Net.leaveSpectate?.();
      Arena3D.setSpectateMode?.(false);
      V.clearSpecHands?.();
    }
    V.swapMode = null;
    V.cancelBoardSel?.();
    V.cleanDrag();
    V.closeCoinHud?.(0);
    V.closeM();
    if (!wasSpec) Net.leaveRoom(isPvp ? role : null);
    V.show('lobby');
  },
  syncRematchUI(data = Net._roomData) {
    if (!data || !this._pvpRole || this.G?.mode !== 'pvp') return;
    const isHost = this._pvpRole === 'host';
    const myReq = Boolean(isHost ? data.r1 : data.r0);
    const oppReq = Boolean(isHost ? data.r0 : data.r1);
    const oppName = isHost ? (data.guestName || '對手') : (data.hostName || '房主');
    const inv = $('rm-invite'), btn = $('btn-rematch'), wt = $('rm-wait');
    if (data.leftBy && data.leftBy !== this._pvpRole) { if (this.G) { this.G.winner = this._pvpRole; this.G.endReason = '對手已離開房間'; }
      if (btn) { btn.disabled = true; btn.className = 'btn'; btn.textContent = '對手已離場'; }
      if (inv) { inv.style.display = 'block'; inv.className = 'rm-left-banner'; inv.textContent = `對手「${data.leftName || oppName}」已離開房間`; }
      if (!this._leaveTimer) {
        let sec = 3;
        const tick = () => {
          const w2 = $('rm-wait');
          if (w2) w2.textContent = `對手已離場，${sec} 秒後自動返回大廳`;
          if (sec <= 0) { this.exitBattleToLobby(); return; }
          sec--;
        };
        tick();
        this._leaveTimer = setInterval(tick, 1000);
      }
      return;
    }
    if (oppReq && !myReq) {
      const tKey = `${data.code}_${this.G?.seed}`;
      if (this._lastRmInviteKey !== tKey) {
        this._lastRmInviteKey = tKey;
        V?.toast?.(`「${oppName}」邀請你再來一場`);
      }
      if (inv) { inv.style.display = 'block'; inv.className = 'rm-inv-banner'; inv.textContent = `對手「${oppName}」邀請你再來一場`; }
      if (btn) { btn.disabled = false; btn.className = 'btn btn-ok'; btn.textContent = '接受再戰邀請'; }
      if (wt) wt.textContent = '點擊綠色按鈕立即重洗開新局（隨時可按離開回大廳）';
    } else if (myReq && !oppReq) {
      if (inv) inv.style.display = 'none';
      if (btn) { btn.disabled = true; btn.className = 'btn btn-ok'; btn.textContent = '已發送再戰邀請'; }
      if (wt) wt.textContent = `已邀請「${oppName}」再來一場，等待對方確認（隨時可按離開回大廳）`;
    } else if (myReq && oppReq) {
      if (inv) { inv.style.display = 'block'; inv.className = 'rm-inv-banner'; inv.textContent = '雙方已確認，正在重洗開新局'; }
      if (btn) { btn.disabled = true; btn.textContent = '開局中'; }
      if (wt) wt.textContent = '';
    }
  },
  _sanitizeBoard(gObj) {
    if (!gObj) return;
    for (const s of ['p', 'a']) {
      const sd = gObj[s]; if (!sd) continue;
      if (sd.act && DB[sd.act.id]?.cat !== 'pokemon') sd.act = null;
      if (Array.isArray(sd.ben)) {
        for (let i = 0; i < sd.ben.length; i++) {
          if (sd.ben[i] && DB[sd.ben[i].id]?.cat !== 'pokemon') sd.ben[i] = null;
        }
      }
    }
  },
  applyRoomSnapshot(data) {
    if (this._spectating) return;
    /* v80-stale-snap-guard */ if (data?.state?.seed && this.G?.seed === data.state.seed && typeof data.state.rev === 'number' && typeof this.G?.rev === 'number' && data.state.rev < this.G.rev && !data?.leftBy) return;
    if (!this._pvpRole) return;
    if (data) this.syncRematchUI(data);
    const st = data?.state;
    if (!st || !this._pvpRole) return;
    if (data?.leftBy && data.leftBy !== this._pvpRole && st.ph !== 'over') { if (this.G) { this.G.winner = this._pvpRole; this.G.endReason = '對手已離開房間'; }
      V.toast('對手已離開房間');
      this.exitBattleToLobby();
      return;
    }
    const prevOppPrz = this.G?.a?.prz?.length || 0;
    const prevMyPrz = this.G?.p?.prz?.length || 0;
    const prevPh = this.G?.ph || '';
    const prevSta = this.G?.sta || null;
    const prevOppDisSet = new Set((this.G?.a?.dis || []).map(x => x.u));
    const prevOppTools = new Map();
    if (this.G?.a) {
      if (this.G.a.act?.tool?.u) prevOppTools.set('a-act', this.G.a.act.tool.u);
      (this.G.a.ben || []).forEach((bm, bi) => { if (bm?.tool?.u) prevOppTools.set(`a-ben-${bi}`, bm.tool.u); });
    }
    const prevMyHandSet = new Set((this.G?.p?.hand || []).map(x => x.u));
    const seedChanged = !this.G || this.G.seed !== st.seed;
    const prevBoardSnap = !seedChanged ? snapshotBoardState(this.G) : null;
    if (!seedChanged && this.G.mode === 'pvp' && (st.rev || 0) <= (this.G.rev || 0)) return;
    if (seedChanged) {
      this.clearLeaveTimer(); V.swapMode = null; V.closeCoinHud?.(0); V.closeM();
      this._promptedCallSeed = this._flippedSeed = this._announcedFirstSeed = this._dealtSeed = null;
      this._recordedOverKey = null;
    }
    const isHost = this._pvpRole === 'host', oppRole = otherRole(this._pvpRole), myTurn = st.turn === this._pvpRole;
    const ph = st.ph === 'setup' || st.ph === 'over' ? st.ph : (myTurn ? 'main' : 'opp');
    const firstChosen = st.firstChosen !== undefined ? Boolean(st.firstChosen) : true;
    const turnEndsAt = Number.isFinite(st.turnEndsAt) && st.turnEndsAt > 0
      ? st.turnEndsAt
      : (st.ph === 'playing' ? nextTurnEndsAt(typeof st.tm === 'number' ? st.tm : MAX_TURN_SEC, Date.now(), MAX_TURN_SEC) : null);
    const liveTm = st.ph === 'playing'
      ? computeRemainingSeconds(turnEndsAt, typeof st.tm === 'number' ? st.tm : MAX_TURN_SEC, Date.now(), MAX_TURN_SEC)
      : (typeof st.tm === 'number' ? st.tm : MAX_TURN_SEC);
    this.G = {
      pd: isHost ? (data.hostDeck || this.G?.pd) : (data.guestDeck || this.G?.pd),
      ad: isHost ? (data.guestDeck || this.G?.ad) : (data.hostDeck || this.G?.ad),
      lv: 'pvp', mode: 'pvp', seed: st.seed,
      coinCall: st.coinCall || null, coinWinner: st.coinWinner || null, firstChosen,
      firstTurn: st.firstTurn, turnRole: st.turn, rev: st.rev || 0,
      t: st.t || 0, f: st.firstTurn === this._pvpRole ? 'p' : 'a', cur: myTurn ? 'p' : 'a', ph,
      pendingPromote: st.pendingPromote || null, pendingNextTurn: st.pendingNextTurn || null,
      candy: null, winner: st.winner || null, endReason: st.endReason || null, coinEvt: st.coinEvt || null, atkEvt: st.atkEvt || null,
      sta: st.sta || null, q: st.q || { en: 0, sup: 0, sta: 0, staU: 0, ret: 0 },
      tm: liveTm, turnEndsAt, dmg: st.dmg || 0,
      log: Array.isArray(st.log) ? st.log : [],
      mull: st.mull ? { p: st.mull[this._pvpRole] || 0, a: st.mull[oppRole] || 0 } : null,
      mullTrace: st.mullTrace ? { p: Array.isArray(st.mullTrace[this._pvpRole]) ? st.mullTrace[this._pvpRole] : [], a: Array.isArray(st.mullTrace[oppRole]) ? st.mullTrace[oppRole] : [] } : null,
      mullNote: st.mull ? this.mullNote(st.mull[this._pvpRole] || 0, st.mull[oppRole] || 0) : '',
      p: st[this._pvpRole], a: st[oppRole]
    };
    this._sanitizeBoard(this.G);
    if (seedChanged || (prevPh && prevPh !== ph)) { V.cleanDrag?.(); this._clearMullBar?.(); }
    this.setBusy(ph === 'opp' && st.pendingPromote !== this._pvpRole);
    /* v51-snap-clock */ if (ph === 'main' || ph === 'opp') { if (!Clock.t) Clock.turn(() => this._syncClockTick()); } else { clearTimeout(this._bonusSyncTimer); this._bonusSyncTimer = null; Clock.clear(); }
    if (!V.slotEl('p-act')) V.mountArena();
    if (prevBoardSnap && st.ph === 'playing') {
      emitPvpBoardDiff(globalThis.__A3D__, DB, prevBoardSnap, this.G, { baseDelayMs: (st.atkEvt?.id && st.atkEvt.by !== this._pvpRole) ? 680 : 60 });
    }
    V.render();
    if (st.ph === 'setup' && firstChosen && this._dealtSeed !== st.seed && this.G.p.hand.length) {
      this._dealtSeed = st.seed;
      this.playPvpSetupDeal(st.seed);
    }
    if (!seedChanged && prevOppPrz === 0 && this.G.a.prz.length > 0) window.__A3D__?.fxDealPrizes?.('a');
    if (!seedChanged && this.G.sta && this.G.sta !== prevSta && this.G.turnRole !== this._pvpRole) {
      const sCard = Object.values(DB).find(x => x.n === this.G.sta);
      if (sCard) {
        window.__A3D__?.fxTrainerFlash?.(sCard, { side: 'a', kind: 'stadium' });
        Bus.emit('fx:stadium', { card: sCard, side: 'a' });
      }
    }
    if (!seedChanged && st.ph === 'playing') {
      const newOppTrainers = (this.G.a?.dis || []).filter(o => o?.u && !prevOppDisSet.has(o.u) && DB[o.id]?.cat === 'trainer' && DB[o.id]?.sub !== 'stadium');
      if (newOppTrainers.length) {
        const tc = DB[newOppTrainers[newOppTrainers.length - 1].id];
        if (tc) window.__A3D__?.fxTrainerFlash?.(tc, { side: 'a' });
      }
      const oppSlots = [['a-act', this.G.a?.act], ...(this.G.a?.ben || []).map((bm, bi) => [`a-ben-${bi}`, bm])];
      for (const [sk, bm] of oppSlots) {
        if (bm?.tool?.u && prevOppTools.get(sk) !== bm.tool.u && DB[bm.tool.id]) {
          window.__A3D__?.fxTrainerFlash?.(DB[bm.tool.id], { side: 'a', targetKey: sk, kind: 'tool' });
          break;
        }
      }
    }
    if (st.atkEvt?.id && st.atkEvt.id !== this._lastAtkEvtId) {
      this._lastAtkEvtId = st.atkEvt.id;
      if (st.atkEvt.by && st.atkEvt.by !== this._pvpRole && st.ph !== 'setup') {
        const ae = st.atkEvt;
        this._atkAnimUntil = Date.now() + 1350;
        if (window.__A3D__?.active && window.__A3D__?.ready) window.__A3D__.setCam(ae.spread ? 'overview' : 'closeup', 1450);
        setTimeout(() => {
          Arena3D.sfxAttackPre?.(ae.type); FX.lunge(V.slotEl('a-act'), V.slotEl('p-act'), `-${ae.dmg}${ae.wk ? ' ×2' : ''}`, ae.wk, { atkName: ae.atkName, card: ae.cid ? DB[ae.cid] : null, type: ae.type });
          if (ae.rec) FX.pop(V.slotEl('a-act'), `-${ae.rec}`, 'weak');
          if (ae.healed) FX.pop(V.slotEl('a-act'), `+${ae.healed}`, 'heal');
          if (ae.al) { let _sd = 0; ae.al.forEach((v, i) => { if (v > 0) { const _d = _sd; _sd += 90; const _fn = () => { if (window.__A3D__?.active && window.__A3D__?.ready && window.__A3D__.fxSpreadHit) window.__A3D__.fxSpreadHit(`p-ben-${i}`, v); else FX.pop(V.slotEl(`p-ben-${i}`) || `p-ben-${i}`, `-${v}`); }; Arena3D._sched ? Arena3D._sched(_fn, 360 + _d) : setTimeout(_fn, 360 + _d); } }); }
        }, 280);
      }
    }
    if (!seedChanged && st.ph === 'playing' && (prevPh !== 'setup' || this._dealtSeed === st.seed)) {
      const added = (this.G.p.hand || []).filter(o => !prevMyHandSet.has(o.u) && !V._flying.has(o.u));
      if (added.length > 0 && added.length <= 7) {
        const przCnt = Math.max(0, prevMyPrz - (this.G.p.prz?.length || 0));
        const waitMs = Math.max(90, (this._atkAnimUntil || 0) - Date.now());
        added.forEach(o => V._flying.add(o.u));
        V.render();
        setTimeout(() => {
          if (!this.G) return;
          const pzArr = Array.from({ length: przCnt }, (_, k) => Math.max(0, (this.G.p.prz?.length || 0) + k));
          const kind = przCnt >= added.length ? 'prize' : 'deck';
          if (window.__A3D__?.returnToBattleCam?.()) {
            setTimeout(() => { if (this.G) V._run3dReveal(added, kind, pzArr); }, 300);
          } else {
            V._run3dReveal(added, kind, pzArr);
          }
        }, waitMs);
      }
    }
    if (st.coinEvt?.id && st.coinEvt.id !== this._lastCoinEvtId) {
      const skipInit = !this._lastCoinEvtId && this._justEnteredPvp;
      this._lastCoinEvtId = st.coinEvt.id;
      if (!skipInit && st.coinEvt.by && st.coinEvt.by !== this._pvpRole && st.ph === 'playing') {
        V.watchCoin?.(st.coinEvt.title || '對手擲幣', Boolean(st.coinEvt.heads), 'a');
      }
    }
    if (st.ph === 'setup') {
      if (!firstChosen) {
        const delay = this._justEnteredPvp ? 850 : 60;
        this._justEnteredPvp = false;
        setTimeout(() => { if (this.G?.seed === st.seed && this.G.ph === 'setup' && !this.G.firstChosen) this._openPvpCoinStep(); }, delay);
      } else {
        if (this._announcedFirstSeed !== st.seed) {
          this._announcedFirstSeed = st.seed;
          this._justEnteredPvp = false;
          V.toast(st.firstTurn === this._pvpRole ? '對手選擇後攻 · 由你先攻' : '對手選擇先攻 · 由你後攻');
        }
        V.closeCoinHud?.(150);
        if ($('modal')?.dataset.tag === 'pvp-coin') V.closeM();
      }
    } else if (prevPh === 'setup') {
      V.closeCoinHud?.(0);
      if ($('modal')?.dataset.tag === 'pvp-coin') V.closeM();
    }
    if (st.ph === 'over' && st.winner) { clearTimeout(this._bonusSyncTimer); this._bonusSyncTimer = null; Clock.clear(); this._recordResult(st.winner === this._pvpRole); this._showFinishModal(st.winner === this._pvpRole, st.endReason || '對戰結束', true); }
  },
  _openPvpCoinStep() {
    const g = this.G;
    if (!g || g.mode !== 'pvp' || g.ph !== 'setup' || g.firstChosen) return;
    const coinUiOpen = Boolean(document.getElementById('a3d-coin-hud')?.classList.contains('open') || ($('modal')?.classList.contains('open') && $('modal')?.dataset?.tag === 'pvp-coin'));
    if (!g.coinCall) {
      if (this._promptedCallSeed === g.seed && coinUiOpen) return;
      this._promptedCallSeed = g.seed;
      if (canCallCoin(g, this._pvpRole, 'guest')) {
        V.coinBox('開局擲幣：請猜正面或反面（房主為另一面）', '<button type="button" class="btn btn-p" id="pvp-ch">猜正面</button><button type="button" class="btn" id="pvp-ct">猜反面</button><button type="button" class="btn btn-err" style="padding:2px 8px;min-height:28px" data-a="toLobby">退出</button>');
        const ch = $('pvp-ch'), ct = $('pvp-ct');
        if (ch) ch.onclick = () => this.callPvpCoin(true);
        if (ct) ct.onclick = () => this.callPvpCoin(false);
      } else {
        V.coinBox('開局擲幣決定先後攻', '<span style="color:var(--tx2)">等待對手猜正反面...</span><button type="button" class="btn btn-err" style="padding:2px 8px;min-height:28px" data-a="toLobby">退出</button>');
      }
      return;
    }
    if (this._flippedSeed === g.seed && coinUiOpen) return;
    this._flippedSeed = g.seed;
    const heads = g.seed < 0.5, face = heads ? '正面' : '反面';
    const myFace = (this._pvpRole === 'guest' ? g.coinCall === 'heads' : g.coinCall !== 'heads') ? '正面' : '反面';
    const iWon = g.coinWinner === this._pvpRole;
    const throwSide = this._pvpRole === 'guest' ? 'p' : 'a';
    V.spinCoin('開局擲幣（你代表' + myFace + '）', heads, r => {
      if (!this.G || this.G.firstChosen) { V.closeCoinHud?.(0); return; }
      if (iWon) {
        r.innerHTML = '<span style="width:100%;font-size:12px">擲出' + face + ' · 你贏得先後攻選擇權</span><button type="button" class="btn btn-p" id="pvp-f1">我方先攻</button><button type="button" class="btn" id="pvp-f2">我方後攻</button>';
        const f1 = $('pvp-f1'), f2 = $('pvp-f2');
        if (f1) f1.onclick = () => this.choosePvpFirst(true);
        if (f2) f2.onclick = () => this.choosePvpFirst(false);
      } else {
        r.innerHTML = '<span style="color:var(--tx2)">擲出' + face + ' · 等待對手選擇先後攻...</span><button type="button" class="btn btn-err" style="padding:2px 8px;min-height:28px" data-a="toLobby">退出</button>';
      }
    }, 1, throwSide);
  },
  callPvpCoin(pickHeads) {
    const g = this.G;
    if (!canCallCoin(g, this._pvpRole, 'guest')) return;
    g.coinCall = pickHeads ? 'heads' : 'tails';
    g.coinWinner = (pickHeads === (g.seed < 0.5)) ? 'guest' : 'host';
    this.syncPvpState(() => {
      if (this.G === g && !g.firstChosen) {
        g.coinCall = null;
        g.coinWinner = null;
        this._promptedCallSeed = null;
        this._flippedSeed = null;
        this._openPvpCoinStep();
      }
    });
    this._openPvpCoinStep();
  },
  choosePvpFirst(goFirst) {
    const g = this.G;
    if (!canChooseFirst(g, this._pvpRole)) return;
    const prev = { firstTurn: g.firstTurn, turnRole: g.turnRole, f: g.f, cur: g.cur };
    const oppRole = otherRole(this._pvpRole);
    const firstRole = goFirst ? this._pvpRole : oppRole;
    g.firstTurn = firstRole; g.turnRole = firstRole;
    g.f = goFirst ? 'p' : 'a'; g.cur = g.f; g.firstChosen = true;
    this._announcedFirstSeed = g.seed;
    this._dealtSeed = g.seed;
    this.log((S.d.user || '訓練家') + ' 選擇' + (goFirst ? '先攻' : '後攻'), 'p');
    V.closeCoinHud?.(); V.closeM();
    V.toast('你選擇了' + (goFirst ? '先攻' : '後攻'));
    this.syncPvpState(() => {
      if (this.G === g) {
        g.firstChosen = false;
        g.firstTurn = prev.firstTurn;
        g.turnRole = prev.turnRole;
        g.f = prev.f;
        g.cur = prev.cur;
        this._announcedFirstSeed = null;
        this._dealtSeed = null;
        this._flippedSeed = null;
        this._openPvpCoinStep();
      }
    });
    this.playPvpSetupDeal(g.seed);
  },
  enterSpectateFromRoom(data) {
    if (!data?.code) return;
    this.clearLeaveTimer();
    Clock.clear();
    this._pvpRole = null;
    this._spectating = true;
    this._specCode = data.code;
    this._specPov = 'orbit';
    this._specData = data;
    document.body?.classList?.add('spec-on');
    V.cleanDrag(); V.swapMode = null; V.cancelBoardSel?.(); V.closeCoinHud?.(0); V.closeM();
    V.mountArena();
    Arena3D.setSpectateMode?.(true, 'orbit');
    this.applySpectateSnapshot(data);
  },
  setSpectatePov(pov) {
    if (!this._spectating || !['orbit', 'host', 'guest'].includes(pov)) return;
    this._specPov = pov;
    Arena3D.setSpectatePov?.(pov);
    document.querySelectorAll('#a3d-spec-bar [data-spec-pov]').forEach(b => b.classList.toggle('on', b.dataset.specPov === pov));
  },
  applySpectateSnapshot(data) {
    if (!this._spectating) return;
    if (data?._deleted) {
      V.toast('房間已關閉，返回大廳');
      this.exitBattleToLobby();
      return;
    }
    if (data?._error) {
      V.toast('觀戰連線異常：' + (data._error?.message || data._error));
      return;
    }
    this._specData = data;
    const st = data?.state;
    if (!st) {
      V.toast('等待房主與客方開始對戰...');
      V.renderSpecHands?.(data);
      return;
    }
    const mkSide = sd => ({
      act: sd?.act || null,
      ben: Array.isArray(sd?.ben) ? sd.ben.slice() : [],
      dis: Array.isArray(sd?.dis) ? sd.dis.slice() : [],
      hand: Array.isArray(sd?.hand) ? sd.hand.slice() : [],
      dk: Array.isArray(sd?.dk) ? sd.dk.slice() : [],
      prz: Array.isArray(sd?.prz) ? sd.prz.slice() : []
    });
    const turnEndsAt = Number.isFinite(st.turnEndsAt) && st.turnEndsAt > 0 ? st.turnEndsAt : null;
    const liveTm = st.ph === 'playing'
      ? computeRemainingSeconds(turnEndsAt, typeof st.tm === 'number' ? st.tm : MAX_TURN_SEC, Date.now(), MAX_TURN_SEC)
      : (typeof st.tm === 'number' ? st.tm : MAX_TURN_SEC);
    this.G = {
      pd: null, ad: null, lv: 'spec', mode: 'spec', seed: st.seed || 0,
      coinCall: st.coinCall || null, coinWinner: st.coinWinner || null,
      firstChosen: st.firstChosen !== undefined ? Boolean(st.firstChosen) : true,
      firstTurn: st.firstTurn || 'host', turnRole: st.turn || 'host', rev: st.rev || 0,
      t: st.t || 0, f: (st.firstTurn || 'host') === 'host' ? 'p' : 'a', cur: (st.turn || 'host') === 'host' ? 'p' : 'a',
      ph: st.ph === 'over' ? 'over' : (st.ph === 'setup' ? 'setup' : 'opp'),
      pendingPromote: st.pendingPromote || null, pendingNextTurn: st.pendingNextTurn || null,
      candy: null, winner: st.winner || null, endReason: st.endReason || null,
      sta: st.sta || null, q: st.q || { en: 0, sup: 0, sta: 0, staU: 0, ret: 0 },
      tm: liveTm, turnEndsAt, dmg: st.dmg || 0,
      log: Array.isArray(st.log) ? st.log : [],
      mull: null, mullTrace: null, mullNote: "",
      p: mkSide(st.host), a: mkSide(st.guest)
    };
    this._sanitizeBoard(this.G);
    this.setBusy(true);
    if (!V.slotEl('p-act')) V.mountArena();
    V.render();
    V.renderSpecHands?.(data);
    if (st.ph === 'playing') {
      if (!Clock.t) Clock.turn(() => {
        if (!this._spectating || !this.G || this.G.ph === 'over') return;
        this.G.tm = computeRemainingSeconds(this.G.turnEndsAt, this.G.tm, Date.now(), MAX_TURN_SEC);
        V?.syncTimer?.();
      });
    } else {
      Clock.clear();
      if (data.status === 'over' || st.ph === 'over') {
        const winName = st.winner === 'host' ? (data.hostName || '房主') : (st.winner === 'guest' ? (data.guestName || '客方') : '雙方');
        V.toast('對戰結束：' + winName + (st.endReason ? '（' + st.endReason + '）' : ''));
      }
    }
  },
  enterPvpFromRoom(data) {
    Arena3D.sfx?.('matchStart');
    if (!data?.state) return;
    this.clearLeaveTimer();
    this._pvpRole = Net.isHost() ? 'host' : 'guest';
    this._justEnteredPvp = true;
    this._lastCoinEvtId = data?.state?.coinEvt?.id || null;
    this._lastAtkEvtId = data?.state?.atkEvt?.id || null;
    this._atkAnimUntil = 0;
    this._promptedCallSeed = this._flippedSeed = this._announcedFirstSeed = this._dealtSeed = null;
    Net.setRoomSnapshotHandler(d => this.applyRoomSnapshot(d));
    Net.setRematchResetHandler(async d => {
      const seed = Math.random(), firstTurn = seed < 0.5 ? 'host' : 'guest';
      const nextState = this.buildPvpInitState(d.hostDeck || this.G?.pd, d.guestDeck || this.G?.ad, seed, firstTurn);
      await Net.resetRoom(nextState, firstTurn);
    });
    Clock.clear(); V.cleanDrag(); V.swapMode = null; V.cancelBoardSel?.(); V.closeCoinHud?.(0); V.closeM();
    V.mountArena();
    this.applyRoomSnapshot(data);
    const oppName = this._pvpRole === 'host' ? (data.guestName || '對手') : (data.hostName || '房主');
    FX.vsRibbon(`${S.d.user || '訓練家'}   VS   ${oppName}`);
  },
  moveSetupSlot(fromKey, toKey, dropRect = null) {
    const g = this.G;
    if (!g || g.ph !== 'setup' || fromKey === toKey) return;
    if (g.mode === 'pvp' && g.p.prz.length > 0) return;
    const get = k => k === 'p-act' ? g.p.act : g.p.ben[+k.split('-')[2]];
    const set = (k, val) => { if (k === 'p-act') g.p.act = val; else g.p.ben[+k.split('-')[2]] = val; };
    const mFrom = get(fromKey);
    if (!mFrom) return;
    const rA = V.slotEl(fromKey)?.getBoundingClientRect(), rB = V.slotEl(toKey)?.getBoundingClientRect();
    const mTo = get(toKey);
    set(toKey, mFrom); set(fromKey, mTo || null);
    V.render();
    FX.crossSlide(V.slotEl(toKey), mTo ? V.slotEl(fromKey) : null, rB, dropRect || rA, dropRect ? 130 : 270, fromKey);
    this.syncPvpState();
  },
  returnSetupToHand(fromKey) {
    const g = this.G;
    if (!g || g.ph !== 'setup') return;
    if (g.mode === 'pvp' && g.p.prz.length > 0) return;
    if (!/^p-act$|^p-ben-[0-7]$/.test(String(fromKey || ''))) return;
    const m = this.byKey(fromKey);
    if (!m) return;
    V.cleanDrag?.();
    if (fromKey === 'p-act') g.p.act = null;
    else g.p.ben[+fromKey.split('-')[2]] = null;
    g.p.hand.push(...(m.stack || []));
    Arena3D.sfx?.('cardPlace');
    V.render();
    this.syncPvpState();
  },
  promoteFromBench(slotKey, dropRect = null) {
    const g = this.G;
    if (!g || !slotKey.startsWith('p-ben-')) return;
    const bi = +slotKey.split('-')[2];
    if (!g.p.ben[bi] || g.p.act) return;
    if (g.mode === 'pvp' && g.pendingPromote !== this._pvpRole) return;
    if (g.mode !== 'pvp' && g.pendingPromote !== 'p') return;
    const rB = dropRect || V.slotEl(slotKey)?.getBoundingClientRect(), dur = dropRect ? 130 : 270;
    g.p.act = g.p.ben[bi];
    g.p.ben[bi] = null;
    this.log(`派出「${DB[g.p.act.id]?.n || ''}」上場補位`, 'p');
    if (g.mode !== 'pvp') {
      g.pendingPromote = null;
      this.setBusy(false);
      V.render();
      FX.crossSlide(V.slotEl('p-act'), null, null, rB, dur, slotKey);
      if (this._promoWait) { const fn = this._promoWait; this._promoWait = null; fn(); }
      return;
    }
    const oppRole = this._pvpRole === 'host' ? 'guest' : 'host';
    if (!g.a.act && this.benOcc('a').length > 0) {
      g.pendingPromote = oppRole;
      this.setBusy(true);
      V.render();
      FX.crossSlide(V.slotEl('p-act'), null, null, rB, dur, slotKey);
      this.syncPvpState();
      return;
    }
    g.pendingPromote = null;
    V.render();
    FX.crossSlide(V.slotEl('p-act'), null, null, rB, dur, slotKey);
    if (g.pendingNextTurn) {
      const nt = g.pendingNextTurn;
      g.pendingNextTurn = null;
      this.nextTurn(nt === this._pvpRole ? 'p' : 'a');
    } else {
      this.setBusy(g.ph === 'opp');
      this.syncPvpState();
    }
  },
  async swapBenchToActive(bi, dropRect = null) {
    const g = this.G;
    if (!g || !g.p?.ben?.[bi]) return;
    const isMyPromo = (g.mode === 'pvp' && g.pendingPromote === this._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
    if (isMyPromo) {
      this.promoteFromBench(`p-ben-${bi}`, dropRect);
      return;
    }
    if (g.ph === 'setup') {
      this.moveSetupSlot(`p-ben-${bi}`, 'p-act', dropRect);
      return;
    }
    if (g.ph !== 'main' || this.busy) return;
    if (V.swapMode?.kind === 'switch') {
      const hi = g.p.hand.findIndex(x => x.u === V.swapMode.u);
      V.swapMode = null;
      if (hi >= 0) await this.execDrop(hi, `p-ben-${bi}`, { x: innerWidth / 2, y: innerHeight / 2 }, false, dropRect);
      else V.render();
      return;
    }
    if (V.swapMode?.kind === 'retreat' || this.canRetreatNow()) {
      V.swapMode = null;
      await this.retreat(false, bi, dropRect);
    }
  },

  async start(pd, ad, opts = {}) {
    Arena3D.sfx?.('matchStart');
    Clock.clear(); V.cleanDrag(); V.closeCoinHud?.(0); this.setBusy(true);
    this._pvpRole = null;
    Net.setRoomSnapshotHandler(null);
    const lv = opts.lv || ($('sel-lv') ? $('sel-lv').value : 'smart');
    this.G = {
      pd, ad, lv, mode: 'ai', t: 0, f: 'p', cur: 'p', ph: 'coin', sta: null,
      q: { en: 0, sup: 0, sta: 0, staU: 0, ret: 0 }, tm: 60, dmg: 0, log: [],
      p: { dk: this.exp(pd), hand: [], act: null, ben: Array(8).fill(null), prz: [], dis: [] },
      a: { dk: this.exp(ad), hand: [], act: null, ben: Array(8).fill(null), prz: [], dis: [] }
    };
    V.mountArena(); V.render();
    FX.vsRibbon(`${S.d.user || '訓練家'}   VS   ${opts.oppName || '電腦'}`);
    await this.wait(950);
    const w = opts.firstTurn || await V.pveCoin();
    this.setup(w);
  },
  /* v133-live-mulligan-round-by-round */
  async setup(f) {
    const gRef = this.G;
    gRef.f = f; gRef.ph = 'setup';
    gRef.mull = { p: 0, a: 0 };
    gRef.mullNote = '';
    this.setBusy(true);
    const isBasic = x => DB[x?.id]?.cat === 'pokemon' && DB[x?.id]?.st === 0;
    const has3d = () => Boolean(window.__A3D__?.active && window.__A3D__?.ready);
    const alive = () => this.G === gRef && gRef.ph === 'setup';
    const placeAiBasics = () => {
      const ab = gRef.a.hand.filter(isBasic).sort((x, y) => (DB[y.id]?.hp || 0) - (DB[x.id]?.hp || 0));
      if (ab.length) {
        gRef.a.hand = gRef.a.hand.filter(x => x.u !== ab[0].u);
        gRef.a.act = this.mon(ab[0], 0);
        ab.slice(1, 4).forEach((b, i) => {
          gRef.a.hand = gRef.a.hand.filter(x => x.u !== b.u);
          gRef.a.ben[i] = this.mon(b, 0);
        });
      }
    };
    let pm = 0, am = 0;
    try {
      // 1) Both sides simultaneously draw their genuine opening 7 cards
      this.draw('p', 7, 0);
      this.draw('a', 7, 0);
      this.log('擺陣 · ' + (f === 'p' ? '先攻' : '後攻'));
      gRef.p.hand.forEach(o => V._flying.add(o.u));
      window.__A3D__?.reserveOppFlight?.(gRef.a.hand.length);
      V.render();
      V.flyNewHand(gRef.p.hand.length, V.pileEl('p'), 0);
      window.__A3D__?.fxDraw?.(gRef.a.hand.length, 'a');
      await this.wait(has3d() ? 1900 : 380);
      if (!alive()) return;
      // 2) Live round-by-round redraw: keep the valid side's 7 cards in hand untouched!
      let rounds = 0;
      while (rounds < 8) {
        const pNeed = !gRef.p.hand.some(isBasic);
        const aNeed = !gRef.a.hand.some(isBasic);
        if (!pNeed && !aNeed) break;
        rounds++;
        if (pNeed) pm++;
        if (aNeed) am++;
        if (pNeed && aNeed) V.toast?.('雙方無基礎怪 · 重抽');
        else if (pNeed) V.toast?.('你無基礎怪 · 重抽 ×' + pm);
        else V.toast?.('對面無基礎怪 · 重抽 ×' + am);
        let retWait = 0;
        if (pNeed) {
          gRef.p.hand.forEach(o => V._flying.delete(o.u));
          retWait = Math.max(retWait, this.fxDiscardHand('p', gRef.p.hand.length, 'deck'));
          gRef.p.dk = this.shuf([...gRef.p.dk, ...gRef.p.hand]);
          gRef.p.hand = [];
        }
        if (aNeed) {
          retWait = Math.max(retWait, this.fxDiscardHand('a', gRef.a.hand.length, 'deck'));
          gRef.a.dk = this.shuf([...gRef.a.dk, ...gRef.a.hand]);
          gRef.a.hand = [];
        }
        V.render();
        await this.wait(has3d() ? Math.max(680, retWait) : 260);
        if (!alive()) return;
        if (pNeed) {
          this.draw('p', 7, 0);
          gRef.p.hand.forEach(o => V._flying.add(o.u));
        }
        if (aNeed) {
          this.draw('a', 7, 0);
          window.__A3D__?.reserveOppFlight?.(gRef.a.hand.length);
        }
        V.render();
        if (pNeed) V.flyNewHand(gRef.p.hand.length, V.pileEl('p'), 0);
        if (aNeed) window.__A3D__?.fxDraw?.(gRef.a.hand.length, 'a');
        await this.wait(has3d() ? 1900 : 380);
        if (!alive()) return;
      }
      // 3) Only AFTER both 7-card hands land: reveal persistent mullNote & draw net bonus cards ONE BY ONE
      gRef.mull = { p: pm, a: am };
      gRef.mullNote = this.mullNote(pm, am);
      if (pm) this.log('你無基礎怪，重抽 ×' + pm, 'p');
      if (am) this.log('對面無基礎怪，重抽 ×' + am, 'a');
      const pBonus = Math.max(0, am - pm), aBonus = Math.max(0, pm - am);
      if (pBonus > 0 || aBonus > 0) {
        V.render();
        if (pBonus > 0) {
          this.log('對面重抽淨差，你補抽 ' + pBonus + ' 張', 'p');
          V.toast?.(gRef.mullNote);
          for (let k = 0; k < pBonus; k++) {
            if (!alive()) return;
            if (!this.draw('p', 1, 1)) break;
            await this.wait(has3d() ? 1320 : 280);
          }
        }
        if (aBonus > 0) {
          this.log('你重抽淨差，對面補抽 ' + aBonus + ' 張', 'a');
          if (!pBonus) V.toast?.(gRef.mullNote);
          for (let k = 0; k < aBonus; k++) {
            if (!alive()) return;
            if (!this.draw('a', 1, 1)) break;
            await this.wait(has3d() ? 560 : 240);
          }
        }
        if (!alive()) return;
      }
      placeAiBasics();
      V.render();
    } finally {
      if (this.G === gRef) this.setBusy(false);
    }
  },
  confirmSetup() {
    if (this._spectating) return;
    V.cleanDrag?.();
    Arena3D.sfx?.('setupReady');
    (Arena3D._sched ? Arena3D._sched(() => Arena3D.sfx?.('battleBegin'), 620) : setTimeout(() => Arena3D.sfx?.('battleBegin'), 620));
    if (!this.G?.p?.act) return V.toast('請先放置基礎寶可夢到戰鬥場');
    if (this.G.mode === 'pvp') {
      if (!canConfirmSetup(this.G, this._pvpRole)) return V.toast('請先完成擲幣並選擇先後攻');
      if (!this.G.p.prz.length) {
        for (let i = 0; i < 6 && this.G.p.dk.length; i++) this.G.p.prz.push(this.G.p.dk.shift());
        window.__A3D__?.fxDealPrizes?.('p');
      }
      if (this.G.a.act && this.G.a.prz.length) this.nextTurn(this.G.f);
      else { this.log('已完成擺陣，等待對手確認', 'p'); V.render(); this.syncPvpState(); }
      return;
    }
    for (let i = 0; i < 6; i++) {
      if (this.G.p.dk.length) this.G.p.prz.push(this.G.p.dk.shift());
      if (this.G.a.dk.length) this.G.a.prz.push(this.G.a.dk.shift());
    }
    window.__A3D__?.fxDealPrizes?.('p'); window.__A3D__?.fxDealPrizes?.('a');
    this.nextTurn(this.G.f);
  },
  nextTurn(s) {
    if (!this.G || this.G.ph === 'over') return;
    V.cleanDrag?.();
    clearTimeout(this._bonusSyncTimer); this._bonusSyncTimer = null; Clock.clear(); this.G.t++; this.G.cur = s;
    this.G.candy = null; if (V) V.swapMode = null;
    ['p', 'a'].forEach(sd => this.mons(sd).forEach(x => { x.m.abUsed = false; }));
    this.G.coinEvt = null;
    this.G.atkEvt = null;
    this.G.q = { en: 0, sup: 0, sta: 0, staU: 0, ret: 0 };
    this.G._briarHitKey = null;
    if (!this.G[s].dk.length) return this.finish(s === 'p' ? 'a' : 'p', '牌庫已抽乾');
    if (this.G.mode === 'pvp') {
      const oppRole = otherRole(this._pvpRole);
      this.G.turnRole = s === 'p' ? this._pvpRole : oppRole;
      this.G.ph = s === 'p' ? 'main' : 'opp';
      this.G.tm = MAX_TURN_SEC;
      this.G.turnEndsAt = nextTurnEndsAt(MAX_TURN_SEC, Date.now(), MAX_TURN_SEC);
      /* v51-pvp-clock */ Clock.turn(() => this._syncClockTick());
      this.setBusy(s !== 'p');
      this.draw(s, 1, s === 'p' ? 1 : 0);
      this.log(`第${this.G.t}回 ${s === 'p' ? '你的回合' : '對手回合'}`, s);
      V.render();
      this.syncPvpState();
      return;
    }
    if (s === 'p') {
      this.G.ph = 'main'; this.setBusy(false); this.G.tm = 60;
      this.log(`第${this.G.t}回 你的回合`, 'p');
      if (window.__A3D__?.returnToBattleCam?.()) {
        const _dc = this.draw('p', 1, 0);
        if (_dc) { const _no = this.G.p.hand[this.G.p.hand.length - 1]; V._flying.add(_no.u); V.render(); (Arena3D._sched ? Arena3D._sched(() => { if (this.G) V.flyNewHand(1, V.pileEl('p'), 0); }, 280) : setTimeout(() => { if (this.G) V.flyNewHand(1, V.pileEl('p'), 0); }, 280)); }
      } else this.draw('p', 1, 1);
      /* v117-live-modal-timer */
      Clock.turn(() => {
        if (!this.G || this.G.ph !== 'main' || (this.busy && !this._isPlayerInputOpen())) return;
        this.G.tm = Math.max(0, (this.G.tm ?? 60) - 1);
        V.syncTimer();
        if (this.G.tm <= 0) { V.abortOpenInput?.(); this.endCheck('p'); }
      });
    } else {
      this.G.ph = 'ai'; this.setBusy(true);
      this.log(`第${this.G.t}回 電腦回合`, 'a');
      this.draw('a', 1, 1); V.render();
      this.runAI();
    }
  },
  async useStadium(remote = false) {
    if (!this.G || !this.G.sta) return;
    if (this.G.sta !== '桌台市') { if (!remote) V.toast(`「${this.G.sta}」為被動競技場效果，無需手動點擊發動`); return; }
    if (!remote) {
      if (this.G.ph !== 'main') { V.toast(this._phMsg(this.G, '發動競技場')); FX.shake($('sta-dock')); return; }
      if (this.busy) return;
      if (this.G.q.staU) { V.toast(`競技場「${this.G.sta}」本回合已發動過 (1/1)`); FX.shake($('sta-dock')); return; }
      if (!this.G.p.dk.length) { V.toast('牌庫已空，無法發動競技場'); FX.shake($('sta-dock')); return; }
    }
    this.setBusy(true); this.G.candy = null; V.swapMode = null; this.G.q.staU = 1; this.bonus();
    const heads = fairCoin();
    if (this.G.mode === 'pvp') {
      this.G.coinEvt = { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, by: this._pvpRole, title: `${S.d.user || '對手'} 發動「${this.G.sta}」`, heads };
      V.render();
      this.syncPvpState();
    } else V.render();
    try {
      if (await V.coin(`發動競技場「${this.G.sta}」`, heads)) {
        await this.searchDeck({ title: '桌台市正面：選擇 1 隻寶可夢加入手牌', filter: 'pokemon', max: 1, min: 0, dest: 'hand', tag: 'sta', label: '桌台市正面', emptyLog: '桌台市正面：未選擇寶可夢，已重洗牌庫' });
      } else this.log('桌台市：反面', 'p');
    } finally { this.setBusy(false); V.render(); this.syncPvpState(); }
  },
  async execDrop(idx, tk, pt, remote = false, dropRect = null) {
    if (this.busy && !remote) return;
    const g = this.G, p = g?.p, o = p?.hand?.[idx], c = o && DB[o.id];
    if (!c) return;
    if (!remote) this.emit('execDrop', { idx, tk });
    if (g.ph === 'setup') {
      /* v116-setup-pokemon-guard */
      if (c.cat !== 'pokemon' || c.st !== 0) { V.toast('只有基礎寶可夢可放入戰鬥區或備戰區'); return; }
      const _sbi = tk === 'p-act' ? -1 : Number(String(tk || '').split('-')[2]);
      if (tk === 'p-act' ? Boolean(p.act) : !(Number.isInteger(_sbi) && _sbi >= 0 && _sbi < this.getBenchMax('p') && !p.ben[_sbi])) return;
      p.hand.splice(idx, 1);
      if (tk === 'p-act') p.act = this.mon(o, 0);
      else p.ben[_sbi] = this.mon(o, 0);
      if (Arena3D?.active && Arena3D?.ready && typeof Arena3D.fxPlaceCard === 'function') {
        Arena3D.fxPlaceCard(tk, c, pt, { faceDown: false, side: 'p' });
        V.render();
      } else {
        V.render(); FX.slap(V.slotEl(tk));
      }
      this.syncPvpState();
      return;
    }
    this.setBusy(true);
    try {
      const healTag = Number(getTag(c, 'heal') || 0);
      const drawTag = Number(getTag(c, 'draw') || 0);
      const shufDrawTag = Number(getTag(c, 'shuffle_draw') || 0);

      if (c.cat === 'pokemon' && c.st === 0) {
        const bi = Number(String(tk || '').split('-')[2]);
        if (!(Number.isInteger(bi) && bi >= 0 && bi < this.getBenchMax('p') && !p.ben[bi])) return;
        p.hand.splice(idx, 1);
        p.ben[bi] = this.mon(o, g.t);
        this.bonus();
        this.log(`放置「${c.n}」至備戰 #${bi + 1}`, 'p');
        if (Arena3D?.active && Arena3D?.ready && typeof Arena3D.fxPlaceCard === 'function') {
          Arena3D.fxPlaceCard(tk, c, pt, { side: 'p' });
          V.render();
        } else {
          V.render(); FX.slap(V.slotEl(tk));
        }
      } else if (c.cat === 'energy') {
        const m = this.byKey(tk);
        p.hand.splice(idx, 1); g.q.en = 1;
        this.bonus();
        this.log(`填附 ${c.n} 至「${DB[m.id].n}」`, 'p');
        V.render();
        await FX.tuckCard(pt, V.slotEl(tk), c);
        m.en.push(o);
        V.render();
      } else if (c.cat === 'pokemon' && c.st > 0) {
        const m = this.byKey(tk), mc = m && DB[m.id], tEl = V.slotEl(tk);
        if (c.cat === 'pokemon' && c.st === 2 && mc?.cat === 'pokemon' && mc?.st === 0 && mc?.chain === c.chain) {
          const ci = g.candy ? p.hand.findIndex(x => x.u === g.candy.u) : p.hand.findIndex(x => x.id === 'rare_candy' || getTag(DB[x.id], 'rare_candy'));
          if (ci >= 0) {
            const candyObj = p.hand[ci];
            p.hand = p.hand.filter(x => x.u !== o.u && x.u !== candyObj.u);
            p.dis.push(candyObj); g.candy = null; this.bonus();
            document.querySelector(`#p-hand [data-u="${o.u}"]`)?.remove();
            document.querySelector(`#p-hand [data-u="${candyObj.u}"]`)?.remove();
            if (Arena3D?.active && Arena3D?.ready && Arena3D.fxTrainerFlash) await Arena3D.fxTrainerFlash(DB[candyObj.id], { side: 'p', targetKey: tk });
            await FX.evoDrop(c, tEl, pt, DB[candyObj.id]);
            this.doEvo('p', m, o, tk);
          }
        } else {
          p.hand.splice(idx, 1); this.bonus();
          document.querySelector(`#p-hand [data-u="${o.u}"]`)?.remove();
          await FX.evoDrop(c, tEl, pt);
          this.doEvo('p', m, o, tk);
        }
      } else if (c.id === 'rare_candy' || getTag(c, 'rare_candy')) {
        const m = this.byKey(tk), bc = m && DB[m.id], tEl = V.slotEl(tk);
        const s2Matches = p.hand.filter(h => DB[h.id]?.st === 2 && DB[h.id]?.chain === bc?.chain);
        if (s2Matches.length >= 1 && new Set(s2Matches.map(h => h.id)).size === 1) {
          const s2 = s2Matches[0];
          p.hand = p.hand.filter(x => x.u !== o.u && x.u !== s2.u);
          p.dis.push(o); g.candy = null; this.bonus();
          document.querySelector(`#p-hand [data-u="${o.u}"]`)?.remove();
          document.querySelector(`#p-hand [data-u="${s2.u}"]`)?.remove();
          if (Arena3D?.active && Arena3D?.ready && Arena3D.fxTrainerFlash) await Arena3D.fxTrainerFlash(c, { side: 'p', targetKey: tk });
          await FX.evoDrop(DB[s2.id], tEl, pt, c);
          this.doEvo('p', m, s2, tk);
        } else if (s2Matches.length > 1) {
          g.candy = { u: o.u, tk, mu: m.u, chain: bc.chain };
          V.toast('神奇糖果已就緒，請將手牌要進化的 2 階寶可夢拖上目標');
        }
      } else if (c.id === 'potion' || healTag > 0) {
        const amt = healTag || 30;
        const m = this.byKey(tk);
        p.hand.splice(idx, 1); p.dis.push(o);
        m.dmg = Math.max(0, m.dmg - amt);
        this.bonus(); FX.cast(c, pt, { side: 'p', targetKey: tk }); FX.pop(V.slotEl(tk), `+${amt}`, 'heal');
        this.log(`${c.n}回復「${DB[m.id].n}」${amt}`, 'p');
        V.render();
      } else if (c.sub === 'tool') {
        const m = this.byKey(tk);
        p.hand.splice(idx, 1);
        this.bonus();
        this.log(`裝備 ${c.n} 至「${DB[m.id].n}」`, 'p');
        V.render();
        if (Arena3D?.active && Arena3D?.ready && typeof Arena3D.fxTrainerFlash === 'function') {
          await Arena3D.fxTrainerFlash(c, { side: 'p', targetKey: tk, kind: 'tool' });
        } else {
          await FX.tuckCard(pt, V.slotEl(tk), c);
        }
        m.tool = o;
        V.render();
      } else if (getTag(c, 'counter_catch') === 'opp') {
        Arena3D.setCam('overview', 1050);
        const bi = +tk.split('-')[2], t = g.a;
        const elA = V.slotEl('a-act'), elB = V.slotEl('a-ben-' + bi);
        const rA = elA?.getBoundingClientRect(), rB = elB?.getBoundingClientRect();
        p.hand.splice(idx, 1); p.dis.push(o);
        const nw = t.ben[bi]; clearCondOn(t.act, 'switch'); t.act.cantAtkTurn = 0; t.ben[bi] = t.act; t.act = nw;
        this.bonus(); FX.cast(c, pt, { side: 'p' }); V.render();
        FX.crossSlide(V.slotEl('a-act'), V.slotEl('a-ben-' + bi), rA, dropRect || rB, dropRect ? 130 : 270);
        this.log('「' + c.n + '」換上「' + DB[nw.id].n + '」', 'p');
      } else if (c.id === 'switch_c' || c.id === 'boss' || getTag(c, 'switch')) {
        const isBoss = c.id === 'boss' || getTag(c, 'switch') === 'opp';
        if (isBoss) Arena3D.setCam('overview', 1050);
        if (!isBoss && tk === 'p-act') {
          const occ = this.benOcc('p');
          if (occ.length === 1) {
            tk = `p-ben-${occ[0].i}`;
          } else if (occ.length > 1) {
            V.swapMode = { kind: 'switch', u: o.u };
            V.toast('請從備戰區拖拉要換上場的寶可夢至戰鬥場');
            return;
          }
        }
        const bi = +tk.split('-')[2], ts = isBoss ? 'a' : 'p', t = g[ts];
        const elA = V.slotEl(ts + '-act'), elB = V.slotEl(`${ts}-ben-${bi}`);
        const rA = elA?.getBoundingClientRect(), rB = elB?.getBoundingClientRect();
        p.hand.splice(idx, 1); p.dis.push(o); if (isBoss) g.q.sup = 1;
        const nw = t.ben[bi]; clearCondOn(t.act, 'switch'); t.act.cantAtkTurn = 0; t.ben[bi] = t.act; t.act = nw;
        this.bonus(); FX.cast(c, pt, { side: 'p' }); V.render();
        FX.crossSlide(V.slotEl(ts + '-act'), V.slotEl(`${ts}-ben-${bi}`), rA, dropRect || rB, dropRect ? 130 : 270);
        this.log(`「${c.n}」換上「${DB[nw.id].n}」`, 'p');
      } else if (c.id === 'ultra_ball') {
        await this.ultraBall(idx, pt);
      } else if (c.sub === 'stadium') {
        p.hand.splice(idx, 1); g.sta = c.n; g.q.sta = 1;
        this.bonus(); if (Arena3D?.active && Arena3D?.ready && Arena3D.fxTrainerFlash) Arena3D.fxTrainerFlash(c, { side: 'p', kind: 'stadium' }); const _sev = { card: c, side: 'p', pt, handled: false }; Bus.emit('fx:stadium', _sev); if (!_sev.handled && !(Arena3D?.active && Arena3D?.ready)) FX.cast(c, pt); V.toast(`競技場「${c.n}」進場`);
        this.log(`放置競技場「${c.n}」`, 'p');
        await this.enforceLimits();
        V.render();
      } else {
        await execTagCard({ E: this, V, DB, FX, getTag, fairCoin }, { c, o, idx, pt, drawTag, shufDrawTag });
      }
    } finally {
      this.setBusy(false);
      V.render();
      this.syncPvpState();
    }
  },
  async ultraBall(ui, pt) {
    const p = this.G.p, ot = p.hand.map((o, i) => ({ o, val: i })).filter(x => x.val !== ui);
    const dis = ot.length === 2 ? ot.map(x => x.val) : await V.pick({ title: '高級球：選擇棄置 2 張手牌', items: ot, need: 2, cancel: 1, tag: 'ub' });
    if (!dis) return;
    const rs = new Set([ui, ...dis]);
    const _ubDis = dis.map(i => p.hand[i]).filter(Boolean);
    if (_ubDis.length) emitHandDiscard(globalThis.__A3D__, DB, { side: 'p', cards: _ubDis });
    p.hand.forEach((o, i) => { if (rs.has(i)) p.dis.push(o); });
    p.hand = p.hand.filter((_, i) => !rs.has(i));
    this.bonus(); FX.cast(DB.ultra_ball, pt);
    await this.searchDeck({ title: '高級球：選擇 1 隻寶可夢加入手牌', filter: 'pokemon', max: 1, min: 0, dest: 'hand', tag: 'ub', label: '高級球', emptyLog: '高級球：未選擇寶可夢，已重洗牌庫' });
  },
  doEvo(s, m, o, k) {
    m.stack.push(o); m.id = o.id; clearCondOn(m, 'evo'); m.cantAtkTurn = 0; m.abUsed = false; m.t = this.G.t;
    V.render(); FX.evoFlash(V.slotEl(k));
    this.log(`${s === 'p' ? '你' : 'AI'}進化「${DB[o.id].n}」`, s);
    if (s === 'p' && DB[o.id]?.onEvo === 'jewel_seeker') {
      const hasTera = this.mons('p').some(x => /太晶/.test(String(DB[x.m.id]?.ab?.desc || DB[x.m.id]?.ab || '')) || DB[x.m.id]?.traits?.includes('tera') || x.m.id === 'ogerpon_teal_ex');
      if (hasTera && this.G.p.dk.length) {
        setTimeout(async () => {
          const okFn = x => DB[x.id]?.cat === 'trainer';
          const picks = await V.deckPick({ title: '搜尋寶石：最多選 2 張訓練家卡加入手牌', deck: this.G.p.dk, filterFn: okFn, maxPick: 2, minPick: 0, cancel: 1, tag: 'ab' });
          if (picks !== null) {
            const got = this.takeDeck(this.G.p.dk, picks, okFn);
            /* v131-jewel-fly-guard */ got.forEach(x => { this.G.p.hand.push(x); V._flying.add(x.u); });
            this.G.p.dk = this.shuf(this.G.p.dk);
            this.log(got.length ? '搜尋寶石：入手 ' + got.map(x => DB[x.id]?.n).join('、') : '搜尋寶石：已重洗牌庫', 'p');
            V.render(); if (got.length) V.flyNewHand(got.length, V.pileEl('p'), 0);
            this.syncPvpState();
          }
        }, 120);
      }
    }
    if (DB[o.id]?.onEvo === 'infernal') {
      const got = pullFromPool(this.G[s].dk, makeCardFilter('id:e_fire', DB), 2);
      got.forEach(e => m.en.push(e));
      this.G[s].dk = this.shuf(this.G[s].dk);
      if (got.length) { this.log(`煉獄支配填附 ${got.length} 火能（已洗牌）`, s); V.render(); }
    }
  },

  async attack(s, ai, remote = false) {
    if (s === 'p' && !remote) {
      const rsn = this.whyNoAtk(ai);
      if (rsn) { V.toast(rsn); FX.shake(V.slotEl('p-act')); return; }
    }
    const opp = s === 'p' ? 'a' : 'p', att = this.G?.[s]?.act, def = this.G?.[opp]?.act;
    if (!att || !def || (this.G.t === 1 && s === this.G.f) || isCondBlocked(att, 'attack')) return;
    if (att.cantAtkTurn && att.cantAtkTurn === this.G.t) return;
    const ac = DB[att.id], dc = DB[def.id];
    let atk = this._getAtks(att)?.[ai];
    if (!atk || (atk.gx && this.G[s].gxUsed) || !this.canPay(att.en, atk.c)) return;
    this.setBusy(true);
    let committed = false;
    try {
      if (atk.genomeHacking) {
        const oppAtks = this._getAtks(def).filter(a => a && !a.genomeHacking);
        if (!oppAtks.length) { if (s === 'p') V.toast('對手戰鬥寶可夢沒有可複製的招式'); return; }
        let pi = 0;
        if (oppAtks.length > 1) {
          if (s === 'p') {
            pi = await this._pickAtkChoice(oppAtks, '【基因駭入】選擇要複製「' + dc.n + '」的招式');
            if (pi < 0) return;
          } else {
            oppAtks.forEach((a, i) => { if ((a.d || 0) > (oppAtks[pi].d || 0)) pi = i; });
          }
        }
        atk = { ...oppAtks[pi], _copied: true };
        this.log('【基因駭入】複製對手招式【' + atk.n + '】', s);
      }
      let dis = [];
      if (atk.disE) {
        if (s === 'p' && att.en.length >= atk.disE) {
          dis = await V.ePick(att, atk.disE, `【${atk.n}】確認棄置 ${atk.disE} 張能量`);
          if (!dis) return;
        } else dis = Array.from({ length: Math.min(atk.disE, att.en.length) }, (_, k) => k);
      }
      let al = null;
      const isTeraMon = mObj => { const mc = DB[mObj?.id]; return Boolean(mc?.traits?.includes?.('tera') || /太晶/.test(mc?.ab?.n || '') || /太晶/.test(mc?.ab?.desc || '')); };
      const occ = this.benOcc(opp).filter(x => !isTeraMon(x.m));
      if (atk.spread && occ.length) {
        if (s === 'p') {
          al = await V.spreadPick(atk.spread, 1);
          if (!al) return;
        } else {
          al = Array(8).fill(0); let rem = atk.spread;
          occ.map(x => ({ i: x.i, r: this.mHp(x.m) - x.m.dmg })).sort((x, y) => x.r - y.r).forEach(o => {
            const tk = Math.min(rem, Math.ceil(o.r / 10) * 10);
            al[o.i] = tk; rem -= tk;
          });
          if (rem > 0) al[occ[0].i] += rem;
        }
      }
      let disFieldSel = [];
      if (atk.disFieldBasicE) {
        /* v118-field-energy-source-tags */
        const pool = [];
        this.mons(s).forEach(x => {
          const mn = DB[x.m.id]?.n || x.m.id;
          const slotLabel = x.k.endsWith('-act') ? '出戰' : `備戰 #${Number(x.k.split('-')[2]) + 1}`;
          const maxHp = Math.max(10, this.mHp(x.m));
          const remHp = Math.max(0, maxHp - (x.m.dmg || 0));
          (x.m.en || []).forEach((eo, ei) => {
            const ec = DB[eo.id];
            if (ec?.cat === 'energy' && (ec.sub === 'basicE' || eo.id.startsWith('e_'))) {
              pool.push({ o: eo, val: { k: x.k, ei }, sub: `${slotLabel}・${mn}`, slotKey: x.k, slotLabel, monName: mn, hpTxt: `${remHp}/${maxHp} HP` });
            }
          });
        });
        if (pool.length) {
          if (s === 'p') {
            const picked = await V.pickMulti({
              title: `【${atk.n}】選擇從我方場上丟棄的基本能量（每張 ×${atk.disFieldBasicE} 傷害）`,
              items: pool, min: 0, max: pool.length, cancel: 1, perDmg: atk.disFieldBasicE
            });
            if (picked === null) return;
            disFieldSel = picked;
          } else {
            const need = Math.min(pool.length, Math.max(1, Math.ceil(Math.max(10, this.mHp(def) - def.dmg) / atk.disFieldBasicE)));
            disFieldSel = pool.slice(0, need).map(x => x.val);
          }
        }
      }
      let snipePicked = [];
      if (atk.snipeAny) {
        const allTgs = [opp + '-act', ...this.benOcc(opp).map(x => `${opp}-ben-${x.i}`)];
        const cnt = Math.min(atk.snipeAny.count || 1, allTgs.length);
        if (s === 'p') {
          for (let ti = 0; ti < cnt; ti++) {
            const remTgs = allTgs.filter(k => !snipePicked.includes(k));
            if (!remTgs.length) break;
            const bk = await V.boardPick({
              title: `【${atk.n}】點選第 ${ti + 1}/${cnt} 隻對手寶可夢造成 ${atk.snipeAny.dmg} 傷害`,
              keys: remTgs, cancel: ti === 0 ? 1 : 0
            });
            if (!bk) { if (ti === 0) return; break; }
            snipePicked.push(bk);
          }
        } else {
          const ranked = allTgs.filter(k => k.endsWith('-act') || !isTeraMon(this.byKey(k)))
            .sort((a, b) => (this.mHp(this.byKey(a)) - this.byKey(a).dmg) - (this.mHp(this.byKey(b)) - this.byKey(b).dmg));
          snipePicked = (ranked.length ? ranked : allTgs).slice(0, cnt);
        }
      }
      committed = true;
      this.G._briarHitKey = null;
      if (atk.gx) this.G[s].gxUsed = true;
      if (s === 'p') { this.bonus(); if (!remote) this.emit('attack', { ai }); }
      if (att.cond === 'confused') {
        const isHeads = await V.coin('【混亂判定】「' + ac.n + '」擲幣', fairCoin(), s);
        if (!isHeads) {
          att.dmg += 30;
          this.log('「' + ac.n + '」混亂判定反面：自傷 30 點，招式失敗！', s);
          FX.pop(V.slotEl(s + '-act'), '-30 混亂', 'weak');
          V.render();
          if (s === 'p' || this.G.mode === 'pvp') await this.endCheck(s);
          return;
        }
        this.log('「' + ac.n + '」混亂判定正面：正常發動招式', s);
      }

      const wk = dc.weak === ac.type;
      const resType = dc.res || dc.resist || dc.resistance;
      const resistVal = (resType && resType === ac.type) ? (Number(dc.resVal || dc.resistVal) || 30) : 0;
      /* v96-ogerpon-atk */
      let coinHeads = 0;
      if (atk.coinMult) {
        for (let ci = 0; ci < (atk.coinMult.flips || 1); ci++) if (fairCoin()) coinHeads++;
        this.log(`【${atk.n}】擲幣 ${atk.coinMult.flips} 次：正面 ${coinHeads} 次`, s);
      }
      const traitHit = atk.vsTraitBonus && this.mons(opp).some(x => DB[x.m.id]?.traits?.includes(atk.vsTraitBonus.trait));
      const snipeActDmg = (atk.snipeAny && snipePicked.includes(opp + '-act')) ? atk.snipeAny.dmg : 0;
      const dynBase = (atk.d || 0)
        + (atk.perBothActE ? (att.en.length + def.en.length) * atk.perBothActE : 0)
        + (atk.perSelfDmg ? att.dmg * atk.perSelfDmg : 0)
        + (atk.vsEvoBonus && dc.st > 0 ? atk.vsEvoBonus : 0)
        + (atk.perOppBen ? this.benOcc(opp).length * atk.perOppBen : 0)
        + (atk.disFieldBasicE ? disFieldSel.length * atk.disFieldBasicE : 0)
        + (atk.coinMult ? coinHeads * (atk.coinMult.perHead || 10) : 0)
        + (traitHit ? atk.vsTraitBonus.bonus : 0)
        + snipeActDmg;
      const effWk = atk.shred ? false : wk;
      const effRes = atk.shred ? 0 : resistVal;
      const hasRawDmg = dynBase > 0 || (atk.perE && att.en.length > 0) || (atk.ps && (6 - this.G[opp].prz.length) > 0);
      let dmg = hasRawDmg ? solveDamage({ base: dynBase, perE: atk.perE || 0, enCount: att.en.length, toolBonus: this.dmgBonus(att), auraBonus: this.elecBonus(s, att), prizeTaken: 6 - this.G[opp].prz.length, perPrize: atk.ps || 0, weak: effWk, resist: effRes }) : 0;
      if (dc.ab?.blockAbMon && ac.ab && !atk.shred && !atk.ignoreEff) {
        dmg = 0;
        this.log(`🛡 「${dc.n}」特性【${dc.ab.n}】完全抵擋了擁有特性寶可夢的招式傷害！`, opp);
      }
      const defMaxHp = this.mHp(def);
      const wasFull = def.dmg === 0; let endured = false; if (dc.ab?.endure && wasFull && !atk.ignoreEff && dmg >= defMaxHp) { dmg = Math.max(0, defMaxHp - 10); endured = true; }
      def.dmg += dmg; if (s === 'p') this.G.dmg += dmg;
      if (s === 'p' && this.G.q.briar && dmg > 0 && this._isTeraMon(att)) this.G._briarHitKey = 'a-act';
      let _eWaitMs = 0;
      const _atkDisE = [];
      [...dis].sort((a, b) => b - a).forEach(k => { const _eo = att.en.splice(k, 1)[0]; if (_eo) { this.G[s].dis.push(_eo); _atkDisE.push(_eo); } });
      if (_atkDisE.length) _eWaitMs = Math.max(_eWaitMs, emitEnergyDiscard(globalThis.__A3D__, DB, { side: s, slotKey: s + '-act', cards: _atkDisE }));
      if (disFieldSel.length) {
        const bySlot = {};
        disFieldSel.forEach(x => { (bySlot[x.k] ||= []).push(x.ei); });
        let _fDelay = 0;
        Object.entries(bySlot).forEach(([sk, idxs]) => {
          const tm = this.byKey(sk);
          if (!tm) return;
          const _slotDrop = [];
          [...idxs].sort((a, b) => b - a).forEach(ei => {
            if (tm.en[ei]) { const _eo = tm.en.splice(ei, 1)[0]; this.G[s].dis.push(_eo); _slotDrop.push(_eo); }
          });
          if (_slotDrop.length) { _eWaitMs = Math.max(_eWaitMs, emitEnergyDiscard(globalThis.__A3D__, DB, { side: s, slotKey: sk, cards: _slotDrop, baseDelayMs: _fDelay })); _fDelay += _slotDrop.length * 55; }
        });
        this.log(`【${atk.n}】從場上丟棄 ${disFieldSel.length} 張基本能量（×${atk.disFieldBasicE}）`, s);
      }
      if (atk.snipeAny && snipePicked.length) {
        snipePicked.forEach(bk => {
          if (!bk.startsWith(opp + '-ben-')) return;
          const bi = +bk.split('-')[2], bm = this.G[opp].ben[bi];
          if (!bm) return;
          if (isTeraMon(bm)) {
            this.log(`🛡 「${DB[bm.id]?.n}」太晶守護：備戰區免受招式傷害`, opp);
            return;
          }
          if (!al) al = Array(8).fill(0);
          al[bi] += atk.snipeAny.dmg;
        });
      }
      if (atk.accelDisBasicEBench && this.benOcc(s).length) {
        const disPool = this.G[s].dis.map((o, i) => ({ o, val: i, sub: '棄牌堆' }))
          .filter(x => DB[x.o.id]?.cat === 'energy' && (DB[x.o.id]?.sub === 'basicE' || x.o.id.startsWith('e_')));
        if (disPool.length) {
          let chosenE = [];
          if (s === 'p') {
            const pk = await V.pickMulti({
              title: `【${atk.n}】從棄牌堆選擇最多 ${atk.accelDisBasicEBench} 張基本能量附於 1 隻備戰寶可夢`,
              items: disPool, min: 0, max: Math.min(atk.accelDisBasicEBench, disPool.length), cancel: 1
            });
            if (Array.isArray(pk)) chosenE = pk;
          } else {
            chosenE = disPool.slice(0, atk.accelDisBasicEBench).map(x => x.val);
          }
          if (chosenE.length) {
            const benKeys = this.benOcc(s).map(x => `${s}-ben-${x.i}`);
            const tk = benKeys.length === 1 ? benKeys[0] : (s === 'p'
              ? await V.boardPick({ title: `【${atk.n}】點選 1 隻我方備戰寶可夢填附 ${chosenE.length} 張能量`, keys: benKeys, cancel: 0 })
              : benKeys[0]);
            const tm = tk ? this.byKey(tk) : null;
            if (tm) {
              [...chosenE].sort((a, b) => b - a).forEach(di => {
                if (this.G[s].dis[di]) { const _eo = this.G[s].dis.splice(di, 1)[0]; tm.en.push(_eo); const _ek = this.mons(s).find(x => x.m === tm)?.k; if (_ek) window.__A3D__?.fxPileTransfer?.({ from: 'discard', to: _ek, side: s, card: DB[_eo.id], isEnergy: true, dur: 420 }); }
              });
              this.log(`【${atk.n}】從棄牌堆填附 ${chosenE.length} 張基本能量至「${DB[tm.id]?.n}」`, s);
            }
          }
        }
      }
      if (atk.vsEvoDisAll && dc.st > 0 && att.en.length) {
        const _evDis = att.en.splice(0, att.en.length);
        _eWaitMs = Math.max(_eWaitMs, emitEnergyDiscard(globalThis.__A3D__, DB, { side: s, slotKey: s + '-act', cards: _evDis }));
        this.G[s].dis.push(..._evDis);
      }
      if (atk.lockRet) def.noRet = this.G.t + 1;
      if (atk.cantAtkNextTurn) att.cantAtkTurn = this.G.t + 2;
      if (atk.attachBasicEHand && this.G[s].hand.some(x => this._isBasicE(x)) && this.mons(s).length) {
        const hItems = this.G[s].hand.map((o, i) => ({ o, val: i, sub: '手牌' })).filter(x => this._isBasicE(x.o));
        let hi = hItems[0].val;
        if (s === 'p') {
          const pk = await V.pick({ title: '【' + atk.n + '】從手牌選擇 1 張基本能量', items: hItems, need: 1, cancel: 1, tag: 'en' });
          hi = (pk && pk.length) ? pk[0] : -1;
        }
        if (hi >= 0 && this.G[s].hand[hi]) {
          const mKeys = this.mons(s).map(x => x.k);
          const tk = mKeys.length === 1 ? mKeys[0] : (s === 'p' ? await V.boardPick({ title: '【' + atk.n + '】點選我方 1 隻寶可夢貼附能量', keys: mKeys, cancel: 1 }) : mKeys[0]);
          const tm = tk ? this.byKey(tk) : null;
          if (tm) {
            const eo = this.G[s].hand.splice(hi, 1)[0];
            tm.en.push(eo);
            this.log('【' + atk.n + '】從手牌填附 ' + (DB[eo.id]?.n || '') + ' 至「' + (DB[tm.id]?.n || '') + '」', s);
          }
        }
      }
      if (atk.turboEnergize && this.benOcc(s).length && this.G[s].dk.length) {
        const isBE = x => this._isBasicE(x);
        let pickedEs = [];
        if (s === 'p') {
          const uids = await V.deckPick({ title: '【' + atk.n + '】從牌庫選最多 ' + atk.turboEnergize + ' 張基本能量貼備戰怪', deck: this.G[s].dk, filterFn: isBE, maxPick: atk.turboEnergize, minPick: 0, cancel: 1, tag: 'en' });
          if (Array.isArray(uids) && uids.length) pickedEs = this.takeDeck(this.G[s].dk, uids, isBE);
        } else {
          pickedEs = pullFromPool(this.G[s].dk, isBE, atk.turboEnergize);
        }
        this.G[s].dk = this.shuf(this.G[s].dk);
        const benKeys = this.benOcc(s).map(x => s + '-ben-' + x.i);
        for (const eo of pickedEs) {
          const tk = benKeys.length === 1 ? benKeys[0] : (s === 'p' ? await V.boardPick({ title: '【' + atk.n + '】點選備戰寶可夢貼附 ' + (DB[eo.id]?.n || ''), keys: benKeys, cancel: 0 }) : benKeys[0]);
          const tm = tk ? this.byKey(tk) : null;
          if (tm) {
            tm.en.push(eo);
            window.__A3D__?.fxPileTransfer?.({ from: 'deck', to: tk, side: s, card: DB[eo.id], isEnergy: true, dur: 420 });
            this.log('【' + atk.n + '】填附 ' + (DB[eo.id]?.n || '') + ' 至「' + (DB[tm.id]?.n || '') + '」', s);
          }
        }
      }
      if (atk.drawToHandOpt && this.G[s].hand.length < atk.drawToHandOpt && this.G[s].dk.length) {
        const need = atk.drawToHandOpt - this.G[s].hand.length;
        const want = s === 'p' ? await this._confirmOpt('【' + atk.n + '】要抽 ' + need + ' 張牌補滿 ' + atk.drawToHandOpt + ' 張嗎？', '抽牌', '不抽') : (this.G[s].dk.length > 5);
        if (want) { this.draw(s, need, s === 'p' ? 1 : 0); this.log('【' + atk.n + '】抽 ' + need + ' 張補滿手牌', s); }
      }
      if (atk.searchBasicE && this.G[s].dk.length) {
        if (s === 'p') await this.searchDeck({ filter: 'basic_energy', max: atk.searchBasicE, min: 0, dest: 'hand', shuffle: true, title: `【${atk.n}】選擇最多 ${atk.searchBasicE} 張基本能量加入手牌`, label: atk.n });
        else { const got = pullFromPool(this.G.a.dk, makeCardFilter('basic_energy', DB), atk.searchBasicE); this.G.a.hand.push(...got); this.G.a.dk = this.shuf(this.G.a.dk); }
      }
      if (atk.shufEBenchHit && att.en.length >= 3 && occ.length) {
        let bk = null;
        if (s === 'p') {
          bk = await V.boardPick({ title: `【${atk.n}】可點選 1 隻對手備戰寶可夢追加 120 傷害（將 3 能量洗回牌庫），或按取消只打戰鬥場`, keys: occ.map(x => `${opp}-ben-${x.i}`), cancel: 1 });
        } else {
          bk = `${opp}-ben-${occ[0].i}`;
        }
        if (bk) {
          /* v130-shuf-energy-deck */
          const retE = att.en.splice(0, 3);
          if (retE.length && globalThis.__A3D__?.active && globalThis.__A3D__?.ready && typeof globalThis.__A3D__?.fxPileTransfer === 'function') {
            retE.forEach((eo, ri) => {
              const _ms = globalThis.__A3D__.fxPileTransfer({ from: s + '-act', to: 'deck', side: s, card: DB[eo.id], isEnergy: true, delayMs: ri * 65, dur: 420 });
              if (_ms > _eWaitMs) _eWaitMs = _ms;
            });
          }
          this.G[s].dk = this.shuf([...this.G[s].dk, ...retE]);
          const bi = +bk.split('-')[2];
          if (!al) al = Array(8).fill(0);
          al[bi] += atk.shufEBenchHit;
          this.log(`【${atk.n}】將 3 能量洗回牌庫，狙擊備戰區 ${atk.shufEBenchHit} 點傷害！`, s);
        }
      }
      if (atk.rec) att.dmg += atk.rec;
      const healed = atk.heal && att.dmg > 0 ? Math.min(atk.heal, att.dmg) : 0;
      if (healed) att.dmg -= healed;
      if (atk.healCond && att.cond) { att.cond = null; this.log(`「${ac.n}」回復所有異常狀態`, s); }
      if (atk.cond) def.cond = atk.cond;
      if (al) al.forEach((v, i) => { if (v > 0 && this.G[opp].ben[i]) { this.G[opp].ben[i].dmg += v; if (s === 'p') this.G.dmg += v; } });
      this.log(`${s === 'p' ? '你' : '電腦'}【${atk.n}】${dmg}${wk ? ' 弱點×2' : ''}${atk.ignoreEff ? '（無視效果）' : ''}`, s);
      if (endured) this.log(`🛡 「${dc.n}」發動【${dc.ab.n}】：滿血抵擋致命傷，保留 10 HP！`, opp);
      if (healed) this.log(`${s === 'p' ? '你' : '電腦'}【${atk.n}】回復 ${healed} HP`, s);
      /* v130-pre-atk-energy-wait */
      if (_eWaitMs > 0) {
        V.render();
        await this.wait(Math.min(720, Math.max(360, _eWaitMs - 60)));
      }
      Arena3D.setCam(al ? 'overview' : 'closeup', al ? 2750 : 1950);
      Arena3D.sfxAttackPre?.(ac.type);
      if (s === 'p' && this.G.mode === 'pvp') { this.G.atkEvt = { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, by: this._pvpRole, ai, dmg, wk, type: ac.type, atkName: atk.n, cid: ac.id, spread: Boolean(al), rec: atk.rec || 0, healed, al: al || null }; this.syncPvpState(); }
      if (window.__A3D__?.active && window.__A3D__?.ready) await this.wait(240);

      await FX.lunge(V.slotEl(s + '-act'), V.slotEl(opp + '-act'), dmg > 0 ? `-${dmg}${wk ? ' ×2' : ''}` : `【${atk.n}】`, wk && dmg > 0, { atkName: atk.n, card: ac, type: ac.type });
      Arena3D.sfxAttackHit?.(ac.type, wk, true);
      if (endured) FX.pop(V.slotEl(opp + '-act'), '堅毅 10HP!', 'heal');
      if (atk.rec) FX.pop(V.slotEl(s + '-act'), `-${atk.rec}`, 'weak');
      if (healed) { Arena3D.sfx?.('heal'); FX.pop(V.slotEl(s + '-act'), `+${healed}`, 'heal'); }
      if (al && al.some(v => v > 0)) {
        let _sd = 0;
        al.forEach((v, i) => {
          if (v > 0) {
            const sk = `${opp}-ben-${i}`, _d = _sd; _sd += 95;
            const _fire = () => {
              if (window.__A3D__?.active && window.__A3D__?.ready && window.__A3D__.fxSpreadHit) window.__A3D__.fxSpreadHit(sk, v);
              else FX.pop(V.slotEl(sk) || sk, `-${v}`);
            };
            if (_d === 0) _fire(); else (Arena3D._sched ? Arena3D._sched(_fire, _d) : setTimeout(_fire, _d));
          }
        });
        await this.wait(Math.min(720, 420 + _sd));
      }
      /* v130-post-lunge-dishanddraw */
      if (atk.disHandDraw) {
        const dropped = this.G[s].hand.length;
        const _dhCam = window.__A3D__?.returnToBattleCam?.(); if (_dhCam) await this.wait(360);
        const _dd = this.fxDiscardHand(s, dropped, 'discard');
        this.G[s].dis.push(...this.G[s].hand);
        this.G[s].hand = [];
        const _drawn = this.draw(s, atk.disHandDraw, _dd);
        this.log(`${s === 'p' ? '你' : '電腦'}【${atk.n}】丟棄全部 ${dropped} 張手牌並抽出 ${atk.disHandDraw} 張卡`, s);
        V.render();
        if (s === 'a' && window.__A3D__?.active && window.__A3D__?.ready) {
          await this.wait((_dd > 1 ? _dd : 0) + Math.min(_drawn, 8) * 115 + 520);
        }
              if (dropped > 0 || _drawn > 0) await this.wait(Math.min(1150, Math.max(380, (Number(_dd) || 0) + (_drawn > 0 ? 520 : 120))));
      }
      if (atk.coinDisAllE && att.en.length) {
        const flip = fairCoin();
        if (s === 'p' && this.G.mode === 'pvp') {
          this.G.coinEvt = { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, by: this._pvpRole, title: `${S.d.user || '對手'} 【${atk.n}】擲幣`, heads: flip };
          this.syncPvpState();
        }
        const heads = s === 'p' ? await V.coin(`【${atk.n}】擲硬幣（反面棄置全部能量）`, flip) : flip;
        if (!heads) {
          const n = att.en.length;
          const _cdMs = emitEnergyDiscard(globalThis.__A3D__, DB, { side: s, slotKey: s + '-act', cards: att.en });
          this.G[s].dis.push(...att.en);
          att.en = [];
          V.render();
          if (_cdMs > 0) await this.wait(Math.min(540, Math.max(280, _cdMs - 80)));
          this.log(`${s === 'p' ? '你' : '電腦'}【${atk.n}】反面：棄置全部 ${n} 張能量`, s);
          FX.pop(V.slotEl(s + '-act'), `-${n}能`, 'weak');
        } else {
          this.log(`${s === 'p' ? '你' : '電腦'}【${atk.n}】正面：保留能量`, s);
        }
      }
      V.render();
      await this.endCheck(s);
    } finally {
      if (!committed && this.G?.ph === 'main') {
        this.setBusy(false);
        V.render();
      }
    }
  },

  async checkKO(nextTurnSide = null) {
    if (!this.G || this.G.ph === 'over') return;
    const pPrizeIdx = [], aPrizeIdx = [];
    let koAnimMs = 0;
    ['p', 'a'].forEach(s => {
      const opp = s === 'p' ? 'a' : 'p', me = this.G[s], op = this.G[opp];
      const ko = (m, k) => {
        Arena3D.sfx?.('ko');
        const _ms = emitMonDiscard(globalThis.__A3D__, DB, { side: s, slotKey: k, mon: m, kind: 'ko' });
        if (_ms > 0) koAnimMs = Math.max(koAnimMs, _ms); else Arena3D.fxKO?.(k);
        const el = V.slotEl(k);
        if (el) { const r = el.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, '#f43f5e', 12); }
        const c = DB[m.id];
        let pr = this.prizeVal(c);
        if (k === this.G._briarHitKey) { pr += 1; this.G._briarHitKey = null; this.log('白蕾雅效果：額外獲得 1 張獎賞卡！', opp); }
        if (s === 'p' && (this.G.cur === 'a' || this.G.ph === 'ai' || this.G.ph === 'opp')) this.G.pKoTurn = this.G.t; if (s === 'a' && (this.G.cur === 'p' || this.G.ph === 'main')) this.G.aKoTurn = this.G.t;
        me.dis.push(...m.stack, ...m.en, ...(m.tool ? [m.tool] : []));
        this.log(`「${c.n}」氣絕！抽 ${pr} 獎賞`, 'k');
        for (let i = 0; i < pr; i++) if (op.prz.length) {
          if (opp === 'p') pPrizeIdx.push(op.prz.length - 1);
          else aPrizeIdx.push(op.prz.length - 1);
          op.hand.push(op.prz.pop());
        }
      };
      if (me.act && me.act.dmg >= Math.max(10, this.mHp(me.act))) { ko(me.act, s + '-act'); me.act = null; }
      for (let i = 0; i < me.ben.length; i++) if (me.ben[i] && me.ben[i].dmg >= Math.max(10, this.mHp(me.ben[i]))) { ko(me.ben[i], `${s}-ben-${i}`); me.ben[i] = null; }
    });
    this.G._briarHitKey = null;
    await this.enforceLimits();
    if (pPrizeIdx.length) {
      this.G.p.hand.slice(-pPrizeIdx.length).forEach(o => V._flying.add(o.u));
    }
    V.render();
    if (koAnimMs > 0) await this.wait(Math.min(720, Math.max(380, koAnimMs - 60)));
    if (aPrizeIdx.length) globalThis.__A3D__?.fxPrize?.(aPrizeIdx, 'a');
    if (pPrizeIdx.length) {
      if (window.__A3D__?.returnToBattleCam?.()) await this.wait(420);
      V.flyPrize(pPrizeIdx);
      await this.wait(1050);
    }
    const pOcc = this.benOcc('p'), aOcc = this.benOcc('a');
    const pw = !this.G.p.prz.length || (!this.G.a.act && !aOcc.length);
    const aw = !this.G.a.prz.length || (!this.G.p.act && !pOcc.length);
    if (pw) return this.finish('p', aw ? '雙殺優先獲勝' : '奪取全部獎賞或對手無怪');
    if (aw) return this.finish('a', '對手達成獲勝條件');

    if (this.G.mode === 'pvp') {
      const oppRole = this._pvpRole === 'host' ? 'guest' : 'host';
      const ntRole = nextTurnSide ? (nextTurnSide === 'p' ? this._pvpRole : oppRole) : null;
      if (!this.G.p.act && pOcc.length) {
        this.G.pendingPromote = this._pvpRole;
        if (ntRole) this.G.pendingNextTurn = ntRole;
        this.setBusy(false);
        this.log('我方戰鬥寶可夢氣絕，請從備戰區拖拉或點擊寶可夢補位', 'k');
        V.render();
        this.syncPvpState();
        return;
      }
      if (!this.G.a.act && aOcc.length) {
        this.G.pendingPromote = oppRole;
        if (ntRole) this.G.pendingNextTurn = ntRole;
        this.G.ph = 'opp'; this.G.turnRole = oppRole;
        this.setBusy(true);
        this.log('等待對手選擇備戰寶可夢補位', 'a');
        V.render();
        this.syncPvpState();
        return;
      }
      if (nextTurnSide) this.nextTurn(nextTurnSide);
      else V.render();
      return;
    }

    if (!this.G.a.act && aOcc.length) {
      aOcc.sort((x, y) => y.m.en.length - x.m.en.length);
      const aiBi = aOcc[0].i, rAiB = V.slotEl(`a-ben-${aiBi}`)?.getBoundingClientRect();
      this.G.a.act = aOcc[0].m; this.G.a.ben[aiBi] = null;
      V.render(); FX.crossSlide(V.slotEl('a-act'), null, null, rAiB);
    }
    if (!this.G.p.act && pOcc.length) {
      this.G.pendingPromote = 'p';
      this.setBusy(false);
      this.log('我方戰鬥寶可夢氣絕，請從備戰區拖拉或點擊寶可夢上場補位', 'k');
      V.render();
      await new Promise(r => { this._promoWait = r; });
    }
    if (this.G && this.G.ph !== 'over') {
      if (nextTurnSide) this.nextTurn(nextTurnSide);
      else V.render();
    }
  },
  async endCheck(s, remote = false) {
    V.cleanDrag();
    if (!this.G || this.G.ph === 'over') return;
    this.G._briarHitKey = null;
    const _au = calcAura(this.G, DB);
    if (!_au.lockTool && this.G[s]?.act?.tool && getTag(DB[this.G[s].act.tool.id], 'end_turn_discard_e_active')) {
      const _disEs = this.G[s].dis.map((o, i) => ({ o, val: i, sub: '棄牌堆' })).filter(x => this._isBasicE(x.o));
      if (_disEs.length) {
        let _pi = _disEs[0].val;
        if (s === 'p' && !remote) {
          const _pk = await V.pick({ title: '力量沙漏：選擇 1 張基本能量附於戰鬥寶可夢（或取消）', items: _disEs, need: 1, cancel: 1, tag: 'en' });
          _pi = (_pk && _pk.length) ? _pk[0] : -1;
        }
        if (_pi >= 0 && this.G[s].dis[_pi]) {
          const _eo = this.G[s].dis.splice(_pi, 1)[0];
          this.G[s].act.en.push(_eo);
          window.__A3D__?.fxPileTransfer?.({ from: 'discard', to: s + '-act', side: s, card: DB[_eo.id], isEnergy: true, dur: 400 });
          this.log('力量沙漏：從棄牌區填附 ' + (DB[_eo.id]?.n || '') + ' 至「' + (DB[this.G[s].act.id]?.n || '') + '」', s);
        }
      }
    }
    if (!_au.lockTool) {
      this.mons(s).forEach(({ m, k }) => {
        if (m.tool && getTag(DB[m.tool.id], 'tm_discard_eot')) {
          const _tl = m.tool; m.tool = null; this.G[s].dis.push(_tl);
          window.__A3D__?.fxPileTransfer?.({ from: k, to: 'discard', side: s, card: DB[_tl.id], dur: 380 });
          this.log('回合結束：丟棄「' + (DB[_tl.id]?.n || '') + '」', s);
        }
      });
    }
    if (s === 'p' && !remote) this.emit('endTurn', {});
    runBetweenTurnConditions({ G: this.G, DB, FX, V, fairCoin, log: (msg, sd) => this.log(msg, sd) }, s);
    V.render();
    await this.checkKO(s === 'p' ? 'a' : 'p');
  },
  async retreat(remote = false, targetBi = null, dropRect = null) {
    if (!remote) {
      const rsn = this.whyNoRetreat();
      if (rsn) { V.toast(rsn); FX.shake(V.slotEl('p-act')); return; }
    }
    const p = this.G?.p, pOcc = p ? this.benOcc('p') : [];
    if (!p || !p.act || !pOcc.length) return;
    const cost = this.retCost(p.act);
    this.setBusy(true);
    try {
      let dis = [];
      if (cost > 0) {
        const types = this.enTypes(p.act);
        if (p.act.en.length > cost && new Set(types).size > 1) {
          dis = await V.ePick(p.act, cost, '撤退：選擇棄置能量');
          if (!dis) return;
        } else dis = Array.from({ length: cost }, (_, k) => k);
      }
      let bi = (targetBi !== null && p.ben[targetBi]) ? targetBi : pOcc[0].i;
      if (targetBi === null && pOcc.length > 1) {
        const tk = await V.boardPick({ title: '撤退：直接點擊備戰區要換上場的寶可夢', keys: pOcc.map(x => `p-ben-${x.i}`) });
        if (!tk) return;
        bi = +tk.split('-')[2];
      }
      if (!remote) this.emit('retreat', { dis, bi });
      const rA = V.slotEl('p-act')?.getBoundingClientRect(), rB = V.slotEl(`p-ben-${bi}`)?.getBoundingClientRect();
      /* v130-retreat-energy-discard */
      const _retDis = [];
      [...dis].sort((a, b) => b - a).forEach(k => { const _eo = p.act.en.splice(k, 1)[0]; if (_eo) { p.dis.push(_eo); _retDis.push(_eo); } });
      if (_retDis.length) {
        Arena3D.sfx?.('retreatEnergy');
        const _retMs = emitEnergyDiscard(globalThis.__A3D__, DB, { side: 'p', slotKey: 'p-act', cards: _retDis });
        V.render();
        if (_retMs > 0) await this.wait(Math.min(540, Math.max(280, _retMs - 80)));
      }
      Arena3D.sfx?.('retreatBack', { delay: 0 });
      Arena3D.sfx?.('retreatFlip', { delay: 0.10 });
      Arena3D.sfx?.('benchLand', { delay: 0.28 });
      clearCondOn(p.act, 'retreat'); p.act.cantAtkTurn = 0; const nw = p.ben[bi]; p.ben[bi] = p.act; p.act = nw;
      this.G.q.ret = 1; this.bonus();
      V.render();
      FX.crossSlide(V.slotEl('p-act'), V.slotEl(`p-ben-${bi}`), rA, dropRect || rB, dropRect ? 130 : 270);
      this.log(`撤退換上「${DB[nw.id].n}」`, 'p');
      this.syncPvpState();
    } finally {
      this.setBusy(false);
      V.render();
    }
  },
  async sb(act, val) {
    if (!this.G || this.G.ph === 'over') return;
    if (act === 'dA' && this.G.a.act) this.G.a.act.dmg += val;
    if (act === 'dP' && this.G.p.act) this.G.p.act.dmg += val;
    if (act === 'dr') this.draw('p', val, 1);
    if (act === 'condP' && this.G.p.act) this.G.p.act.cond = val === 'clear' ? null : val;
    if (act === 'condA' && this.G.a.act) this.G.a.act.cond = val === 'clear' ? null : val;
    await this.checkKO(); V.render();
  },
  _showFinishModal(ok, rs, isPvp = false) {
    Arena3D.sfx?.(ok ? 'victory' : 'defeat');
    const dk = S.d.decks.find(x => x.id === this.G?.pd?.id);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    V.modal(`<div style="text-align:center"><h2 style="font-size:21px;color:${ok ? 'var(--gold)' : '#fda4af'}">${ok ? '對戰勝利' : '對戰落敗'}</h2><div style="font-size:12px;color:var(--tx2);margin-top:3px">${esc(rs)}</div></div><div class="col" style="background:var(--s2);padding:9px;border-radius:8px;font-size:12px"><div class="btw"><span>回合 / 累計傷害</span><strong class="mono">${this.G.t} 回 / ${this.G.dmg} 傷</strong></div><div class="btw"><span>總勝率</span><strong class="mono">${S.wr(S.d.w, S.d.l)} · ${S.d.w}勝${S.d.l}負</strong></div><div class="btw"><span>${esc(this.G.pd?.n || '')}</span><strong class="mono" style="color:#6ee7b7">${dk ? S.wr(dk.w || 0, dk.l || 0) : '0%'}</strong></div></div><div id="rm-invite" style="display:none"></div><div class="g2"><button class="btn btn-p" id="btn-rematch" data-a="${isPvp ? 'rematchPvp' : 'rematch'}">再嚟一鋪</button><button class="btn" data-a="toLobby">離開回大廳</button></div><div id="rm-wait" style="text-align:center;font-size:11px;color:var(--tx3)"></div>`, 1);
    if (isPvp) this.syncRematchUI(Net._roomData);
  },
  _recordResult(ok) {
    if (this._spectating || !this.G) return;
    const key = this.G.mode === 'pvp' ? ('pvp_' + this.G.seed) : null;
    if (key && this._recordedOverKey === key) return;
    if (key) this._recordedOverKey = key;
    const dk = S.d.decks.find(x => x.id === this.G.pd?.id);
    if (ok) { S.d.w++; if (dk) dk.w = (dk.w || 0) + 1; } else { S.d.l++; if (dk) dk.l = (dk.l || 0) + 1; }
    S.d.hist.unshift({ w: ok, dk: this.G.pd?.n || '牌組', t: this.G.t || 0, d: this.G.dmg || 0 });
    if (S.d.hist.length > 12) S.d.hist.pop();
    S.save();
    if (typeof this.onProfileDirty === 'function') this.onProfileDirty();
  },
  finish(w, rs) {
    if (this._spectating) return;
    clearTimeout(this._bonusSyncTimer); this._bonusSyncTimer = null; Clock.clear(); V.cleanDrag(); this.G.ph = 'over'; this.setBusy(false);
    const ok = w === 'p', dk = S.d.decks.find(x => x.id === this.G.pd.id);
    const isPvp = this.G.mode === 'pvp';
    if (isPvp) {
      const oppRole = this._pvpRole === 'host' ? 'guest' : 'host';
      this.G.winner = ok ? this._pvpRole : oppRole;
      this.G.endReason = rs;
      this.syncPvpState();
    }
    this._recordResult(ok);
    V.render();
    this._showFinishModal(ok, rs, isPvp);
  },
  async runAI() {
    const g = this.G, a = g?.a, lv = g?.lv || 'smart';
    if (!g || !a) return;
    let attacked = false;
    try {
      await this.wait(360);
      if (this.G !== g || g.ph !== 'ai') return;
      /* 1. Bench basics (strict Pokemon + dynamic benchMax) */
      for (let i = a.hand.length - 1; i >= 0; i--) {
        const maxA = this.getBenchMax('a');
        const sl = a.ben.findIndex((x, idx) => idx < maxA && !x);
        if (sl < 0) break;
        const hc = DB[a.hand[i].id];
        if (hc?.cat === 'pokemon' && hc.st === 0) {
          a.ben[sl] = this.mon(a.hand.splice(i, 1)[0], g.t);
          this.log(`[電腦] 從手牌放置「${DB[a.ben[sl].id].n}」至備戰區`, 'a');
          if (Arena3D?.active && Arena3D?.ready && typeof Arena3D.fxPlaceCard === 'function') {
            V.render();
            await Arena3D.fxPlaceCard(`a-ben-${sl}`, DB[a.ben[sl].id], null, { side: 'a' });
            await this.wait(120);
          } else {
            V.render(); FX.slap(V.slotEl(`a-ben-${sl}`)); await this.wait(200);
          }
        }
      }
      /* 1.5 Stadium Coin Flip (ONLY active stadium: 桌台市; never early-return on passive stadiums!) */
      if (g.sta === '桌台市' && !g.q.staU && a.dk.length > 0) {
        g.q.staU = 1; V.render();
        const heads = fairCoin();
        await V.coin(`電腦發動競技場「${g.sta}」`, heads, 'a');
        if (heads) {
          await this.searchDeck({ side: 'a', filter: 'pokemon', max: 1, dest: 'hand', label: '[電腦] 桌台市正面' });
        } else this.log('[電腦] 桌台市：反面', 'a');
        V.render(); await this.wait(200);
      }
      /* 2. Evolution (Standard & Master) */
      if (lv !== 'easy' && g.t > 2) {
        for (const x of this.mons('a')) {
          if (!this.canEvo(x.m)) continue;
          const ei = a.hand.findIndex(h => DB[h.id]?.cat === 'pokemon' && DB[h.id]?.from && DB[h.id].from === DB[x.m.id]?.n);
          if (ei >= 0) {
            const evoObj = a.hand.splice(ei, 1)[0];
            await FX.evoDrop(DB[evoObj.id], V.slotEl(x.k), { x: innerWidth / 2, y: 20 });
            this.doEvo('a', x.m, evoObj, x.k);
            await this.wait(200);
          }
        }
      }
      /* 3. Master: Potion on damaged active */
      if (lv === 'hard' && a.act && a.act.dmg >= 30) {
        const pi = a.hand.findIndex(h => h.id === 'potion');
        if (pi >= 0) {
          const o = a.hand.splice(pi, 1)[0]; a.dis.push(o); a.act.dmg = Math.max(0, a.act.dmg - 30);
          FX.cast(DB.potion, { x: innerWidth / 2, y: 24 }, { side: 'a', targetKey: 'a-act' });
          FX.pop(V.slotEl('a-act'), '+30', 'heal');
          this.log('[AI] 傷藥回復 30', 'a'); V.render(); await this.wait(260);
        }
      }
      /* 4. Attach energy */
      const ei = a.hand.findIndex(h => DB[h.id]?.cat === 'energy');
      if (ei >= 0 && a.act && !g.q.en) {
        const o = a.hand.splice(ei, 1)[0]; g.q.en = 1;
        this.log('[AI] 填附能量', 'a'); V.render();
        await FX.bezierEnergy({ x: innerWidth / 2, y: 18 }, V.slotEl('a-act'), DB[o.id].type);
        a.act.en.push(o); V.render();
      }
      /* 5. Professor's Research when low hand */
      if (lv !== 'easy' && a.hand.length <= 3 && !g.q.sup && !(g.t === 1 && g.f === 'a')) {
        const ri = a.hand.findIndex(h => h.id === 'research');
        if (ri >= 0) {
          const u = a.hand.splice(ri, 1)[0]; a.dis.push(u, ...a.hand); a.hand = [];
          g.q.sup = 1; this.draw('a', 7, 1);
          FX.cast(DB.research, { x: innerWidth / 2, y: 36 }, { side: 'a' });
          this.log('[AI] 博士的研究', 'a'); V.render(); await this.wait(320);
        }
      }
      /* 6. Attack evaluation */
      if (a.act && g.p.act && !(g.t === 1 && g.f === 'a') && !isCondBlocked(a.act, 'attack')) {
        const ac = DB[a.act.id], dc = DB[g.p.act.id], rem = this.mHp(g.p.act) - g.p.act.dmg;
        if (ac && dc) {
          let bi = -1, bs = -1;
          if (!(a.act.cantAtkTurn && a.act.cantAtkTurn === g.t)) this._getAtks(a.act).forEach((k, i) => {
            if ((k.gx && a.gxUsed) || !this.canPay(a.act.en, k.c)) return;
            const _resT = dc.res || dc.resist || dc.resistance;
            const _resV = (_resT && _resT === ac.type) ? (Number(dc.resVal || dc.resistVal) || 30) : 0;
            const baseD = (k.d || 0) + (k.disFieldBasicE ? k.disFieldBasicE : 0) + (k.snipeAny ? k.snipeAny.dmg : 0);
            const dmg = baseD > 0 ? solveDamage({ base: baseD, perE: k.perE || 0, enCount: a.act.en.length, toolBonus: this.dmgBonus(a.act), auraBonus: this.elecBonus('a', a.act), prizeTaken: 6 - g.p.prz.length, perPrize: k.ps || 0, weak: dc.weak === ac.type, resist: _resV }) : 0;
            const sc = lv === 'easy' ? 1 : (dmg >= rem && dmg > 0 ? 10000 + dmg : dmg + (k.spread || 0) + (k.disHandDraw ? 15 : 0) - (k.disE || 0) * 15);
            if (sc > bs) { bs = sc; bi = i; }
          });
          if (bi >= 0) {
            attacked = true;
            await this.attack('a', bi);
          }
        }
      }
    } catch (err) {
      console.error('[runAI] error recovered:', err);
    } finally {
      if (this.G === g && g.ph === 'ai') {
        if (!attacked) this.log('[AI] 結束回合', 'a');
        await this.endCheck('a');
      }
    }
  }
};
