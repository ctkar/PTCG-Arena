import { cleanDeckAlias, deckDisplayName, isDeckPinned, sortDecksByPin, MAX_DECK_ALIAS_LEN } from './deck-meta.js?v=144';
import { normalizeFriendCode, isValidFriendCode } from './social.js?v=144';
import { $, qAll, esc, safeUrl, SUB, I, orb, ORB_ICO, stCls, isRot, DB, PRESETS, S, loadExternalCards, toLowArt, toHighArt, isCorsArt, corsAttr, makeArtFbSvg, preloadDeckArts, fairCoin, searchCards } from './data.js?v=144';
import { attachTouchTrack, destroyTouchTracks } from './touch-track.js?v=144';
import { computeRemainingSeconds, MAX_TURN_SEC } from './pvp-perms.js?v=144';
import { Arena3D } from './arena3d.js?v=144';
import { FX, bindArtRenderer, isRot as isViewportRot, toRotPt } from './fx.js?v=144';
import { Clock, E, bindView } from './engine.js?v=144';
import { Net } from './net.js?v=144';
import { Bus } from './bus.js?v=144';
import { isOppPhase, phaseLabel, isCondBlocked } from './fsm.js?v=144';
import { initMobileShell } from './mobile-shell.js?v=144';

import { markHandFlying, landHandCard } from './hand-bridge.js?v=144';

export const V = {
  ed: null, uh: [], fC: 'all', fE: 'all', slots: {}, swapMode: null, boardSel: null, _flying: new Set(),

  fName(c) {
    if (!c) return '';
    if (c.cat !== 'pokemon') return `<span style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.n)}</span>`;
    const m = c.n.match(/^(.*?)\s*(ex|GX)$/);
    return `<span class="pk-n"><span>${esc(m ? m[1] : c.n)}</span>${m ? `<i class="ex-i">${m[2]}</i>` : ''}</span>`;
  },
  art(c, foil = 0, mode = 'slot') {
    if (!c) return '';
    const cu = S.d?.art?.[c.id];
    const dexNum = Number(c.dex) > 0 ? Math.floor(Number(c.dex)) : 0;
    const pokeApi = dexNum ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNum}.png` : '';
    const scanUrl = safeUrl(cu?.url) || safeUrl(c.artUrl);
    if (mode === 'detail' && scanUrl && !(cu?.url && cu.crop)) {
      const fb = this.art(c, foil, 'slot');
      return `<img class="det-scan" src="${esc(toHighArt(scanUrl))}" ${corsAttr(scanUrl)} referrerpolicy="no-referrer" alt="${esc(c.n)}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"/><div style="display:none">${fb}</div>`;
    }
    const url = (mode === 'slot' && c.cat === 'pokemon' && !cu?.url && pokeApi) ? pokeApi : (scanUrl || pokeApi);
    const isScan = /pokemon-card\.com|pokemontcg\.io/i.test(url);
    const doCrop = cu?.url ? !!cu.crop : (isScan && c.cat !== 'energy');
    const onErr = pokeApi && url !== pokeApi
      ? `if(!this.dataset.fbk){this.dataset.fbk='1';this.removeAttribute('data-crop');this.src='${pokeApi}';return;}this.style.display='none';this.nextElementSibling.style.display='flex'`
      : `this.style.display='none';this.nextElementSibling.style.display='flex'`;
    const inn = url
      ? `<img src="${esc(mode === 'detail' ? toHighArt(url) : toLowArt(url))}" ${corsAttr(url)} referrerpolicy="no-referrer" ${doCrop ? 'data-crop="1"' : ''} alt="${esc(c.n)}" loading="lazy" onerror="${onErr}"/><div class="tr-ph" style="display:none">${esc(c.n)}</div>`
      : c.cat === 'energy' ? orb(c.type, 32) : `<div class="tr-ph">${SUB[c.sub] || ''}<br/>${esc(c.n)}</div>`;
    return `<div class="art ${c.cat === 'trainer' ? 'aw-' + c.sub : 'aw-' + (c.type || 'colorless')} ${foil && c.ex ? 'foil' : ''}">${inn}</div>`;
  },
  stgBadge(c) {
    if (!c || c.cat !== 'pokemon') return '';
    const lbl = c.st === 0 ? '基礎' : `${c.st}階`;
    return `<span class="stg stg-${c.st}">${lbl}</span>`;
  },
  matchupArrows(c, oppC = null) {
    if (!c || c.cat !== 'pokemon' || !E.G) return '';
    const oc = oppC || (E.G.a?.act ? DB[E.G.a.act.id] : null);
    if (!oc || oc.cat !== 'pokemon') return '';
    const up = oc.weak && oc.weak === c.type ? '<span class="mu-up" title="屬性克制 ×2">▲</span>' : '';
    const dn = c.weak && c.weak === oc.type ? '<span class="mu-dn" title="被對手克制 ×2">▼</span>' : '';
    return up + dn;
  },
  dmgHtml(base, live, spread = 0, wk = 1) {
    const sp = spread ? `+${spread}` : '';
    if (wk > 1 && live > base) {
      return `<span class="row" style="gap:3px;flex-shrink:0" title="原傷 ${base} ×2"><span class="mu-up mu-pulse">▲</span><strong class="mono" style="color:#4ade80;font-size:13px">${live}${sp}</strong></span>`;
    }
    return `<strong class="mono" style="color:${live > base ? '#6ee7b7' : 'var(--gold)'};font-size:13px;flex-shrink:0">${live}${sp}</strong>`;
  },
  enTuck(enObjs, toolObj = null, slotKey = '', toolUsed = false) {
    const all = [];
    (enObjs || []).forEach(e => all.push({ kind: 'en', o: e, c: DB[e.id] }));
    if (toolObj && DB[toolObj.id]) all.push({ kind: 'tool', o: toolObj, c: DB[toolObj.id] });
    if (!all.length) return '';
    const isH = all.length >= 4;
    return all.map((it, idx) => {
      const z = 9 - idx, ai = idx + 1;
      if (it.kind === 'tool') {
        return `<span class="att-card att-tool ${isH ? 'att-h' : ''} ${toolUsed ? 'is-used' : ''}" data-a="toolToggle" data-v="${esc(slotKey)}" style="--ai:${ai};z-index:${z}" title="點擊手動發動：${esc(it.c.n)}"><span class="att-hdr"><span>${esc(it.c.n)}</span><span>${toolUsed ? '已發動' : '道具'}</span></span></span>`;
      }
      const t = it.c?.type || 'colorless';
      return `<span class="att-card en-card-${t} ${isH ? 'att-h' : ''}" style="--ai:${ai};z-index:${z}"><span class="att-hdr"><span class="row" style="gap:2px">${orb(t, 12)}<span>${esc(it.c?.n || '')}</span></span>${all.length > 1 && idx === all.length - 1 ? `<span class="en-tuck-cnt">×${enObjs.length}</span>` : ''}</span></span>`;
    }).join('');
  },
  card(c, sub = '', inBat = false) {
    if (!c) return '';
    const cu = S.d?.art?.[c.id];
    const scanUrl = safeUrl(cu?.url) || safeUrl(c.artUrl);
    const foot = sub
      ? `<span style="font-size:8px;color:#e9d5ff;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(sub)}</span>`
      : c.cat === 'pokemon' ? this.stgBadge(c) : `<span style="font-size:8px;color:var(--tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.sub ? SUB[c.sub] : '能量')}</span>`;
    const mu = inBat ? this.matchupArrows(c) : '';
    const fb = `<div class="stripe ${stCls(c)}"></div><div class="col c-body"><div class="btw c-top"><div class="row c-title">${c.cat === 'pokemon' ? this.stgBadge(c) : ''}${this.fName(c)}${mu}</div>${c.cat === 'energy' ? `<span class="e-tag">${I.hex(8)}能量</span>` : c.hp ? `<span class="mono" style="color:var(--gold);font-weight:900;font-size:8.5px;flex-shrink:0">${c.hp}</span>` : ''}</div>${this.art(c, 1, 'slot')}<div class="btw c-foot"><span class="badge mono" style="font-size:8px;padding:1px 3px">${c.era}</span>${foot}</div></div>`;
    if (scanUrl && !(cu?.url && cu.crop)) {
      const ov = mu ? `<div class="card-ov"><span style="background:rgba(9,19,38,.86);border-radius:4px;padding:1px 3px;display:inline-flex;gap:1px">${mu}</span></div>` : '';
      const subEl = sub ? `<div class="card-sub">${esc(sub)}</div>` : '';
      return `<div class="card-full ${c.ex ? 'foil' : ''}"><img class="full-scan" src="${esc(window.__ptcgBlobMap?.get(toLowArt(scanUrl)) || toLowArt(scanUrl))}" data-orig="${esc(toLowArt(scanUrl))}" data-hi="${esc(toHighArt(scanUrl))}" data-fb="${esc(makeArtFbSvg(c))}" ${window.__ptcgBlobMap?.has(toLowArt(scanUrl)) ? '' : corsAttr(scanUrl)} referrerpolicy="no-referrer" alt="${esc(c.n)}" loading="eager" decoding="sync" onload="this.style.opacity='1'" onerror="window.__ptcgImgErr?.(this)"/><div class="card-fb">${fb}</div>${ov}${subEl}</div>`;
    }
    return fb;
  },
  cardDetail(id, withEdit = 0, slotKey = '') {
    const c = DB[id], cu = S.d.art?.[id] || { url: '', crop: 0 };
    if (!c) return '';
    const g = E.G;
    const isOppSlot = slotKey.startsWith('a-');
    const oppC = g ? (isOppSlot ? (g.p?.act ? DB[g.p.act.id] : null) : (g.a?.act ? DB[g.a.act.id] : null)) : null;
    const mu = g ? this.matchupArrows(c, oppC) : '';
    const m = slotKey && g ? E.byKey(slotKey) : null;
    const aura = g && E.getAura ? E.getAura() : { lockAbility: false, lockTool: false };
    const wk = oppC && oppC.weak === c.type ? 2 : 1;
    const tlB = m ? E.dmgBonus(m) + E.elecBonus(isOppSlot ? 'a' : 'p', m) : 0;
    const oppPrz = g ? (isOppSlot ? g.p.prz.length : g.a.prz.length) : 6;
    const maxHp = m ? Math.max(10, E.mHp(m)) : (c.hp || 0);
    const curHp = m ? Math.max(0, maxHp - (m.dmg || 0)) : maxHp;
    const hpBadge = c.hp ? (m
      ? `<span class="mono" style="color:${m.dmg ? '#fb7185' : 'var(--gold)'};font-weight:900">HP ${curHp}/${maxHp}</span>`
      : `<span class="mono" style="color:var(--gold);font-weight:900">HP ${c.hp}</span>`) : '';
    let liveBar = '';
    if (m) {
      const condMap = { paralyzed: '麻痺', asleep: '睡眠', confused: '混亂', burned: '灼傷', poisoned: '中毒' };
      const stTags = [];
      if (m.cond) stTags.push(`<span class="badge b-warn">${condMap[m.cond] || esc(m.cond)}</span>`);
      if (m.noRet && g && m.noRet >= g.t) stTags.push('<span class="badge b-warn">無法撤退</span>');
      if (m.abUsed) stTags.push('<span class="badge">特性本回已用</span>');
      const enHtml = m.en?.length
        ? `<span class="row" style="gap:2px;flex-wrap:wrap">${m.en.map(e => orb(DB[e.id]?.type || 'colorless', 14)).join('')}<span class="mono" style="font-size:10px;color:var(--gold);margin-left:2px">×${m.en.length}</span></span>`
        : '<span style="color:var(--tx2)">無</span>';
      const toolHtml = m.tool && DB[m.tool.id]
        ? `<span style="color:#e9d5ff;font-weight:700">${esc(DB[m.tool.id].n)}${aura.lockTool ? '（已封鎖）' : ''}</span>`
        : '<span style="color:var(--tx2)">無</span>';
      liveBar = `<div class="col" style="gap:4px;background:rgba(15,23,42,.82);border:1px solid rgba(148,163,184,.28);padding:6px 8px;border-radius:7px;font-size:10.5px">
        <div class="row" style="gap:6px;align-items:center"><span style="color:var(--tx2);min-width:34px">能量</span>${enHtml}</div>
        <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><span style="color:var(--tx2);min-width:34px">狀態</span>${stTags.length ? stTags.join('') : '<span style="color:#86efac">正常</span>'}</div>
        <div class="row" style="gap:6px;align-items:center"><span style="color:var(--tx2);min-width:34px">裝備</span>${toolHtml}</div>
      </div>`;
    }
    let abHtml = '';
    if (c.ab) {
      const abTxt = typeof c.ab === 'object' ? ((c.ab.n || c.ab.name || '') + (c.ab.desc ? '：' + c.ab.desc : '')) : String(c.ab);
      if (m && slotKey.startsWith('p-') && c.abAct) {
        const abRsn = E.whyNoAbility(slotKey);
        const canAb = !abRsn;
        abHtml = `<div ${canAb ? `data-a="useAb" data-v="${slotKey}"` : ''} style="padding:6px 8px;border-radius:7px;font-size:10.5px;border:1px solid ${canAb ? '#22c55e' : 'rgba(148,163,184,.25)'};background:${canAb ? 'rgba(34,197,94,.18)' : 'rgba(51,65,85,.35)'};color:${canAb ? '#fef08a' : '#94a3b8'};opacity:${canAb ? '1' : '.62'};cursor:${canAb ? 'pointer' : 'default'}">
          <div class="btw" style="gap:4px"><strong>${esc(abTxt)}</strong><span class="badge ${canAb ? 'b-ok' : ''}" style="flex-shrink:0">${canAb ? '可發動' : '不可發動'}</span></div>
          ${abRsn ? `<div style="font-size:9.5px;color:#cbd5e1;margin-top:2px">原因：${esc(abRsn)}</div>` : ''}
        </div>`;
      } else {
        const locked = Boolean(m && aura.lockAbility);
        abHtml = `<div style="padding:5px 7px;border-radius:6px;font-size:10.5px;font-weight:700;border:1px solid ${locked ? 'rgba(148,163,184,.25)' : 'rgba(250,204,21,.3)'};background:${locked ? 'rgba(51,65,85,.35)' : 'rgba(250,204,21,.08)'};color:${locked ? '#94a3b8' : 'var(--gold)'};opacity:${locked ? '.55' : '1'}">${esc(abTxt)}${locked ? '（受場地封鎖）' : ''}</div>`;
      }
    }
    const atksHtml = (m ? E._getAtks(m) : (c.atks || [])).map((a, ai) => {
      const psB = a.ps ? (6 - oppPrz) * a.ps : 0;
      const base = (a.d || 0) + psB + tlB;
      const live = base * wk;
      const dmgLabel = a.disFieldBasicE ? a.disFieldBasicE + '×'
        : a.coinMult ? (a.coinMult.perHead || 10) + '×'
        : a.perE && !a.d ? a.perE + '×'
        : a.snipeAny ? a.snipeAny.dmg + (a.snipeAny.count > 1 ? '×' + a.snipeAny.count : '')
        : String(a.d || 0);
      let stateTag = '', boxStyle = 'background:var(--s2);border:1px solid rgba(148,163,184,.2)', clickAttr = '';
      if (m) {
        if (slotKey === 'p-act') {
          const rsn = E.whyNoAtk(ai);
          if (!rsn) {
            boxStyle = 'background:rgba(34,197,94,.16);border:1.5px solid #4ade80;box-shadow:0 0 10px rgba(74,222,128,.25);cursor:pointer';
            stateTag = '<span class="badge b-ok">可發動</span>';
            clickAttr = `data-a="atk" data-v="${ai}"`;
          } else {
            boxStyle = 'background:rgba(30,41,59,.55);border:1px solid rgba(148,163,184,.18);opacity:.5;filter:grayscale(.65)';
            stateTag = `<span class="badge" style="color:#cbd5e1">${esc(rsn)}</span>`;
          }
        } else if (slotKey.startsWith('p-ben-')) {
          const okE = E.canPay(m.en, a.c);
          boxStyle = 'background:rgba(30,41,59,.55);border:1px solid rgba(148,163,184,.18);opacity:.62';
          stateTag = `<span class="badge">${okE ? '能量足夠（備戰）' : '能量不足'}</span>`;
        } else {
          const okE = E.canPay(m.en, a.c);
          boxStyle = okE ? 'background:rgba(245,158,11,.14);border:1px solid rgba(251,191,36,.5)' : 'background:rgba(30,41,59,.55);border:1px solid rgba(148,163,184,.18);opacity:.52;filter:grayscale(.6)';
          stateTag = `<span class="badge ${okE ? 'b-warn' : ''}">${okE ? '敵方能量足夠' : '敵方能量不足'}</span>`;
        }
      }
      const rightDmg = (g && !a.disFieldBasicE && !a.coinMult && !a.snipeAny && !a.disHandDraw)
        ? this.dmgHtml(base, live, a.spread, wk)
        : `<strong class="mono" style="font-size:14px;color:var(--gold)">${a.disHandDraw ? '輔助' : dmgLabel}${a.spread ? '+' + a.spread : ''}</strong>`;
      return `<div ${clickAttr} class="btw" style="${boxStyle};padding:6px 8px;border-radius:7px;gap:6px"><div style="min-width:0"><div class="row" style="gap:4px;font-weight:800;font-size:11px;flex-wrap:wrap">${a.c.map(x => orb(x, 13)).join('')} ${esc(a.n)} ${stateTag}</div><div style="font-size:9.5px;color:var(--tx2);margin-top:2px">${esc(a.desc)}</div></div>${rightDmg}</div>`;
    }).join('');
    return `<div class="btw"><div class="row" style="gap:4px;min-width:0">${c.cat === 'pokemon' ? this.stgBadge(c) : ''}${this.fName(c)}${mu}</div><div class="row" style="gap:4px;flex-shrink:0">${hpBadge}<span class="badge mono">${c.era}代</span></div></div>${this.art(c, 1, 'detail')}${liveBar}${abHtml}${atksHtml}${c.desc ? `<div style="font-size:10.5px;color:var(--tx2)">${esc(c.desc)}</div>` : ''}${withEdit ? `<div class="row" style="gap:4px"><input id="art-u" style="flex:1;padding:3px 6px;font-size:10px" placeholder="官方卡圖 URL..." value="${esc(cu.url)}"/><label class="row" style="font-size:10px;gap:2px"><input type="checkbox" id="art-c" ${cu.crop ? 'checked' : ''}/>裁中框</label><button class="btn btn-p" style="min-height:24px;padding:2px 7px;font-size:10px" data-a="art" data-v="${esc(id)}">換圖</button></div>` : ''}`;
  },
  slotEl(k) { return this.slots[k] || null; },
  pileEl(s) { const el = $(`dk-p-${s}`); return (el && el.getBoundingClientRect().width) ? el : $('mh-dk'); },
  prizeEl(s, idx) { const el = document.querySelector(`[data-pz="${s}-${idx}"]`); return (el && el.getBoundingClientRect().width) ? el : $('mh-pr'); },
  _launchFly(fromEl, cardEl, prize, delay, slotIdx = 0, total = 1) {
    if (!cardEl) return;
    const u = cardEl.dataset.u || '';
    if (u) this._flying.add(u);
    cardEl.style.visibility = 'hidden';
    FX.fly(fromEl, cardEl, prize, delay, () => {
      if (u) this._flying.delete(u);
      const live = u ? $('p-hand')?.querySelector(`[data-u="${u}"]`) : cardEl;
      if (live) live.style.visibility = '';
    }, slotIdx, total);
  },
  _landCard(u) {
    landHandCard($('p-hand'), this._flying, u);
  },
  _run3dReveal(added, kind, pzIdxs = []) {
    if (!added.length) return;
    markHandFlying($('p-hand'), this._flying, added.map(o => o.u));
    const fire = (tries = 0) => {
      if (window.__A3D__?.active && window.__A3D__?.ready) {
        if (kind === 'prize') window.__A3D__.fxPrize(pzIdxs, 'p', added, u => this._landCard(u));
        else window.__A3D__.fxDraw(added.length, 'p', added, u => this._landCard(u));
        setTimeout(() => added.forEach(o => { if (this._flying.has(o.u)) this._landCard(o.u); }), 3800);
      } else if (tries < 40) {
        setTimeout(() => fire(tries + 1), 60);
      } else {
        added.forEach(o => this._landCard(o.u));
      }
    };
    fire(0);
  },
  flyNewHand(count, fromEl, prize) {
    const added = E.G?.p?.hand?.slice(-count) || [];
    if (added.length) this._run3dReveal(added, 'deck');
  },
  flyPrize(pzIdxs) {
    const added = E.G?.p?.hand?.slice(-pzIdxs.length) || [];
    if (added.length) this._run3dReveal(added, 'prize', pzIdxs);
  },

  async init() {
    S.load();
    await loadExternalCards();
    document.documentElement.dataset.theme = S.d.thm || 'vibrant';
    this.setMode(S.d.mode || ((innerWidth >= 960 && innerHeight >= 580) ? 'desktop' : 'mobile'));
    addEventListener('resize', () => { if (!S.d.mode) this.setMode((innerWidth >= 960 && innerHeight >= 580) ? 'desktop' : 'mobile'); });
    $('lg-ico').innerHTML = I.ball(30);
    $('lb-ico').innerHTML = I.ball(20);
    const matBallImg = document.querySelector('.mat-ball img');
    if (matBallImg && matBallImg.dataset.fb) matBallImg.outerHTML = I.realBall();
    else if (matBallImg) matBallImg.onerror = () => { matBallImg.outerHTML = I.realBall(); };

    const h = $('p-hand');
    h.addEventListener('wheel', e => { if (e.deltaY || e.deltaX) { e.preventDefault(); h.scrollLeft += (e.deltaY || e.deltaX) * 1.4; } }, { passive: false });
    $('b-q').addEventListener('input', () => { clearTimeout(this._qTm); this._qTm = setTimeout(() => { this._libLim = 60; this.renBuilder(); }, 150); });
    document.addEventListener('pointerdown', e => { /* v98-flt-outside */ /* v141-pop-outside-guard */ if (!e.target.closest('#pop,.hcard,.ptcg-team-rail,.fslot,#ar-3d-host canvas')) this.closePop(); if (this._fltOpen && !e.target.closest('#b-flt-pop') && !e.target.closest('#b-flt-gear')) { this._fltOpen = false; this.renBuilder(); } });
    document.addEventListener('click', e => {
      const cb = e.target.closest('[data-cam-btn]');
      if (cb) Arena3D.setCam(cb.dataset.camBtn);
    });
    const isForm = t => Boolean(t?.closest?.('input,textarea,select'));
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
    document.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
    ['contextmenu', 'selectstart', 'dragstart'].forEach(ev => document.addEventListener(ev, e => { if (!isForm(e.target)) e.preventDefault(); }));

    /* Global Ghost Killer & Intuitive Outside-Tap / Esc Close listeners */
    addEventListener('blur', () => this.cleanDrag());
    addEventListener('beforeunload', () => { if (E.G?.mode === 'pvp' && E._pvpRole) Net.leaveRoom(E._pvpRole); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cleanDrag(); });
    $('modal').addEventListener('pointerdown', e => { this._mDownBg = e.target === $('modal'); });
    $('modal').addEventListener('click', e => {
      if (e.target !== $('modal') || !this._mDownBg) return;
      const m = $('modal');
      if (!m.dataset.lk) { this.closeM(); return; }
      if (m.classList.contains('mid-sheet') && !m.classList.contains('peek')) {
        m.classList.add('peek');
        if ($('btn-peek')) $('btn-peek').textContent = '展開選牌';
        this.render();
      }
    });
    addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (this._fltOpen) { this._fltOpen = false; this.renBuilder(); return; }
      if ($('pop')?.classList.contains('open')) { this.closePop(); return; }
      const m = $('modal');
      if (m?.classList.contains('open')) {
        if (!m.dataset.lk) { this.closeM(); return; }
        const cb = m.querySelector('#dp-can,#pk-can,#ep-c');
        if (cb) { cb.click(); return; }
        if (m.classList.contains('mid-sheet')) {
          const p = m.classList.toggle('peek');
          if ($('btn-peek')) $('btn-peek').textContent = p ? '展開選牌' : '收起看全場';
          this.render();
        }
        return;
      }
      if (this.boardSel?.cancel) { this.cancelBoardSel(); return; }
      if (this.swapMode || E.G?.candy) { this.swapMode = null; E.cancelCandy(); this.render(); }
    });

    this.bindDelegate();
    this._bindZoomGlobal();
    this.bindModalDrag();
    $('mbox').addEventListener('wheel', e => {
      const g = e.target.closest('.dk-row-grid');
      if (!e.defaultPrevented && g && (e.deltaY || e.deltaX)) { e.preventDefault(); g.scrollLeft += (e.deltaY || e.deltaX) * 1.4; }
    }, { passive: false });
    E.onProfileDirty = () => Net.syncProfile();
    E.onAction = null;

    const online = await Net.init(u => {
      this.syncAuthUI();
      if (u && $('v-login').classList.contains('on')) this.show('lobby');
    });
    if (online) await Net.loadCardPatches();
    this.syncAuthUI();
    this.show(S.d.user ? 'lobby' : 'login');
  },
  syncAuthUI() {
    const tag = $('lg-mode-tag'), btnTxt = $('lg-btn-txt'), adm = $('b-admin');
    if (tag) tag.textContent = Net.online ? '雲端已連線' : '離線模式';
    if (btnTxt) btnTxt.textContent = Net.online ? '使用 Google 帳號登入' : '使用 Google 帳號登入 (離線)';
    if (adm) adm.style.display = Net.isAdmin() ? 'inline-flex' : 'none';
  },
  cleanDrag(opts = {}) {
    /* v136-unified-drag-cleanup */
    const keepGhost = Boolean(opts && opts.keepGhost);
    if (!keepGhost) {
      if (this._dragSnapAnim) {
        try { this._dragSnapAnim.onfinish = null; this._dragSnapAnim.cancel(); } catch (_) {}
        this._dragSnapAnim = null;
      }
      qAll('.d-ghost').forEach(g => g.remove());
      qAll('.hcard').forEach(c => { if (c.style.visibility === 'hidden' && !this._flying.has(c.dataset.u) && !c.classList.contains('is-flying')) c.style.visibility = ''; });
      qAll('.fslot.dragging-src').forEach(s => s.classList.remove('dragging-src'));
    }
    qAll('[data-drop]').forEach(e => { e.classList.remove('drop-ok', 'drop-hv'); e.dataset.ok = '0'; });
    $('cast-zone')?.classList.remove('show', 'drop-hv');
    this._resetSlotTapState?.();
    document.body.classList.remove('ptcg-dragging');
    document.getElementById('hand-dock')?.classList.remove('hand-open', 'drop-ok', 'drop-hv');
    if (window.__A3D__?.cancelDrag) window.__A3D__?.cancelDrag?.();
    else { window.__A3D__?.clearDragArc?.(); window.__A3D__?.setDropTargets?.([]); }
  },
  cancelBoardSel() {
    if (!this.boardSel) return;
    const bs = this.boardSel;
    this.boardSel = null;
    Arena3D.setCam(E.G?.ph === 'opp' || E.G?.ph === 'ai' ? 'overview' : 'battle');
    bs.res(null);
    this.render();
  },
  setMode(m) {
    document.body.classList.remove('mode-desktop', 'mode-mobile');
    document.body.classList.add('mode-' + m);
    if ($('b-mode')) $('b-mode').textContent = m === 'desktop' ? '電腦版' : '手機版';
  },
  show(v) {
    this.cleanDrag(); this.closePop();
    if (v !== 'battle') { Clock.clear(); }
    if (v !== 'builder' && $('b-det')) $('b-det').innerHTML = '點擊左側卡牌檢視詳情或設定自訂卡圖 URL';
    qAll('.view').forEach(x => x.classList.remove('on'));
    $('v-' + v).classList.add('on');
    if (v === 'battle') document.body.classList.add('ar3d-on');
    Arena3D.setActive(v === 'battle'); if (v !== 'battle') window.__ptcgPreloadReset?.();
    if (v === 'lobby') this.renLobby();
  },
  toast(m) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = m;
    $('toasts').appendChild(t);
    setTimeout(() => t.remove(), 2000);
  },
  bindModalDrag() {
    const box = $('mbox'), modal = $('modal');
    if (!box || !modal) return;
    box.addEventListener('pointerdown', ev => {
      if (!modal.classList.contains('mid-sheet') && !modal.classList.contains('peek')) return;
      const handle = ev.target.closest('.m-drag');
      if (!handle || ev.target.closest('button') || ev.button > 0) return;
      ev.preventDefault();
      const sPt = toRotPt(ev.clientX, ev.clientY);
      const bx = Number(box.dataset.dx || 0), by = Number(box.dataset.dy || 0);
      let moved = 0;
      const mv = e => {
        const pt = toRotPt(e.clientX, e.clientY);
        const dx = pt.x - sPt.x, dy = pt.y - sPt.y;
        if (Math.hypot(dx, dy) > 4) moved = 1;
        const nx = bx + dx, ny = by + dy;
        box.dataset.dx = String(nx); box.dataset.dy = String(ny);
        box.style.transform = `translate(${nx}px,${ny}px)`;
      };
      const up = () => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if (!moved && modal.classList.contains('peek')) this.restorePeek();
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  },
  restorePeek() {
    const m = $('modal');
    if (!m || !m.classList.contains('peek')) return false;
    m.classList.remove('peek');
    const btn = $('btn-peek');
    if (btn) btn.textContent = '收起看全場';
    this.render();
    return true;
  },
  modal(h, lk = 0, opts = {}) {
    this.cleanDrag();
    const m = $('modal'), box = $('mbox');
    const keepPeek = opts.keepPeek && m.classList.contains('peek');
    const keepPos = opts.keepPeek && m.classList.contains('open');
    m.dataset.lk = lk ? '1' : '';
    m.dataset.tag = opts.tag || (keepPos ? (m.dataset.tag || '') : '');
    m.classList.toggle('mid-sheet', !!(opts.midSheet || opts.topSheet));
    if (!keepPeek) m.classList.remove('peek');
    if (!keepPos) { box.dataset.dx = '0'; box.dataset.dy = '0'; box.style.transform = ''; }
    destroyTouchTracks(box);
    box.innerHTML = h;
    m.classList.add('open');
  },
  closeM() {
    const m = $('modal'), box = $('mbox');
    destroyTouchTracks(box);
    m.classList.remove('open', 'mid-sheet', 'peek');
    m.dataset.lk = ''; m.dataset.tag = '';
    if (box) { box.dataset.dx = '0'; box.dataset.dy = '0'; box.style.transform = ''; }
  },
  openPop(id, slotKey = '') {
    if (!DB[id]) return;
    this.clearPendingSlotTap?.();
    if (this._lastSlotTap && this._lastSlotTap.k !== slotKey) this._lastSlotTap = null;
    const p = $('pop'), g = E.G, c = DB[id];
    let actBtn = '';
    if (g && slotKey.startsWith('p-') && c.abAct) {
      const abRsn = E.whyNoAbility(slotKey);
      const abName = c.ab?.n || '特性';
      if (!abRsn) actBtn += `<button class="btn btn-p" style="width:100%" data-a="useAb" data-v="${slotKey}">發動特性【${esc(abName)}】</button>`;
      else actBtn += `<button class="btn" style="width:100%;opacity:.5;filter:grayscale(.7)" disabled>特性不可發動（${esc(abRsn)}）</button>`;
    }
    if (g && slotKey.startsWith('p-ben-')) {
      const bi = +slotKey.split('-')[2];
      const isMyPromo = (g.mode === 'pvp' && g.pendingPromote === E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
      if (isMyPromo) actBtn += `<button class="btn btn-ok" style="width:100%" data-a="popSwap" data-v="${bi}">派此寶可夢上場補位</button>`;
      else if (this.swapMode?.kind === 'switch') actBtn += `<button class="btn btn-p" style="width:100%" data-a="popSwap" data-v="${bi}">與戰鬥寶可夢交替</button>`;
      else if (this.swapMode?.kind === 'retreat' || E.canRetreatNow()) actBtn += `<button class="btn" style="width:100%" data-a="popSwap" data-v="${bi}">撤退換上此寶可夢</button>`;
    }
    p.dataset.slot = slotKey || '';
    p.innerHTML = `<div class="pop-head"><div class="stripe ${stCls(c)}" style="border-radius:6px 6px 0 0;margin:-2px 0 2px"></div><div class="row" style="justify-content:flex-end;gap:4px"><button type="button" class="btn" style="min-height:22px;padding:1px 7px;font-size:10px;margin-right:auto" data-zoom="${esc(id)}" data-zslot="${esc(slotKey)}">🔍 放大看字</button><button class="btn" style="min-height:22px;padding:0 7px;font-size:10px" data-a="closePop">✕</button></div></div><div class="pop-body">${this.cardDetail(id, 0, slotKey)}</div>${actBtn ? `<div class="pop-act">${actBtn}</div>` : ''}`;
    const _pb = p.querySelector('.pop-body'); if (_pb) _pb.scrollTop = 0;
    p.scrollTop = 0;
    p.classList.add('open');
  },
  closePop() {
    const p = $('pop');
    if (p) { p.classList.remove('open'); p.innerHTML = ''; delete p.dataset.slot; }
  },
  clearPendingSlotTap() {
    if (this._slotTapTm) { clearTimeout(this._slotTapTm); this._slotTapTm = 0; }
    this._pendingSlotTap = null;
  },
  _resetSlotTapState() {
    this.clearPendingSlotTap();
    this._lastSlotTap = null;
  },
  handleMonSlotTap(k, opts = {}) {
    if (!E.G || !k) { this._resetSlotTapState(); return; }
    const m = E.byKey(k);
    if (!m) { this._resetSlotTapState(); return; }
    const now = Date.now();
    if (E.canUseAbility(k)) {
      const prev = this._lastSlotTap;
      if (prev && prev.k === k && (now - prev.at) < 460) {
        this._resetSlotTapState();
        this.closePop();
        if (opts.onAbility) opts.onAbility();
        E.useAbility(k);
        return;
      }
      const popEl = $('pop');
      const sameOpen = Boolean(popEl?.classList.contains('open') && popEl.dataset.slot === k);
      if (sameOpen) {
        this.clearPendingSlotTap();
        this._lastSlotTap = { k, at: now };
        return;
      }
      this.clearPendingSlotTap();
      this.closePop();
      this._lastSlotTap = { k, at: now };
      this._pendingSlotTap = k;
      this._slotTapTm = setTimeout(() => {
        this._slotTapTm = 0;
        if (this._pendingSlotTap !== k) return;
        this._pendingSlotTap = null;
        if (!E.G || E.G.ph !== 'main' || this.boardSel || $('modal')?.classList.contains('open')) return;
        const cur = E.byKey(k);
        if (!cur) return;
        if (opts.onPop) opts.onPop();
        this.openPop(cur.id, k);
      }, 310);
      return;
    }
    this._resetSlotTapState();
    if (opts.onPop) opts.onPop();
    this.openPop(m.id, k);
  },
  _enZhBadge(id) {
    const c = DB[id];
    const u = String(S?.d?.art?.[id]?.url || c?.artUrl || '');
    return c && /\/en\//i.test(u) ? `<span class="en-zh-lbl">${esc(c.n)}</span>` : '';
  },
  _bindZoomGlobal() {
    if (this._zoomBound) return;
    this._zoomBound = true;
    this._zoomBlockUntil = 0;
    document.addEventListener('click', e => {
      if (Date.now() < this._zoomBlockUntil) { e.preventDefault(); e.stopPropagation(); return; }
      const z = e.target.closest('[data-zoom]');
      if (!z) return;
      e.preventDefault(); e.stopPropagation();
      this.openZoom(z.dataset.zoom, z.dataset.zslot || '');
    }, true);
    document.addEventListener('contextmenu', e => {
      const z = e.target.closest('[data-zcard]');
      if (!z) return;
      e.preventDefault(); e.stopPropagation();
      this.openZoom(z.dataset.zcard, z.dataset.zslot || '');
    }, true);
    let lpTimer = null, lpX = 0, lpY = 0;
    const clearLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
    document.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const z = e.target.closest('[data-zcard]');
      if (!z || e.target.closest('[data-zoom]')) return;
      lpX = e.clientX; lpY = e.clientY;
      clearLp();
      lpTimer = setTimeout(() => {
        lpTimer = null;
        this._zoomBlockUntil = Date.now() + 450;
        this.openZoom(z.dataset.zcard, z.dataset.zslot || '');
      }, 450);
    }, true);
    document.addEventListener('pointermove', e => {
      if (lpTimer && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 10) clearLp();
    }, true);
    document.addEventListener('pointerup', clearLp, true);
    document.addEventListener('pointercancel', clearLp, true);
    addEventListener('keydown', e => { if (e.key === 'Escape') this.closeZoom(); });
  },
  openZoom(id, slotKey = '') {
    this._bindZoomGlobal();
    const c = DB[id];
    if (!c) return;
    let ov = $('ptcg-zoom');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'ptcg-zoom';
      ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-zclose]')) this.closeZoom(); });
      document.body.appendChild(ov);
    }
    const rawU = String(S?.d?.art?.[id]?.url || c.artUrl || '').trim();
    const okU = /^https?:\/\/|^assets\//i.test(rawU)
      ? rawU
      : (c.dex ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${c.dex}.png` : '');
    const hiUrl = okU ? okU.replace(/\/low\.(webp|png|jpg)$/i, '/high.$1') : '';
    const evoNote = c.from ? `<div class="pz-evo">進化自：<strong>${esc(c.from)}</strong></div>` : '';
    const artBox = hiUrl
      ? `<img class="pz-img" src="${esc(hiUrl)}" referrerpolicy="no-referrer" alt="${esc(c.n)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"/><div class="pz-fb" style="display:none">${esc(c.n)}</div>`
      : `<div class="pz-fb">${esc(c.n)}</div>`;
    ov.innerHTML = `<div class="pz-dialog" role="dialog" aria-modal="true">
      <div class="pz-art">${artBox}</div>
      <div class="pz-info">
        <div class="btw" style="margin-bottom:4px"><span class="badge b-ok">繁中大圖詳情</span><button type="button" class="btn" data-zclose="1" style="min-height:28px;padding:2px 12px">關閉</button></div>
        ${evoNote}
        ${this.cardDetail(id, 0, slotKey)}
      </div>
    </div>`;
    ov.classList.add('open');
  },
  closeZoom() {
    const ov = $('ptcg-zoom');
    if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; }
  },
  /* v128-scroll-click-guard */
  _bindScrollGuard(el, opts = {}) {
    /* v133-mouse-drag-wheel */ /* v135-touch-track */
    if (!el) return;
    attachTouchTrack(el, { nested: opts.nested !== false });
  },
  abortOpenInput() {
    this.closeZoom?.();
    if (typeof this._abortModal === 'function') {
      const fn = this._abortModal;
      this._abortModal = null;
      try { fn(); } catch (_) {}
    }
    if (this.boardSel) {
      const bs = this.boardSel;
      this.boardSel = null;
      try { bs.res?.(bs.kind === 'spread' ? bs.al : null); } catch (_) {}
    }
    this.swapMode = null;
  },
  pickMulti({ title = '請選擇卡牌', items = [], min = 0, max = items.length, cancel = 1, perDmg = 0 } = {}) {
    return new Promise(_resolve => {
      const resolve = out => { this._abortModal = null; Arena3D.highlightSlot?.(null); _resolve(out); };
      this._abortModal = () => { this.closeM(); resolve(null); };
      const sel = new Set();
      const hasSlots = items.some(it => it.slotKey);
      /* v124-pickmulti-57-card */
      const renderItem = (it, idx) => {
        const cid = it.o?.id || '';
        const c = DB[cid];
        const subTxt = !hasSlots ? (it.sub || '') : '';
        return `<div class="pk-wrap" data-zcard="${esc(cid)}"${it.slotKey ? ` data-pmslot="${esc(it.slotKey)}"` : ''}>
          <button type="button" class="m-card-btn pm-item" data-pm="${idx}"${it.slotKey ? ` data-pmslot="${esc(it.slotKey)}"` : ''}>${c ? this.card(c, subTxt, true) : esc(cid)}</button>
          ${this._enZhBadge(cid)}
          <button type="button" class="dk-zoom-btn" data-zoom="${esc(cid)}" title="查看詳情" aria-label="查看詳情">🔍</button>
        </div>`;
      };
      let bodyHtml = '';
      if (hasSlots) {
        /* v118-grouped-pickMulti */
        const grpMap = new Map();
        items.forEach((it, idx) => {
          const sk = it.slotKey || 'other';
          if (!grpMap.has(sk)) grpMap.set(sk, { sk, lbl: it.slotLabel || '', mn: it.monName || it.sub || '', hp: it.hpTxt || '', list: [] });
          grpMap.get(sk).list.push({ it, idx });
        });
        const sections = [...grpMap.values()].map(g => {
          const isAct = g.sk.endsWith('-act');
          const badgeStyle = isAct
            ? 'background:rgba(250,204,21,.22);border:1px solid #facc15;color:#fef08a'
            : 'background:rgba(56,189,248,.20);border:1px solid #38bdf8;color:#bae6fd';
          return `<div class="pm-grp" data-pmslot="${esc(g.sk)}" style="border:1.5px solid rgba(148,163,184,.34);border-radius:10px;padding:7px;background:rgba(15,23,42,.72)">
            <div class="btw" style="gap:6px;margin-bottom:6px;align-items:center">
              <div class="row" style="gap:6px;align-items:center;min-width:0">
                <span style="${badgeStyle};border-radius:99px;padding:1px 8px;font-size:10.5px;font-weight:900;flex-shrink:0">${esc(g.lbl)}</span>
                <strong style="font-size:12px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(g.mn)}</strong>
                ${g.hp ? `<span class="mono" style="font-size:10px;color:#94a3b8;flex-shrink:0">${esc(g.hp)}</span>` : ''}
              </div>
              <span class="mono pm-gcnt" data-gcnt="${esc(g.sk)}" style="font-size:10px;color:#86efac;flex-shrink:0">0/${g.list.length}</span>
            </div>
            <div class="pm-cards pm-cards-flat">${g.list.map(x => renderItem(x.it, x.idx)).join('')}</div>
          </div>`;
        }).join('');
        bodyHtml = `<div id="pm-grid" class="pm-grid-grouped" style="flex:1 1 auto;min-height:0;padding:2px">${sections}</div>`;
      } else {
        bodyHtml = `<div id="pm-grid" class="pm-cards" style="flex:1 1 auto;min-height:0;overflow-y:auto;align-content:start">${items.map(renderItem).join('')}</div>`;
      }
      const foot = `${cancel ? '<button type="button" class="btn" id="pm-cancel">取消</button>' : ''}<button type="button" class="btn btn-p" id="pm-ok"${min > 0 ? ' disabled' : ''}>確認 0/${max}</button>`;
      this.sheet(title, `已選 0 / ${max}`, `${perDmg ? '<div id="pm-dmg" style="font-size:12px;color:var(--gold);font-weight:900">預計追加傷害：0</div>' : ''}${bodyHtml}`, foot, 'pm');
      const syncUi = () => {
        const cntEl = $('mbox')?.querySelector('.m-drag .badge'), okBtn = $('pm-ok'), dmgEl = $('pm-dmg');
        if (cntEl) cntEl.textContent = `已選 ${sel.size} / ${max}`;
        if (dmgEl) dmgEl.textContent = `預計追加傷害：${sel.size * perDmg}`;
        if (okBtn) { okBtn.disabled = sel.size < min || sel.size > max; okBtn.textContent = `確認 ${sel.size}/${max}`; }
        document.querySelectorAll('#pm-grid .pm-item').forEach(el => {
          el.classList.toggle('sel', sel.has(+el.dataset.pm));
        });
        if (hasSlots) {
          document.querySelectorAll('#pm-grid [data-gcnt]').forEach(el => {
            const sk = el.dataset.gcnt;
            const totG = items.filter(x => x.slotKey === sk).length;
            const pickG = [...sel].filter(i => items[i]?.slotKey === sk).length;
            el.textContent = `${pickG}/${totG}`;
          });
        }
      };
      const grid = $('pm-grid');
      /* v125-pm-wheel-x */ /* v129-pm-grid-horizontal */ /* v139-single-track-picker */ if (grid) { this._bindScrollGuard(grid, { nested: false }); }
      if (hasSlots && grid) {
        grid.addEventListener('pointerover', e => {
          const sk = e.target.closest('[data-pmslot]')?.dataset?.pmslot;
          if (sk) Arena3D.highlightSlot?.(sk);
        });
        grid.addEventListener('pointerleave', () => Arena3D.highlightSlot?.(null));
      }
      grid?.addEventListener('click', e => {
        if (e.target.closest('.dk-zoom-btn')) return;
        const el = e.target.closest('.pm-item');
        if (!el) return;
        const idx = +el.dataset.pm;
        if (el.dataset.pmslot) Arena3D.highlightSlot?.(el.dataset.pmslot);
        if (sel.has(idx)) sel.delete(idx);
        else if (sel.size < max) sel.add(idx);
        syncUi();
      });
      $('pm-ok')?.addEventListener('click', () => {
        if (sel.size < min || sel.size > max) return;
        const out = [...sel].map(i => items[i].val);
        this.closeM();
        resolve(out);
      });
      $('pm-cancel')?.addEventListener('click', () => {
        this.closeM();
        resolve(null);
      });
    });
  },
  openAdminModal() {
    if (!Net.isAdmin()) return this.toast('僅限管理員操作');
    const opts = Object.values(DB).map(c => `<option value="${esc(c.id)}">${esc(c.n)} (${esc(c.id)})</option>`).join('');
    this.modal(`
      <div class="btw"><strong style="color:var(--gold)">管理員卡庫設定</strong><button class="btn" style="min-height:24px;padding:2px 8px" data-a="closeM">關閉</button></div>
      <div style="font-size:10.5px;color:var(--tx2)">修改或新增標準卡資料，寫入 Firestore <code>cards_patch/{cardId}</code>，啟動時自動覆蓋 <code>data/cards_G.json</code>。</div>
      <select id="adm-pick">${opts}</select>
      <div class="g2">
        <input id="adm-id" placeholder="Card ID (如 charizard)"/>
        <input id="adm-n" placeholder="卡名"/>
      </div>
      <div class="g2">
        <select id="adm-cat"><option value="pokemon">寶可夢</option><option value="trainer">訓練家</option><option value="energy">能量</option></select>
        <input id="adm-era" placeholder="世代 (G/H)" value="G"/>
      </div>
      <div class="g2">
        <input id="adm-hp" type="number" placeholder="HP (寶可夢)"/>
        <input id="adm-dmg" type="number" placeholder="首招傷害"/>
      </div>
      <input id="adm-tags" placeholder="效果標籤 (逗號分隔，如 draw:3,heal:30)"/>
      <textarea id="adm-desc" rows="2" placeholder="卡牌敘述 / 招式說明"></textarea>
      <button class="btn btn-p" id="adm-save">儲存 Patch 至雲端</button>
    `);
    const fill = () => {
      const c = DB[$('adm-pick').value];
      if (!c) return;
      $('adm-id').value = c.id;
      $('adm-n').value = c.n || '';
      $('adm-cat').value = c.cat || 'pokemon';
      $('adm-era').value = c.era || 'G';
      $('adm-hp').value = c.hp || '';
      $('adm-dmg').value = c.atks?.[0]?.d ?? '';
      $('adm-tags').value = (c.tags || []).join(',');
      $('adm-desc').value = c.desc || c.atks?.[0]?.desc || '';
    };
    $('adm-pick').onchange = fill;
    fill();
    $('adm-save').onclick = async () => {
      const id = $('adm-id').value.trim();
      if (!id) return this.toast('請輸入 Card ID');
      const base = DB[id] ? structuredClone(DB[id]) : { id, cat: $('adm-cat').value, st: 0, type: 'colorless', weak: 'colorless', ret: 1, atks: [] };
      base.n = $('adm-n').value.trim() || base.n || id;
      base.cat = $('adm-cat').value;
      base.era = $('adm-era').value.trim().toUpperCase() || 'G';
      const hp = Number($('adm-hp').value);
      if (base.cat === 'pokemon' && hp > 0) base.hp = hp;
      const dmg = $('adm-dmg').value;
      if (base.cat === 'pokemon' && dmg !== '') {
        if (!base.atks?.length) base.atks = [{ n: '標準攻擊', c: ['colorless'], d: Number(dmg), desc: $('adm-desc').value.trim() }];
        else { base.atks[0].d = Number(dmg); base.atks[0].desc = $('adm-desc').value.trim(); }
      } else {
        base.desc = $('adm-desc').value.trim();
      }
      base.tags = $('adm-tags').value.split(',').map(x => x.trim()).filter(Boolean);
      try {
        const res = await Net.saveCardPatch(id, base);
        this.toast(res.saved === 'firestore' ? '已同步至 Firestore cards_patch' : '已更新本地卡庫');
        this.closeM();
        this.renLobby();
      } catch (err) {
        this.toast('寫入失敗：' + (err.message || err));
      }
    };
  },
  openFriendModal() {
    if (!Net.online || !Net.user) {
      return this.toast('請先登入 Google 帳號並確認已連線 Firebase');
    }
    const getActiveDeck = () => {
      const pd = S.d.decks.find(x => x.id === S.d.actDk) || S.d.decks[0];
      return pd && S.val(pd).ok ? pd : null;
    };
    if (!getActiveDeck()) {
      return this.toast('出戰牌組未滿 60 張或缺少基礎寶可夢，請先編輯牌組');
    }
    this.closeCoinHud?.(0);
    if (!E.G && (Net._roomCode || Net._roomUnsub)) Net.leaveRoom();
    const deckCount = dk => (dk?.c ? Object.values(dk.c).reduce((a, b) => a + (+b || 0), 0) : 0);
    let enteredKey = null;
    let hostInitKey = null;
    const enterBattle = data => {
      if (!data || data.status !== 'playing' || !data.state) return;
      const key = `${data.code}_${data.state.seed ?? data.coinSeed ?? 0}`;
      if (enteredKey === key) return;
      enteredKey = key;
      try {
        this.closeM();
        E.enterPvpFromRoom(data);
      } catch (e) {
        enteredKey = null;
        this.toast('對戰啟動失敗：' + (e?.message || e));
      }
    };
    const hostMaybeStart = async data => {
      if (!data || !data.guestUid || data.status === 'playing' || data.state) return;
      const pd = getActiveDeck();
      if (!pd) return this.toast('出戰牌組未滿 60 張或缺少基礎怪');
      if (!data.guestDeck || !S.val(data.guestDeck).ok) {
        const st = $('rm-status');
        if (st) {
          st.style.color = '#fda4af';
          st.textContent = '對手未傳入完整 60 張牌組（可能對方載入咗舊快取，請對方閂晒分頁重開網頁後再加入）';
        }
        return;
      }
      const hKey = `${data.code}_${data.guestUid}_${data.coinSeed}`;
      if (hostInitKey === hKey) return;
      hostInitKey = hKey;
      try {
        const firstTurn = data.coinSeed < 0.5 ? 'host' : 'guest';
        const state = E.buildPvpInitState(pd, data.guestDeck, data.coinSeed, firstTurn);
        await Net.startRoomMatch({ firstTurn, state });
      } catch (e) {
        hostInitKey = null;
        const st = $('rm-status');
        if (st) { st.style.color = '#fda4af'; st.textContent = '建立同步對戰失敗：' + (e?.message || e); }
        this.toast('建立同步對戰失敗：' + (e?.message || e));
      }
    };
    const handleSnapErr = data => {
      if (!data?._error) return false;
      const msg = '房間同步錯誤：' + (data._error?.message || data._error);
      const st = $('rm-status');
      if (st) { st.style.color = '#fda4af'; st.textContent = msg; }
      this.toast(msg);
      return true;
    };
    const renderWaitingLobby = (code, data = null) => {
      if (enteredKey || (Net._roomCode && Net._roomCode !== code)) return;
      const hostName = esc(data?.hostName || S.d.user || '房主');
      const hasGuest = Boolean(data?.guestUid);
      const guestName = hasGuest ? esc(data?.guestName || '對手') : '';
      const gCnt = hasGuest ? deckCount(data?.guestDeck) : 0;
      const gOk = hasGuest && Boolean(data?.guestDeck && S.val(data.guestDeck).ok);
      this.modal(`
        <div class="btw">
          <strong>雙人對戰等待大廳</strong>
          <span class="badge b-ok">線上同步中</span>
        </div>
        <div class="btw" style="background:var(--s2);padding:10px 12px;border-radius:10px;border:1px solid var(--gold)">
          <div>
            <div style="font-size:10px;color:var(--tx2)">4 位房間代碼</div>
            <strong id="rm-wait-code" class="mono" style="font-size:28px;color:var(--gold);letter-spacing:5px">${esc(code)}</strong>
          </div>
          <button type="button" class="btn btn-p" id="rm-copy" style="min-height:34px">複製房號</button>
        </div>
        <div class="g2">
          <div style="background:var(--s2);border:1.5px solid #10b981;border-radius:9px;padding:10px;text-align:center">
            <div style="font-size:10px;color:#6ee7b7;font-weight:800">房主 (已就緒)</div>
            <div style="font-weight:900;font-size:13px;margin-top:4px">${hostName}</div>
          </div>
          <div id="rm-guest-slot" style="background:var(--s2);border:1.5px ${gOk ? 'solid #10b981' : hasGuest ? 'solid #f59e0b' : 'dashed var(--bds)'};border-radius:9px;padding:10px;text-align:center">
            <div style="font-size:10px;color:${gOk ? '#6ee7b7' : hasGuest ? '#fde68a' : 'var(--tx3)'};font-weight:800">${gOk ? `對手已就緒 (${gCnt}/60)` : hasGuest ? '對手已加入 (牌組未就緒)' : '等待對手加入...'}</div>
            <div style="font-weight:900;font-size:13px;margin-top:4px">${hasGuest ? guestName : '—'}</div>
          </div>
        </div>
        <div id="rm-status" style="font-size:10.5px;color:${hasGuest && !gOk ? '#fda4af' : 'var(--tx3)'};text-align:center">${gOk ? `對手「${guestName}」已加入，同步開局中...` : hasGuest ? '對手未傳入完整 60 張牌組（可能對方載入咗舊快取，請對方閂晒分頁重開網頁後再加入）' : '請將 4 位房號傳給朋友'}</div>
        <button type="button" class="btn btn-err" id="rm-cancel">取消房間</button>
      `, 1);
      $('rm-copy').onclick = () => {
        const done = () => this.toast('已複製房號 ' + code);
        const fallback = () => {
          const ta = document.createElement('textarea');
          ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); } catch (_) {}
          ta.remove(); done();
        };
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done).catch(fallback);
        else fallback();
      };
      $('rm-cancel').onclick = () => {
        Net.leaveRoom();
        this.closeM();
      };
    };

    this.modal(`
      <strong>雙人 4 位房號對戰</strong>
      <div style="font-size:11px;color:var(--tx2)">建立或輸入 4 位房號與朋友對戰</div>
      <button type="button" class="btn btn-p" id="rm-create" style="min-height:38px">建立房間</button>
      <div class="row">
        <input id="rm-in" type="tel" maxlength="4" inputmode="numeric" enterkeyhint="go" autocomplete="off" autocorrect="off" spellcheck="false" class="mono" style="flex:1;text-align:center;font-size:15px" placeholder="輸入朋友 4 位房號"/>
        <button type="button" class="btn" id="rm-join" style="min-width:74px">加入</button>
      </div>
      <div id="rm-status" style="font-size:10.5px;color:var(--tx3)"></div>
      <button type="button" class="btn" id="rm-close">關閉</button>
    `);

    const btnCreate = $('rm-create');
    const btnJoin = $('rm-join');
    const rmIn = $('rm-in');
    /* v125-rm-enter-join */ if (rmIn) rmIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!btnJoin.disabled) btnJoin.click(); } });
    const rmClose = $('rm-close');
    if (rmClose) rmClose.onclick = () => { if (!E.G && Net._roomCode) Net.leaveRoom(); this.closeM(); };
    if (rmIn) {
      rmIn.addEventListener('input', () => { rmIn.value = rmIn.value.replace(/\D/g, '').slice(0, 4); });
      rmIn.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); btnJoin?.click(); } });
    }
    btnCreate.onclick = async () => {
      if (!Net.online || !Net.user) return this.toast('請先登入 Google 帳號並確認已連線 Firebase');
      if (!getActiveDeck()) return this.toast('出戰牌組未滿 60 張或缺少基礎怪');
      btnCreate.disabled = true;
      btnCreate.textContent = '建立中...';
      try {
        const res = await Net.createRoom(data => {
          if (handleSnapErr(data)) return;
          if (data.status === 'playing' && data.state) {
            enterBattle(data);
            return;
          }
          renderWaitingLobby(data.code, data);
          if (data.guestUid && data.status !== 'playing') hostMaybeStart(data);
        });
        const liveC = Net._roomData;
        if (liveC?.status === 'playing' && liveC?.state) enterBattle(liveC);
        else if (!enteredKey && Net._roomCode === res.code) {
          renderWaitingLobby(res.code, liveC || { code: res.code, hostName: S.d.user || '訓練家' });
        }
      } catch (e) {
        btnCreate.disabled = false;
        btnCreate.textContent = '建立房間';
        const st = $('rm-status');
        if (st) { st.style.color = '#fda4af'; st.textContent = '建立失敗：' + (e?.message || e); }
        this.toast('建立失敗：' + (e?.message || e));
      }
    };
    btnJoin.onclick = async () => {
      const code = ($('rm-in')?.value || '').trim();
      if (!Net.online || !Net.user) return this.toast('請先登入 Google 帳號並確認已連線 Firebase');
      if (!/^\d{4}$/.test(code)) return this.toast('請輸入 4 位數字房號');
      if (!getActiveDeck()) return this.toast('出戰牌組未滿 60 張或缺少基礎怪');
      btnJoin.disabled = true;
      btnJoin.textContent = '加入中...';
      const stEl = $('rm-status');
      if (stEl) { stEl.style.color = 'var(--tx3)'; stEl.textContent = `正在加入房間 ${code}...`; }
      try {
        const res = await Net.joinRoom(code, data => {
          if (handleSnapErr(data)) return;
          if (data.status === 'playing' && data.state) {
            enterBattle(data);
            return;
          }
          renderWaitingLobby(data.code, data);
        });
        const liveJ = Net._roomData;
        if (liveJ?.status === 'playing' && liveJ?.state) enterBattle(liveJ);
        else if (!enteredKey && Net._roomCode === res.code) {
          renderWaitingLobby(res.code, liveJ || {
            code: res.code,
            hostName: res.hostName || '房主',
            guestUid: Net.user.uid,
            guestName: S.d.user || '訓練家',
            guestDeck: res.guestDeck || getActiveDeck()
          });
        }
      } catch (e) {
        const msg = e?.message || '加入失敗';
        const s2 = $('rm-status');
        if (s2) { s2.style.color = '#fda4af'; s2.textContent = msg; }
        this.toast(msg);
      } finally {
        const bj = $('rm-join');
        if (bj) {
          bj.disabled = false;
          bj.textContent = '加入';
        }
      }
    };
  },

  bindDelegate() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a, v = b.dataset.v || '';
      const A = {
        noPh: () => document.body.classList.add('no-ph'),
        login: async () => {
          try {
            await Net.signInGoogle($('in-nick').value.trim() || '訓練家');
            this.syncAuthUI();
            this.show('lobby');
          } catch (err) {
            this.toast('登入失敗：' + (err.message || '請稍後再試'));
          }
        },
        logout: async () => {
          try {
            if (Net.online) {
              const res = await Net.switchAccount();
              if (res?.mode === 'redirect') return;
              this.syncAuthUI();
              this.show(Net.user ? 'lobby' : 'login');
            } else {
              await Net.signOut();
              this.syncAuthUI();
              this.show('login');
            }
          } catch (err) {
            this.syncAuthUI();
            this.show(Net.user ? 'lobby' : 'login');
            this.toast(err?.message || '切換帳號失敗');
          }
        },
        thm: () => {
          S.d.thm = S.d.thm === 'dark' ? 'vibrant' : 'dark';
          document.documentElement.dataset.theme = S.d.thm;
          $('b-thm').textContent = S.d.thm === 'dark' ? '深藍夜場' : '活力彩藍';
          Net.syncProfile();
        },
        fs: () => {
          try {
            if (!document.fullscreenElement) {
              document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
            } else {
              document.exitFullscreen?.().catch(() => {});
            }
          } catch (_) {}
        },
        mode: () => {
          const m = document.body.classList.contains('mode-mobile') ? 'desktop' : 'mobile';
          S.d.mode = m; this.setMode(m); S.save();
        },
        show: () => this.show(v),
        closeM: () => { if (!$('modal').dataset.lk) this.closeM(); },
        adminOpen: () => this.openAdminModal(),
        exp: () => this.modal(`<strong>匯出存檔備份</strong><textarea id="exp-ta" rows="5" style="width:100%;font-size:10.5px" readonly>${esc(JSON.stringify(S.d))}</textarea><div class="g2"><button class="btn btn-p" data-a="copyTxt">複製備份碼</button><button class="btn" data-a="closeM">關閉</button></div>`),
        copyTxt: () => { const t = $('exp-ta'); if (t) { t.select(); document.execCommand('copy'); this.toast('已複製備份碼'); } },
        imp: () => this.modal(`<strong>還原存檔備份</strong><textarea id="imp-ta" rows="5" style="width:100%;font-size:10.5px" placeholder="貼上備份 JSON..."></textarea><div class="g2"><button class="btn btn-p" data-a="doImp">確認還原</button><button class="btn" data-a="closeM">取消</button></div>`),
        doImp: () => {
          try {
            const d = JSON.parse($('imp-ta').value);
            if (!Array.isArray(d.decks)) throw 0;
            S.d = d; Net.syncProfile(); this.closeM();
            this.toast('存檔已還原');
            this.show(S.d.user ? 'lobby' : 'login');
          } catch (_) { this.toast('備份格式無效'); }
        },
        friend: () => this.openFriendModal(),
        social: () => this.openSocialModal(),
        setAct: () => { S.d.actDk = v; Net.syncProfile(); this.renLobby(); },
        pinDk: () => {
          S.d.deckMeta ||= {};
          const cur = S.d.deckMeta[v] || {};
          const nextPin = !cur.pinned;
          const now = Date.now();
          S.d.deckMeta[v] = {
            alias: cleanDeckAlias(cur.alias || ""),
            pinned: nextPin,
            pinnedAt: nextPin ? now : 0,
            updatedAt: now
          };
          Net.syncProfile(); this.renLobby();
          this.toast(nextPin ? '已置頂此陣容（僅自己可見）' : '已取消置頂');
        },
        renDk: () => {
          const dk = S.d.decks.find(x => x.id === v);
          if (!dk) return;
          S.d.deckMeta ||= {};
          const cur = cleanDeckAlias(S.d.deckMeta[v]?.alias || "");
          const html = [
            "<div class=\"btw\"><strong>私密陣容改名</strong><span class=\"badge\">僅自己可見</span></div>",
            "<div style=\"font-size:11px;color:var(--tx3)\">原名：" + esc(dk.n) + "（不會影響對戰房及對手畫面，單卡名稱不可修改）</div>",
            "<input id=\"dm-alias\" class=\"inp\" type=\"text\" maxlength=\"" + MAX_DECK_ALIAS_LEN + "\" value=\"" + esc(cur) + "\" placeholder=\"輸入自訂陣容名（留空還原原名）\" style=\"width:100%\"/>",
            "<div class=\"row\" style=\"justify-content:flex-end;gap:6px\"><button type=\"button\" class=\"btn\" id=\"dm-reset\">還原原名</button><button type=\"button\" class=\"btn\" data-a=\"closeM\">取消</button><button type=\"button\" class=\"btn btn-p\" id=\"dm-save\">儲存</button></div>"
          ].join("");
          this.modal(html, 0);
          const inp = $("dm-alias");
          const apply = (val) => {
            const clean = cleanDeckAlias(val);
            const prev = S.d.deckMeta[v] || {};
            S.d.deckMeta[v] = {
              alias: clean,
              pinned: Boolean(prev.pinned),
              pinnedAt: Number(prev.pinnedAt) || 0,
              updatedAt: Date.now()
            };
            Net.syncProfile(); this.closeM(); this.renLobby();
            this.toast(clean ? "已更新私密陣容名" : "已還原預設名");
          };
          $("dm-save").onclick = () => apply(inp ? inp.value : "");
          $("dm-reset").onclick = () => apply("");
          if (inp) {
            inp.focus();
            inp.select();
            inp.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); apply(inp.value); } });
          }
        },
        delDk: () => {
          if (S.d.decks.length <= 1) return this.toast('至少保留一副牌組');
          S.d.decks = S.d.decks.filter(x => x.id !== v);
          if (S.d.deckMeta && v in S.d.deckMeta) delete S.d.deckMeta[v];
          if (S.d.actDk === v) S.d.actDk = S.d.decks[0].id;
          Net.syncProfile(); this.renLobby();
        },
        insp: () => this.modal(`${this.cardDetail(v, 0)}<button class="btn" data-a="closeM">關閉</button>`),
        art: () => {
          const u = safeUrl($('art-u')?.value), cr = !!$('art-c')?.checked;
          S.d.art[v] = { url: u, crop: cr }; Net.syncProfile();
          if ($('v-lobby').classList.contains('on')) this.renLobby();
          if ($('v-builder').classList.contains('on')) { this.renBuilder(); $('b-det').innerHTML = this.cardDetail(v, 1); }
          if ($('v-battle').classList.contains('on')) this.render();
          if ($('pop').classList.contains('open')) this.openPop(v);
          this.toast('卡圖設定已儲存');
        },
        openB: () => this.openBuilder(v),
        toggleFlt: () => { this._fltOpen = !this._fltOpen; this.renBuilder(); },
        closeFlt: () => { this._fltOpen = false; this.renBuilder(); },
        libMore: () => { this._libLim = (this._libLim || 60) + 60; this.renBuilder(); },
        fltC: () => { this.fC = v; this.fSub = ''; this.renBuilder(); },
        fltSub: () => { this.fSub = this.fSub === v ? '' : v; this.renBuilder(); },
        fltType: () => { this.fType = this.fType === v ? '' : v; this.renBuilder(); },
        fltE: () => { this.fE = v; this.renBuilder(); },
        fltRule: () => { this.fRule = this.fRule === v ? '' : v; this.renBuilder(); },
        fltTrait: () => { this.fTrait = this.fTrait === v ? '' : v; this.renBuilder(); },
        fltEff: () => { this.fEff = !this.fEff; this.renBuilder(); },
        fltDeck: () => { this.fInDeck = !this.fInDeck; this.renBuilder(); },
        clrTag: () => { if (v==='c') { this.fC='all'; this.fSub=''; } else if (v==='sub') this.fSub=''; else if (v==='type') this.fType=''; else if (v==='era') this.fE='all'; else if (v==='rule') this.fRule=''; else if (v==='trait') this.fTrait=''; else if (v==='eff') this.fEff=false; else if (v==='deck') this.fInDeck=false; this.renBuilder(); },
        clrFlt: () => { this.fC='all'; this.fE='all'; this.fSub=''; this.fType=''; this.fRule=''; this.fTrait=''; this.fEff=false; this.fInDeck=false; this.renBuilder(); },
        bDet: () => { $('b-det').innerHTML = this.cardDetail(v, 1); },
        bAdd: () => {
          const c = DB[v]; if (!c) return;
          const tot = Object.values(this.ed.c).reduce((a, b) => a + b, 0);
          if (tot >= 60) return this.toast('牌組已滿 60 張');
          const cur = this.ed.c[v] || 0;
          if (c.cat !== 'energy' && cur >= 4) return this.toast('同名卡上限 4 張');
          this.pushUndo(); this.ed.c[v] = cur + 1; this.renBuilder();
        },
        bSub: () => {
          const cur = this.ed.c[v] || 0; if (!cur) return;
          this.pushUndo();
          if (cur <= 1) delete this.ed.c[v]; else this.ed.c[v] = cur - 1;
          this.renBuilder();
        },
        undoB: () => { if (!this.uh.length) return; this.ed.c = this.uh.pop(); this.renBuilder(); },
        fillB: () => {
          let tot = Object.values(this.ed.c).reduce((a, b) => a + b, 0);
          if (tot >= 60) return this.toast('已滿 60 張');
          this.pushUndo();
          const cntT = {};
          Object.entries(this.ed.c).forEach(([k, q]) => { const c = DB[k]; if (c?.cat === 'pokemon' && c.type) cntT[c.type] = (cntT[c.type] || 0) + q; });
          const topT = Object.entries(cntT).sort((a, b) => b[1] - a[1])[0]?.[0] || 'fire';
          const eMap = { fire:'e_fire', lightning:'e_light', psychic:'e_psy', grass:'e_grass', water:'e_water', fighting:'e_fighting', dark:'e_dark', metal:'e_metal' };
          const ek = eMap[topT] || 'e_fire';
          this.ed.c[ek] = (this.ed.c[ek] || 0) + (60 - tot);
          this.renBuilder();
        },
        saveB: () => {
          this.ed.n = $('b-name').value.trim() || '自訂牌組';
          const vl = S.val(this.ed);
          if (!vl.ok) return this.toast('須滿 60 張且含至少 1 張基礎寶可夢');
          const i = S.d.decks.findIndex(x => x.id === this.ed.id);
          if (i >= 0) S.d.decks[i] = structuredClone(this.ed); else S.d.decks.push(structuredClone(this.ed));
          S.d.actDk = this.ed.id; Net.syncProfile();
          this.toast('牌組已儲存'); this.show('lobby');
        },
        start: () => {
          const pd = S.d.decks.find(x => x.id === S.d.actDk) || S.d.decks[0];
          if (!S.val(pd).ok) return this.toast('出戰牌組未滿 60 張或缺少基礎怪');
          const aid = $('sel-ai')?.value;
          const ad = [...S.d.decks, ...PRESETS].find(x => x.id === aid) || PRESETS[1];
          this.show('battle'); E.start(pd, ad);
        },
        confirm: () => E.confirmSetup(),
        sta: () => {
          const m = $('modal');
          if (m?.classList.contains('open') && m.classList.contains('peek')) return this.restorePeek();
          E.useStadium();
        },
        atk: () => { this.closePop(); E.attack('p', +v); },
        useAb: () => { this._resetSlotTapState?.(); this.closePop(); E.useAbility(v); },
        toolToggle: () => {
          const m = E.byKey(v);
          if (!m || !m.tool) return;
          if (m.toolUsed) { this.toast('此道具已手動發動（氣絕或棄牌前保持打斜）'); return; }
          m.toolUsed = true;
          this.toast(`已發動「${DB[m.tool.id]?.n || '道具'}」（長斜至氣絕/棄牌）`);
          this.render();
          E.syncPvpState();
        },
        ret: () => {
          if (!E.G) return;
          if (this.swapMode?.kind === 'retreat') {
            this.swapMode = null;
            this.render();
            return;
          }
          const rsn = E.whyNoRetreat();
          if (rsn) { this.toast(rsn); FX.shake(this.slotEl('p-act')); return; }
          if (E.benOcc('p').length === 1) {
            E.retreat(false, E.benOcc('p')[0].i);
            return;
          }
          this.swapMode = { kind: 'retreat' };
          this.toast('請從備戰區將寶可夢拖拉上戰鬥場完成撤退');
          this.render();
        },
        cancelSwap: () => { this.swapMode = null; E.cancelCandy(); this.render(); },
        popSwap: () => { this.closePop(); E.swapBenchToActive(+v); },
        peekM: () => {
          const m = $('modal');
          if (!m) return;
          const p = m.classList.toggle('peek');
          const btn = $('btn-peek');
          if (btn) btn.textContent = p ? '展開選牌' : '收起看全場';
          this.render();
        },
        closePop: () => this.closePop(),
        bsCancel: () => { if (this.boardSel?.cancel) this.cancelBoardSel(); },
        bsReset: () => { if (this.boardSel?.kind === 'spread') { this.boardSel.al.fill(0); this.render(); } },
        bsOk: () => {
          const bs = this.boardSel;
          if (bs?.kind === 'spread' && bs.rem() === 0) {
            const out = [...bs.al];
            this.boardSel = null;
            bs.res(out);
            this.render();
          }
        },
        spSub: () => {
          const bs = this.boardSel, bi = +v;
          if (bs?.kind === 'spread' && bs.al[bi] > 0) {
            bs.al[bi] = Math.max(0, bs.al[bi] - 10);
            this.render();
          }
        },
        slotTap: () => {
          if (!E.G) return;
          if (E.G.ph === 'setup' && v.startsWith('a-')) return;
          if (this.boardSel) {
            const bs = this.boardSel;
            if (bs.kind === 'pick') {
              if (bs.keys.has(v)) { this.boardSel = null; bs.res(v); this.render(); }
              else this.toast('請點擊發光標示的目標寶可夢');
            } else if (bs.kind === 'spread') {
              if (v.startsWith('a-ben-') && E.byKey(v)) {
                const bi = +v.split('-')[2];
                if (bs.rem() > 0 && bs.al[bi] < bs.caps[bi]) {
                  bs.al[bi] = Math.min(bs.caps[bi], bs.al[bi] + 10);
                  FX.pop(this.slotEl(v), '-10');
                  this.render();
                } else if (bs.al[bi] >= bs.caps[bi]) this.toast('此寶可夢已達氣絕傷害上限');
                else this.toast('傷害已配滿，請按「確認發動」或點 −10 調整');
              } else this.toast('請直接點擊對手備戰區寶可夢分配傷害');
            }
            return;
          }
          const m = E.byKey(v);
          if (!m) return;
          const now = Date.now();
          this.handleMonSlotTap(v);
        },
        disView: () => {
          if (!E.G) return;
          const m = $('modal');
          if (m?.classList.contains('open') && m.dataset.lk === '1') return this.toast('請先完成目前選牌');
          if (m?.classList.contains('open') && m.classList.contains('peek') && m.dataset.tag === 'dis-' + v) return this.restorePeek();
          const ls = E.G[v]?.dis || [], inBat = $('v-battle').classList.contains('on');
          this.modal(`<div class="btw m-drag"><strong>${v === 'p' ? '我方' : '對手'}棄牌堆 · ${ls.length} 張</strong><div class="row">${inBat ? `<button type="button" class="btn btn-peek" id="btn-peek" data-a="peekM">收起看全場</button>` : ''}<button class="btn" style="min-height:28px;padding:2px 9px;font-size:11px" data-a="closeM">關閉</button></div></div><div class="m-body-hide">${ls.length ? `<div class="m-cards">${ls.map(o => `<div class="pk-wrap" data-zcard="${esc(o.id)}"><button type="button" class="m-card-btn" data-zoom="${esc(o.id)}">${this.card(DB[o.id])}</button>${this._enZhBadge(o.id)}<button type="button" class="dk-zoom-btn" data-zoom="${esc(o.id)}" title="查看繁中大圖詳情" aria-label="查看詳情">🔍</button></div>`).join('')}</div>` : `<div style="color:var(--tx2);font-size:11px;padding:12px 0;text-align:center">棄牌堆目前為空</div>`}</div>`, 0, { midSheet: inBat, tag: 'dis-' + v });
          const _dmc = $('mbox')?.querySelector('.m-cards'); if (_dmc) this._bindScrollGuard(_dmc);
        },
        disInsp: () => {
          const [sd, cid] = String(v || '').split('|');
          if (!cid || !DB[cid]) return;
          this.modal(`${this.cardDetail(cid, 0)}<div class="g2"><button type="button" class="btn btn-p" data-a="disView" data-v="${sd || 'p'}">返回棄牌堆</button><button type="button" class="btn" data-a="closeM">關閉</button></div>`);
        },
        end: () => {
          if (!E.G || E.G.ph !== 'main' || E.busy || E.G.pendingPromote) return;
          if (E.canAtkNow()) return this.modal(`<strong>確定結束回合？</strong><div style="font-size:11.5px;color:#fde68a">我方戰鬥寶可夢目前仍可使用招式攻擊</div><div class="g2"><button class="btn btn-warn" data-a="endForce">仍要結束</button><button class="btn btn-p" data-a="closeM">返回出招</button></div>`);
          E.endCheck('p');
        },
        endForce: () => { this.closeM(); if (E.G?.ph === 'main') E.endCheck('p'); },
        surr: () => {
          if (!E.G || E.G.ph === 'over') return;
          this.modal(`<strong>確定投降？</strong><div style="font-size:11.5px;color:var(--tx2)">投降將計為本局落敗並進入結算畫面</div><div class="g2"><button class="btn btn-err" data-a="surrOk">確定投降</button><button class="btn" data-a="closeM">取消</button></div>`);
        },
        surrOk: () => { this.closeM(); E.finish('a', '我方主動投降'); },
        sbOpen: () => {
          if (!E.G || E.G.ph === 'over') return;
          if ($('modal')?.classList.contains('open') && $('modal')?.dataset.lk === '1') return this.toast('請先完成目前選牌');
          this.modal(`<div class="btw m-drag"><strong>戰術沙盒測試</strong><button class="btn" style="min-height:24px;padding:2px 8px" data-a="closeM">關閉</button></div><div class="g2"><button class="btn" data-a="sbAct" data-v="dA:100">敵出戰 +100傷</button><button class="btn" data-a="sbAct" data-v="dA:350">一擊氣絕敵出戰</button><button class="btn" data-a="sbAct" data-v="dP:50">我出戰 +50傷</button><button class="btn" data-a="sbAct" data-v="dr:2">我方抽 2 張</button><button class="btn btn-warn" data-a="sbAct" data-v="condP:paralyzed">⚡ 測試我方麻痺</button><button class="btn" style="border-color:#c084fc;color:#e9d5ff" data-a="sbAct" data-v="condP:poisoned">☠ 測試我方中毒</button><button class="btn" style="border-color:#c084fc;color:#e9d5ff" data-a="sbAct" data-v="condA:poisoned">☠ 測試敵方中毒</button><button class="btn" data-a="sbAct" data-v="condP:clear">清除我方異常</button></div>`, 0, { midSheet: true });
        },
        sbAct: () => { const [k, n] = v.split(':'); this.closeM(); E.sb(k, isNaN(+n) ? n : +n); },
        rematch: () => {
          if (E.G?.mode === 'pvp') { A.rematchPvp(); return; }
          this.closeM(); E.start(E.G.pd, E.G.ad);
        },
        rematchPvp: async () => {
          const btn = $('btn-rematch'), wt = $('rm-wait');
          if (btn) { btn.disabled = true; btn.className = 'btn btn-ok'; btn.textContent = '已發送邀請'; }
          if (wt) wt.textContent = '正在通知對手再來一場（隨時可按離開回大廳）';
          try {
            await Net.requestRematch();
            E.syncRematchUI(Net._roomData);
          } catch (e) {
            if (btn) { btn.disabled = false; btn.className = 'btn btn-p'; btn.textContent = '再嚟一鋪'; }
            if (wt) wt.textContent = '';
            this.toast('再戰請求失敗：' + (e?.message || e));
          }
        },
        toLobby: () => E.exitBattleToLobby()
      };
      if (A[a]) A[a]();
    });
  },

  clearSpecHands() {
    const el = document.getElementById('spec-hands');
    if (el) el.remove();
  },
  renderSpecHands(data) {
    let el = document.getElementById('spec-hands');
    if (!el) {
      const host = document.getElementById('ar-root') || document.getElementById('v-battle') || document.body;
      el = document.createElement('div');
      el.id = 'spec-hands';
      host.appendChild(el);
    }
    const st = data?.state;
    const mkStrip = (side, name, roleCls) => {
      const hand = Array.isArray(side?.hand) ? side.hand : [];
      const cardsHtml = hand.length
        ? hand.map(o => {
            const c = DB[o?.id];
            const cn = c?.n || o?.id || '?';
            const u = String(c?.artUrl || '').trim();
            const safeU = /^(https:\/\/|assets\/)/.test(u) ? u : '';
            const inner = safeU
              ? '<img src="' + esc(safeU) + '" alt="' + esc(cn) + '" loading="lazy" decoding="async"/>'
              : '<span class="spec-cn">' + esc(cn.slice(0, 6)) + '</span>';
            return '<button type="button" class="spec-card" data-a="insp" data-v="' + esc(o?.id || '') + '" title="' + esc(cn) + '">' + inner + '</button>';
          }).join('')
        : '<span class="soc-meta">無手牌</span>';
      return '<div class="spec-side"><div class="spec-lbl ' + roleCls + '">' + esc(name) + ' · 手牌 ' + hand.length + ' · 牌庫 ' + (Number(side?.dkCnt) || 0) + ' · 獎賞 ' + (Number(side?.przCnt) || 0) + '</div><div class="spec-strip">' + cardsHtml + '</div></div>';
    };
    el.innerHTML = mkStrip(st?.host, data?.hostName || '房主', 'host') + '<div class="spec-sep"></div>' + mkStrip(st?.guest, data?.guestName || '客方', 'guest');
    el.querySelectorAll('img').forEach(im => {
      im.addEventListener('error', () => {
        const btn = im.closest('.spec-card');
        if (btn) {
          const sp = document.createElement('span');
          sp.className = 'spec-cn';
          sp.textContent = (im.alt || '?').slice(0, 6);
          im.replaceWith(sp);
        }
      }, { once: true });
    });
  },
  openSocialModal() {
    if (!Net.online || !Net.user) {
      return this.toast('請先登入 Google 帳號並確認已連線 Firebase');
    }
    const statusText = { in_battle: '對戰中', waiting: '等待中', idle: '在線', offline: '離線' };
    let busy = false;
    const drawLoading = () => {
      this.modal('<div class="btw"><strong>好友名單與觀戰</strong><button type="button" class="btn" data-a="closeM" style="min-height:28px;padding:2px 8px">關閉</button></div><div class="soc-meta" style="text-align:center;padding:12px 0">讀取好友狀態中...</div>', 0);
    };
    const renderData = (soc, msg = '', errMsg = '') => {
      const myCode = soc?.code || '------';
      const notice = errMsg
        ? '<div class="badge b-err" style="white-space:normal;padding:5px 8px">' + esc(errMsg) + '</div>'
        : (msg ? '<div class="badge b-ok" style="white-space:normal;padding:5px 8px">' + esc(msg) + '</div>' : '');
      const fRows = (soc?.friends || []).map(f => {
        const canWatch = Boolean(f.roomCode && /^\d{4}$/.test(String(f.roomCode)) && (f.status === 'in_battle' || f.status === 'waiting'));
        return '<div class="soc-row">'
          + '<div class="row" style="gap:7px;min-width:0;flex:1"><span class="soc-dot ' + esc(f.status || 'offline') + '"></span>'
          + '<div class="col" style="gap:1px;min-width:0"><strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(f.name) + '</strong>'
          + '<span class="soc-meta">' + esc(statusText[f.status] || '離線') + (canWatch ? (' · 房號 ' + esc(f.roomCode)) : '') + (f.friendCode ? (' · ' + esc(f.friendCode)) : '') + '</span></div></div>'
          + '<div class="row" style="gap:4px;flex-shrink:0">'
          + (canWatch ? '<button type="button" class="btn btn-p" data-soc-watch="' + esc(f.roomCode) + '" style="min-height:28px;padding:2px 8px">觀戰</button>' : '')
          + '<button type="button" class="btn btn-err" data-soc-del="' + esc(f.pairId) + '" style="min-height:28px;padding:2px 7px">刪</button>'
          + '</div></div>';
      }).join('') || '<div class="soc-meta" style="padding:4px 2px">暫無已加入好友</div>';
      const inRows = (soc?.incoming || []).map(f => {
        return '<div class="soc-row">'
          + '<div class="col" style="gap:1px;min-width:0"><strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(f.name) + '</strong><span class="soc-meta">' + esc(f.friendCode || '') + ' · 邀請加你為好友</span></div>'
          + '<div class="row" style="gap:4px;flex-shrink:0">'
          + '<button type="button" class="btn btn-ok" data-soc-acc="' + esc(f.pairId) + '" style="min-height:28px;padding:2px 8px">接受</button>'
          + '<button type="button" class="btn btn-err" data-soc-del="' + esc(f.pairId) + '" style="min-height:28px;padding:2px 7px">拒絕</button>'
          + '</div></div>';
      }).join('');
      const outRows = (soc?.outgoing || []).map(f => {
        return '<div class="soc-row">'
          + '<div class="col" style="gap:1px;min-width:0"><strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(f.name) + '</strong><span class="soc-meta">' + esc(f.friendCode || '') + ' · 等待對方接受</span></div>'
          + '<button type="button" class="btn" data-soc-del="' + esc(f.pairId) + '" style="min-height:28px;padding:2px 8px;flex-shrink:0">取消</button>'
          + '</div>';
      }).join('');
      const html = '<div class="btw"><strong>好友名單與觀戰</strong><div class="row" style="gap:4px"><button type="button" class="btn" id="soc-refresh" style="min-height:28px;padding:2px 8px">重整</button><button type="button" class="btn" data-a="closeM" style="min-height:28px;padding:2px 8px">關閉</button></div></div>'
        + notice
        + '<div class="soc-code-box"><div><div class="soc-meta">我的 6 位好友碼</div><strong class="mono" style="font-size:20px;color:var(--gold);letter-spacing:3px">' + esc(myCode) + '</strong></div><button type="button" class="btn btn-p" id="soc-copy" style="min-height:30px;padding:2px 10px">複製</button></div>'
        + '<div class="row" style="gap:6px"><input id="soc-add-inp" class="inp" maxlength="8" placeholder="輸入 6 位好友碼加好友" style="flex:1;min-width:0;text-transform:uppercase"/><button type="button" class="btn btn-p" id="soc-add-btn" style="min-height:32px">加好友</button></div>'
        + '<div class="row" style="gap:6px"><input id="soc-spec-inp" class="inp" maxlength="4" inputmode="numeric" placeholder="輸入好友 4 位房號直入觀戰" style="flex:1;min-width:0"/><button type="button" class="btn spec-badge" id="soc-spec-btn" style="min-height:32px">觀戰</button></div>'
        + (inRows ? ('<div class="col" style="gap:4px"><span class="soc-meta">待接受邀請</span>' + inRows + '</div>') : '')
        + '<div class="col" style="gap:4px"><span class="soc-meta">好友名單</span>' + fRows + '</div>'
        + (outRows ? ('<div class="col" style="gap:4px"><span class="soc-meta">已送出邀請</span>' + outRows + '</div>') : '');
      this.modal(html, 0);
      const box = $('mbox');
      if (!box) return;
      const runAct = async fn => {
        if (busy) return;
        busy = true;
        try { await fn(); }
        catch (err) { renderData(soc, '', String(err?.message || err)); }
        finally { busy = false; }
      };
      const cpBtn = $('soc-copy');
      if (cpBtn) cpBtn.onclick = () => {
        navigator.clipboard?.writeText?.(myCode).then(() => this.toast('已複製好友碼：' + myCode)).catch(() => this.toast('好友碼：' + myCode));
      };
      const rfBtn = $('soc-refresh');
      if (rfBtn) rfBtn.onclick = () => runAct(async () => {
        const next = await Net.listSocialState();
        renderData(next, '已更新狀態', '');
      });
      const addBtn = $('soc-add-btn');
      if (addBtn) addBtn.onclick = () => runAct(async () => {
        const raw = $('soc-add-inp')?.value || '';
        const fc = normalizeFriendCode(raw);
        if (!isValidFriendCode(fc)) throw new Error('好友碼需為 6 位英數字');
        const res = await Net.sendFriendRequest(fc);
        const next = await Net.listSocialState();
        const tip = res?.status === 'accepted' ? '已自動成為好友' : (res?.status === 'already_friends' ? '你們已是好友' : (res?.status === 'already_sent' ? '先前已送出邀請' : '已送出好友邀請'));
        renderData(next, tip, '');
      });
      const doWatch = async rc => {
        const cleanRc = String(rc || '').trim();
        if (!/^\d{4}$/.test(cleanRc)) throw new Error('請輸入 4 位數字房號');
        const firstData = await Net.spectateRoom(cleanRc, dt => E.applySpectateSnapshot(dt));
        this.closeM();
        E.enterSpectateFromRoom(firstData);
      };
      const spBtn = $('soc-spec-btn');
      if (spBtn) spBtn.onclick = () => runAct(() => doWatch($('soc-spec-inp')?.value));
      box.querySelectorAll('[data-soc-watch]').forEach(b => { b.onclick = () => runAct(() => doWatch(b.dataset.socWatch)); });
      box.querySelectorAll('[data-soc-acc]').forEach(b => {
        b.onclick = () => runAct(async () => {
          await Net.acceptFriendRequest(b.dataset.socAcc);
          const next = await Net.listSocialState();
          renderData(next, '已接受好友邀請', '');
        });
      });
      box.querySelectorAll('[data-soc-del]').forEach(b => {
        b.onclick = () => runAct(async () => {
          await Net.removeFriend(b.dataset.socDel);
          const next = await Net.listSocialState();
          renderData(next, '已更新好友關係', '');
        });
      });
    };
    drawLoading();
    Net.listSocialState().then(soc => renderData(soc)).catch(err => renderData({ code: null, friends: [], incoming: [], outgoing: [] }, '', String(err?.message || err)));
  },
  /* Lobby & Deck Builder */
  renLobby() {
    this.closeCoinHud?.(0);
    this.syncAuthUI();
    $('lb-u').textContent = S.d.user || '訓練家';
    $('lb-wr').textContent = '總勝率 ' + S.wr(S.d.w, S.d.l);
    $('lb-wl').textContent = `${S.d.w} 勝 · ${S.d.l} 負`;
    $('b-thm').textContent = S.d.thm === 'dark' ? '深藍夜場' : '活力彩藍';
    const actDk = S.d.decks.find(x => x.id === S.d.actDk) || S.d.decks[0];
    const actVl = actDk ? S.val(actDk) : { ok: false, t: 0 };
    const bStart = document.querySelector('#v-lobby [data-a="start"]');
    const bFriend = document.querySelector('#v-lobby [data-a="friend"]');
    const lockTip = actVl.ok ? '' : `出戰牌組目前 ${actVl.t}/60（需滿 60 張且含基礎寶可夢）`;
    if (bStart) { bStart.disabled = !actVl.ok; bStart.title = lockTip; }
    if (bFriend) { bFriend.disabled = !actVl.ok; bFriend.title = lockTip; }
    let warn = $('lb-dk-warn');
    if (!warn && bFriend?.parentElement) {
      warn = document.createElement('div');
      warn.id = 'lb-dk-warn';
      warn.className = 'btw';
      warn.style.cssText = 'display:none;background:rgba(244,63,94,.16);border:1px solid #f43f5e;color:#fda4af;border-radius:8px;padding:6px 10px;font-size:11px;gap:8px';
      bFriend.parentElement.insertAdjacentElement('afterend', warn);
    }
    if (warn) {
      if (actVl.ok) warn.style.display = 'none';
      else {
        warn.style.display = 'flex';
        warn.innerHTML = `<span>⚠ ${esc(lockTip)}</span><button class="btn" style="min-height:24px;padding:2px 8px;flex-shrink:0" data-a="openB" data-v="act">編輯牌組</button>`;
      }
    }
    const pool = sortDecksByPin([...S.d.decks, ...PRESETS.filter(p => !S.d.decks.some(d => d.id === p.id))], S.d.deckMeta);
    $('sel-ai').innerHTML = pool.map((d, i) => '<option value="' + esc(d.id) + '"' + (i === 1 ? ' selected' : '') + '>' + esc(deckDisplayName(d, S.d.deckMeta)) + '</option>').join('');
    $('lb-sc').innerHTML = ['dragapult', 'charizard', 'miraidon', 'pikachu', 'gardevoir', 'mewtwo_gx'].map(id => `<div class="m-card-btn" data-a="insp" data-v="${id}">${this.card(DB[id])}</div>`).join('');
    $('lb-hist').innerHTML = S.d.hist.length ? S.d.hist.slice(0, 5).map(h => `<div class="btw" style="background:var(--s2);padding:4px 8px;border-radius:6px"><span><strong style="color:${h.w ? '#6ee7b7' : '#fda4af'}">${h.w ? '勝' : '負'}</strong> · ${esc(h.dk)}</span><span class="mono" style="color:var(--tx2)">${h.t}回 / ${h.d}傷</span></div>`).join('') : `<div style="color:var(--tx3)">尚無對戰紀錄</div>`;
    $('lb-dks').innerHTML = sortDecksByPin(S.d.decks, S.d.deckMeta).map(d => {
      const on = d.id === S.d.actDk, vl = S.val(d), wr = S.wr(d.w || 0, d.l || 0);
      const pct = (d.w || 0) + (d.l || 0) ? ((d.w || 0) / ((d.w || 0) + (d.l || 0))) * 100 : 0;
      const pinned = isDeckPinned(d.id, S.d.deckMeta);
      const disp = deckDisplayName(d, S.d.deckMeta);
      const isAliased = disp !== String(d.n || "");
      const starSvg = "<svg viewBox=\"0 0 24 24\" width=\"14\" height=\"14\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"" + (pinned ? "currentColor" : "none") + "\" style=\"pointer-events:none\"><polygon points=\"12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2\"/></svg>";
      const editSvg = "<svg viewBox=\"0 0 24 24\" width=\"13\" height=\"13\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\" style=\"pointer-events:none\"><path d=\"M12 20h9\"/><path d=\"M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z\"/></svg>";
      return "<div class=\"dk-row col" + (on ? " on" : "") + (pinned ? " dk-pinned" : "") + "\">"
        + "<div class=\"btw\" style=\"gap:6px\">"
        + "<div class=\"row\" style=\"gap:5px;min-width:0;flex:1\">"
        + "<button type=\"button\" class=\"btn dk-ico" + (pinned ? " dk-star-on" : "") + "\" data-a=\"pinDk\" data-v=\"" + esc(d.id) + "\" title=\"" + (pinned ? "取消置頂" : "置頂陣容") + "\" aria-label=\"置頂陣容\">" + starSvg + "</button>"
        + "<button type=\"button\" class=\"btn dk-ico\" data-a=\"renDk\" data-v=\"" + esc(d.id) + "\" title=\"私密改名（僅自己可見）\" aria-label=\"私密改名\">" + editSvg + "</button>"
        + "<div class=\"col\" style=\"gap:1px;min-width:0\"><strong style=\"overflow:hidden;text-overflow:ellipsis;white-space:nowrap\">" + esc(disp) + "</strong>" + (isAliased ? "<span style=\"font-size:10px;color:var(--tx3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap\">原名：" + esc(d.n) + "</span>" : "") + "</div>"
        + "</div>"
        + "<div class=\"row\" style=\"flex-shrink:0\">"
        + (on ? "<span class=\"badge b-ok\">出戰中</span>" : "<button class=\"btn\" style=\"min-height:26px;padding:2px 8px\" data-a=\"setAct\" data-v=\"" + esc(d.id) + "\">出戰</button>")
        + "<button class=\"btn\" style=\"min-height:26px;padding:2px 8px\" data-a=\"openB\" data-v=\"" + esc(d.id) + "\">編輯</button>"
        + (S.d.decks.length > 1 ? "<button class=\"btn btn-err\" style=\"min-height:26px;padding:2px 7px\" data-a=\"delDk\" data-v=\"" + esc(d.id) + "\">刪</button>" : "")
        + "</div></div>"
        + "<div class=\"row\" style=\"flex-wrap:wrap\">"
        + "<span class=\"badge mono" + (vl.ok ? "" : " b-err") + "\">" + vl.t + "/60</span>"
        + "<span class=\"badge " + (vl.rot ? "b-warn" : "b-ok") + "\">" + (vl.rot ? ("開放(" + vl.eras.join(",") + ")") : "標準 H-J") + "</span>"
        + "<span class=\"badge mono\">" + (d.w || 0) + "勝 " + (d.l || 0) + "負 · " + wr + "</span>"
        + "</div>"
        + "<div class=\"btrack\"><div class=\"bfill\" style=\"transform:scaleX(" + (pct / 100) + ")\"></div></div>"
        + "</div>";
    }).join('');
  },
  pushUndo() { this.uh.push(structuredClone(this.ed.c)); if (this.uh.length > 20) this.uh.shift(); },
  openBuilder(v) {
    const src = v === 'act' ? S.d.decks.find(x => x.id === S.d.actDk) : v ? S.d.decks.find(x => x.id === v) : null;
    this.ed = src ? structuredClone(src) : { id: 'd_' + Date.now(), n: '新牌組', w: 0, l: 0, c: { dreepy: 4, drakloak: 3, dragapult: 3, e_psy: 10, e_fire: 6 } };
    this.uh = []; this.fC = 'all'; this.fE = 'all'; this.fSub = ''; this.fType = ''; this.fRule = ''; this.fTrait = ''; this.fEff = false; this.fInDeck = false; this._fltOpen = false; $('b-name').value = this.ed.n; $('b-q').value = '';
    this.show('builder'); this.renBuilder();
  },
  renBuilder() {
    const vl = S.val(this.ed);
    $('b-cnt').textContent = `${vl.t}/60`; $('b-cnt').className = `badge mono ${vl.ok ? 'b-ok' : 'b-err'}`;
    $('b-leg').textContent = vl.rot ? `開放(${vl.eras.join(',')})` : '標準 H-J'; $('b-leg').className = `badge ${vl.rot ? 'b-warn' : 'b-ok'}`;
    $('b-undo').disabled = !this.uh.length;
    const al = $('b-al');
    if (vl.rot) { al.style.display = 'block'; al.style.background = 'rgba(245,158,11,.18)'; al.textContent = `提示：牌組包含退環境世代 (${vl.eras.join(', ')}) 卡牌`; }
    else al.style.display = 'none';
    const fSub = this.fSub || '', fType = this.fType || '', fRule = this.fRule || '', fTrait = this.fTrait || '', fEff = Boolean(this.fEff), fInDeck = Boolean(this.fInDeck);
    const activeTags = [];
    if (this.fC !== 'all') activeTags.push({ k: 'c', lbl: { pokemon: '寶可夢', trainer: '訓練家', energy: '能量' }[this.fC] || this.fC });
    if (fSub) activeTags.push({ k: 'sub', lbl: { basic: '基礎', stage1: '1階', stage2: '2階', item: '物品', supporter: '支援者', tool: '道具', stadium: '競技場', basicE: '基本能', specialE: '特殊能' }[fSub] || fSub });
    if (fType) activeTags.push({ k: 'type', lbl: ({ fire:'火',grass:'草',water:'水',lightning:'雷',psychic:'超',fighting:'鬥',dark:'惡',metal:'鋼',dragon:'龍',colorless:'無' }[fType] || fType) + '系' });
    if (this.fE !== 'all') activeTags.push({ k: 'era', lbl: this.fE === 'rot' ? '退環境' : this.fE === 'std' ? '標準 H-J' : this.fE + '代' });
    if (fRule) activeTags.push({ k: 'rule', lbl: fRule.toUpperCase() });
    if (fTrait) activeTags.push({ k: 'trait', lbl: '太晶' });
    if (fEff) activeTags.push({ k: 'eff', lbl: '⚡有技能' });
    if (fInDeck) activeTags.push({ k: 'deck', lbl: '已在牌組' });
    const fCnt = $('b-flt-cnt'), fClr = $('b-flt-clr'), fPop = $('b-flt-pop'), fChips = $('b-chips');
    if (fCnt) { fCnt.textContent = String(activeTags.length); fCnt.style.display = activeTags.length ? 'inline-flex' : 'none'; }
    if (fClr) fClr.style.display = activeTags.length ? 'inline-flex' : 'none';
    if (fChips) fChips.innerHTML = activeTags.map(t => `<button type="button" class="b-chip" data-a="clrTag" data-v="${t.k}">${esc(t.lbl)} ×</button>`).join('');
    if (fPop) {
      fPop.hidden = !this._fltOpen;
      if (this._fltOpen) {
        const pill = (act, a, v, lbl, extra = '') => `<button type="button" class="pill ${act ? 'on' : ''}" data-a="${a}" data-v="${v}"${extra}>${lbl}</button>`;
        const types = [['fire','火'],['grass','草'],['water','水'],['lightning','雷'],['psychic','超'],['fighting','鬥'],['dark','惡'],['metal','鋼'],['dragon','龍'],['colorless','無']];
        const subs = this.fC === 'trainer' ? [['item','物品'],['supporter','支援者'],['tool','道具'],['stadium','競技場']]
          : this.fC === 'energy' ? [['basicE','基本能'],['specialE','特殊能']]
          : [['basic','基礎'],['stage1','1階'],['stage2','2階'],['item','物品'],['supporter','支援者'],['tool','道具'],['stadium','競技場']];
        fPop.innerHTML = `<div class="b-flt-hdr" id="b-flt-drag"><strong>⠿ 篩選條件（按住拖曳）</strong><button type="button" class="btn" style="min-height:24px;padding:1px 8px;font-size:10.5px" data-a="closeFlt">關閉 ✕</button></div><div class="b-flt-grp"><span>類別</span><div>${[['all','全部'],['pokemon','寶可夢'],['trainer','訓練家'],['energy','能量']].map(([k,n])=>pill(this.fC===k,'fltC',k,n)).join('')}</div></div>`
          + `<div class="b-flt-grp"><span>子類</span><div>${subs.map(([k,n])=>pill(fSub===k,'fltSub',k,n)).join('')}</div></div>`
          + `<div class="b-flt-grp"><span>屬性</span><div>${types.map(([k,n])=>pill(fType===k,'fltType',k,`${orb(k,11)}${n}`)).join('')}</div></div>`
          + `<div class="b-flt-grp"><span>世代</span><div>${[['all','全部'],['std','標準 H-J'],['H','H代'],['G','G代'],['F','F代'],['rot','退環境']].map(([k,n])=>pill(this.fE===k,'fltE',k,n)).join('')}</div></div>`
          + `<div class="b-flt-grp"><span>規則/標籤</span><div>${pill(fRule==='ex','fltRule','ex','ex')}${pill(fRule==='ace_spec','fltRule','ace_spec','ACE SPEC')}${pill(fTrait==='tera','fltTrait','tera','太晶')}${pill(fEff,'fltEff','1','⚡有技能')}${pill(fInDeck,'fltDeck','1','已在牌組')}</div></div>`;
      }
    }
    /* v99-flt-drag */
    if (fPop && this._fltOpen) {
      const hdr = fPop.querySelector('#b-flt-drag');
      if (hdr && !hdr.dataset.bound) {
        hdr.dataset.bound = '1';
        hdr.addEventListener('pointerdown', ev => {
          if (ev.target.closest('button')) return;
          ev.preventDefault();
          const rc = fPop.getBoundingClientRect();
          const sx = ev.clientX, sy = ev.clientY, ox = rc.left, oy = rc.top;
          const mv = e => {
            const nx = Math.max(8, Math.min(innerWidth - rc.width - 8, ox + (e.clientX - sx)));
            const ny = Math.max(8, Math.min(innerHeight - 60, oy + (e.clientY - sy)));
            fPop.style.left = nx + 'px'; fPop.style.top = ny + 'px'; fPop.style.right = 'auto';
            this._fltPos = { x: nx, y: ny };
          };
          const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
          window.addEventListener('pointermove', mv);
          window.addEventListener('pointerup', up);
        });
      }
      if (this._fltPos) { fPop.style.left = this._fltPos.x + 'px'; fPop.style.top = this._fltPos.y + 'px'; }
    }
    const q = $('b-q').value.trim().toLowerCase();
    const eraOpt = this.fE === 'std' ? '' : (this.fE === 'all' || this.fE === 'rot') ? '' : this.fE;
    const baseHits = (typeof searchCards === 'function' ? searchCards({ q, cat: this.fC === 'all' ? '' : this.fC, sub: fSub, type: fType, era: eraOpt, rule: fRule, trait: fTrait, hasEffect: fEff, legalOnly: this.fE === 'std' }) : Object.values(DB));
    const filtered = baseHits.filter(c => (this.fE !== 'rot' || isRot(c.era, c)) && (!fInDeck || (this.ed.c[c.id] || 0) > 0));
    /* v99-release-sort */
    const eraRank = { F: 1, G: 2, H: 3, I: 4, J: 5 };
    const reUrl = new RegExp('/(?:SV|SWSH)/([^/]+)/(\\d+)/', 'i');
    const reId  = new RegExp('tcgdex_[A-Z]_([A-Za-z0-9]+)_(\\d+)');
    const parseRel = c => {
      const u = String(c.artUrl || '');
      const mUrl = u.match(reUrl);
      if (mUrl) return { e: eraRank[c.era] || 9, s: mUrl[1].toUpperCase(), n: parseInt(mUrl[2], 10) || 9999 };
      const mId = String(c.id || '').match(reId);
      if (mId) return { e: eraRank[c.era] || 9, s: mId[1].toUpperCase(), n: parseInt(mId[2], 10) || 9999 };
      return { e: eraRank[c.era] || 9, s: 'ZZZ', n: c.dex || 9999 };
    };
    filtered.sort((a, b) => {
      const ra = parseRel(a), rb = parseRel(b);
      if (ra.e !== rb.e) return ra.e - rb.e;
      if (ra.s !== rb.s) return ra.s.localeCompare(rb.s, undefined, { numeric: true });
      if (ra.n !== rb.n) return ra.n - rb.n;
      return String(a.n || '').localeCompare(String(b.n || ''), 'zh-Hant');
    });
    const lim = this._libLim || 60;
    const shown = filtered.slice(0, lim);
    const moreBtn = filtered.length > lim ? `<button type="button" class="btn btn-p" style="grid-column:1/-1;min-height:38px;margin:6px 0" data-a="libMore">顯示更多（已顯示 ${shown.length} / ${filtered.length} 張）</button>` : '';
    const emptyTip = !filtered.length ? '<div style="grid-column:1/-1;padding:28px;text-align:center;color:var(--tx2);font-size:12px">找不到符合條件的卡牌，請按「重設」或放寬篩選條件</div>' : '';
    $('b-lib').innerHTML = emptyTip + shown.map(c => {
      const qty = this.ed.c[c.id] || 0;
      return `<div class="lib-card"><div style="aspect-ratio:5/7;display:flex;flex-direction:column;cursor:pointer" data-a="bDet" data-v="${c.id}">${this.card(c)}</div><div class="step"><button data-a="bSub" data-v="${c.id}">−</button><strong class="mono">${qty}</strong><button data-a="bAdd" data-v="${c.id}">+</button></div></div>`;
    }).join('') + moreBtn;
    $('b-lst').innerHTML = Object.entries(this.ed.c).map(([id, qty]) => {
      const c = DB[id]; if (!c) return '';
      return `<div class="btw" style="background:var(--s2);padding:4px 7px;border-radius:7px;cursor:pointer" data-a="bDet" data-v="${id}"><div class="row" style="min-width:0">${this.fName(c)}<span class="badge mono">${c.era}</span></div><div class="row"><button class="btn" style="min-height:22px;padding:0 7px" data-a="bSub" data-v="${id}">−</button><strong class="mono">${qty}</strong><button class="btn" style="min-height:22px;padding:0 7px" data-a="bAdd" data-v="${id}">+</button></div></div>`;
    }).join('');
  },

  /* Persistent Arena Mount & Diff-Patch Render */
  mountArena() {
    if (!$('v-battle').classList.contains('on')) this.show('battle');
    this.slots = {};
    const mk = (k, lbl) => {
      const d = document.createElement('div');
      d.className = 'fslot empty'; d.dataset.drop = k; d.dataset.a = 'slotTap'; d.dataset.v = k; d.textContent = lbl;
      this.slots[k] = d; return d;
    };
    $('s-aact').replaceChildren(mk('a-act', '對手出戰'));
    $('s-pact').replaceChildren(mk('p-act', '我方出戰'));
    $('r-aben').replaceChildren(...Array.from({ length: 8 }, (_, i) => mk(`a-ben-${i}`, '備戰')));
    $('r-pben').replaceChildren(...Array.from({ length: 8 }, (_, i) => mk(`p-ben-${i}`, '備戰')));
    $('cast-zone').dataset.drop = 'CAST';
    if (!this._dragBound) { this._dragBound = 1; this.bindDrag(); this.bindBenchDrag(); }
    try { Arena3D.mount($('ar-root'), this, E, DB, S); } catch (e) { console.warn(e); }
  },
  patchSlot(k, m, lbl) {
    const el = this.slots[k]; if (!el) return;
    const _bm = k.match(/^([pa])-ben-(\d+)$/); if (_bm) { const _mx = E.getBenchMax ? E.getBenchMax(_bm[1]) : 5; el.style.display = (Number(_bm[2]) >= _mx && !m) ? 'none' : ''; }
    const g = E.G;
    const isMyPromo = Boolean(g && ((g.mode === 'pvp' && g.pendingPromote === E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p')));
    if (!m) {
      el.className = 'fslot empty' + (k === 'p-act' && isMyPromo ? ' drop-ok' : '');
      el.removeAttribute('data-u'); el.removeAttribute('data-cid'); el.removeAttribute('data-cond');
      el.textContent = k === 'p-act' && isMyPromo ? '拖拉備戰怪至此上場' : lbl;
      return;
    }
    if (g?.ph === 'setup' && k.startsWith('a-')) { el.className = 'fslot empty'; el.removeAttribute('data-u'); el.removeAttribute('data-cid'); el.textContent = '裡側覆蓋'; return; }
    const c = DB[m.id], mx = E.mHp(m), rem = Math.max(0, mx - m.dmg), pct = Math.max(0, Math.min(1, rem / mx));
    if (el.dataset.u !== m.u || el.dataset.cid !== m.id) {
      el.className = 'fslot'; el.dataset.u = m.u; el.dataset.cid = m.id;
      el.innerHTML = `<div class="en-tuck js-en"></div><div class="fslot-in"><div class="btw" style="font-size:10px;gap:2px;min-width:0"><div class="row" style="gap:2px;flex:1;min-width:0;overflow:hidden">${this.stgBadge(c)}${this.fName(c)}<span class="js-mu row" style="gap:1px"></span></div><span class="mono js-hp" style="font-weight:900;font-size:10px;flex-shrink:0"></span></div><div class="f-art">${this.art(c, 1)}</div><div class="col" style="gap:2px"><div class="btrack"><div class="bfill js-bar"></div></div><div class="row js-st" style="gap:3px;min-height:14px;flex-wrap:wrap"></div></div></div>`;
    }
    const isPlayer = k.startsWith('p-');
    const isBench = k.startsWith('p-ben-');
    const isKoPick = Boolean(isMyPromo && isBench);
    const inSetupEdit = Boolean(g?.ph === 'setup' && !(g.mode === 'pvp' && g.p.prz.length > 0));
    const canDragSlot = !this.boardSel && Boolean((isBench && (isMyPromo || inSetupEdit || this.swapMode || E.canRetreatNow())) || (k === 'p-act' && inSetupEdit));
    const isCandyT = Boolean(g?.candy && g.candy.tk === k);
    const canAb = isPlayer && E.canUseAbility(k);
    el.classList.toggle('ko', isKoPick || Boolean(isBench && this.swapMode));
    el.classList.toggle('bench-drag', canDragSlot);
    el.classList.toggle('candy-t', isCandyT);
    el.classList.toggle('ab-used', Boolean(m.abUsed));
    el.classList.toggle('drop-ok', Boolean(k === 'p-act' && this.swapMode));
    el.querySelector('.js-hp').textContent = `${rem}/${mx}`;
    const bar = el.querySelector('.js-bar');
    bar.style.transform = `scaleX(${pct})`;
    bar.className = `bfill js-bar ${pct <= 0.25 ? 'low' : pct <= 0.55 ? 'mid' : ''}`;
    const enWrap = el.querySelector('.js-en');
    const sw = el.clientWidth || 110, sh = el.clientHeight || 110;
    enWrap.style.setProperty('--hx', `${Math.round((sw - sh) / 2)}px`);
    enWrap.innerHTML = this.enTuck(m.en, m.tool, k, Boolean(m.toolUsed));
    const muEl = el.querySelector('.js-mu');
    if (muEl) muEl.innerHTML = isPlayer ? this.matchupArrows(c) : '';
    el.dataset.cond = m.cond || '';
    const condTxt = { paralyzed: '⚡ 麻痺', poisoned: '☠ 中毒', burned: '🔥 灼傷', asleep: '💤 睡眠' }[m.cond] || '';
    el.querySelector('.js-st').innerHTML = `${canAb ? '<span class="badge b-ab" style="font-size:8px;padding:0 4px">特性雙擊</span>' : ''}${m.abUsed ? '<span class="badge" style="font-size:8px;padding:0 3px">特性已用</span>' : ''}${isCandyT ? '<span class="badge b-warn" style="font-size:8px;padding:0 3px">拖2階至此</span>' : ''}`;
    let cfx = el.querySelector('.cond-fx');
    if (m.cond) {
      if (!cfx) { cfx = document.createElement('div'); cfx.className = 'cond-fx'; el.querySelector('.fslot-in')?.appendChild(cfx); }
      if (cfx.dataset.c !== m.cond) {
        cfx.dataset.c = m.cond;
        if (m.cond === 'paralyzed') {
          cfx.innerHTML = `<svg class="fx-elec" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="8,14 28,28 18,46 42,58 26,86" fill="none" stroke="#fef08a" stroke-width="3.2" stroke-linejoin="round"/><polyline points="92,18 70,34 84,52 60,68 78,90" fill="none" stroke="#38bdf8" stroke-width="2.8" stroke-linejoin="round"/></svg><svg class="fx-elec fx-elec2" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="20,6 46,24 38,38 66,48 54,74 86,88" fill="none" stroke="#facc15" stroke-width="2.4" stroke-linejoin="round"/></svg><span class="cond-tag cond-tag-paralyzed">${condTxt}</span>`;
        } else if (m.cond === 'poisoned') {
          const bsHtml = [[16,10,0],[34,13,.4],[54,9,.9],[72,14,.25],[84,11,1.15],[44,8,1.45]].map(([l,sz,dl]) => `<span class="fx-pb" style="left:${l}%;width:${sz}px;height:${sz}px;animation-delay:-${dl}s"></span>`).join('');
          cfx.innerHTML = `<div class="fx-p-mist"></div>${bsHtml}<span class="cond-tag cond-tag-poisoned">${condTxt}</span>`;
        } else if (m.cond === 'asleep') {
          cfx.innerHTML = `<span class="fx-zzz">Zzz</span><span class="cond-tag cond-tag-asleep">${condTxt}</span>`;
        } else {
          cfx.innerHTML = `<span class="cond-tag cond-tag-${m.cond}">${condTxt}</span>`;
        }
      }
    } else if (cfx) cfx.remove();
    const bs = this.boardSel;
    let ov = el.querySelector('.sp-ov');
    if (bs?.kind === 'spread' && k.startsWith('a-ben-')) {
      const bi = +k.split('-')[2], val = bs.al[bi] || 0, cap = bs.caps[bi] || 0;
      const canAdd = bs.rem() > 0 && val < cap;
      el.classList.toggle('bd-pick', canAdd || val > 0);
      if (!ov) { ov = document.createElement('div'); ov.className = 'sp-ov'; el.appendChild(ov); }
      ov.innerHTML = val > 0
        ? `<span class="sp-pill ${val >= cap ? 'sp-ko' : ''}">-${val}${val >= cap ? ' 氣絕' : ''}</span><button type="button" class="sp-sub" data-a="spSub" data-v="${bi}">−10</button>`
        : '';
    } else {
      if (ov) ov.remove();
      el.classList.toggle('bd-pick', Boolean(bs?.kind === 'pick' && bs.keys.has(k)));
    }
  },
  render() {
    const g = E.G; if (!g) return;
    const ar = $('ar-root'), pm = $('playmat'), tb = $('turn-banner');
    const isOpp = isOppPhase(g);
    const isMyPromo = Boolean((g.mode === 'pvp' && g.pendingPromote === E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p'));
    const isPvpOpp = Boolean(g.mode === 'pvp' && g.ph === 'opp' && !isMyPromo);
    const mySetupReady = Boolean(g.mode === 'pvp' && g.ph === 'setup' && g.p.prz.length > 0);
    const oppSetupReady = Boolean(g.mode === 'pvp' && g.ph === 'setup' && g.a.prz.length > 0);

    const isOppTurn = Boolean(isOpp && !isMyPromo);
    if (ar) ar.classList.toggle('opp-turn', isOppTurn);
    if (pm) {
      pm.classList.toggle('opp-turn', isOppTurn);
      pm.classList.toggle('opp', isOppTurn);
      pm.classList.toggle('my-turn', !isOpp && g.ph !== 'over');
    }
    if (tb) {
      tb.className = 'turn-banner ' + (this.boardSel || isMyPromo || this.swapMode || g.candy ? 'ko-b' : isOppTurn ? 'opp' : g.ph === 'setup' ? 'setup' : g.ph === 'over' ? 'over' : 'mine');
      if (this.boardSel?.kind === 'spread') {
        const rem = this.boardSel.rem();
        tb.innerHTML = `直接點擊對手備戰區分配傷害（剩餘 ${rem}） <button class="btn btn-p" style="min-height:19px;padding:0 8px;font-size:10px;margin-left:6px" data-a="bsOk" ${rem ? 'disabled' : ''}>確認發動</button>${this.boardSel.cancel ? '<button class="btn" style="min-height:19px;padding:0 7px;font-size:10px;margin-left:4px" data-a="bsCancel">取消</button>' : ''}`;
      } else if (this.boardSel?.kind === 'pick') {
        tb.innerHTML = `${esc(this.boardSel.title)} ${this.boardSel.cancel ? '<button class="btn" style="min-height:19px;padding:0 7px;font-size:10px;margin-left:6px" data-a="bsCancel">取消</button>' : ''}`;
      } else if (isMyPromo) tb.innerHTML = '戰鬥寶可夢氣絕，請從備戰區拖拉或點擊寶可夢上場';
      else if (g.candy) tb.innerHTML = `神奇糖果已指定：將手牌 2 階進化卡拖上目標寶可夢 <button class="btn" style="min-height:19px;padding:0 7px;font-size:10px;margin-left:6px" data-a="cancelSwap">取消</button>`;
      else if (this.swapMode) tb.innerHTML = `請從備戰區將寶可夢拖拉上戰鬥場換人 <button class="btn" style="min-height:19px;padding:0 7px;font-size:10px;margin-left:6px" data-a="cancelSwap">取消</button>`;
      else if (g.ph === 'setup') {
        const ord = (g.mode === 'pvp' && !g.firstChosen) ? ' · 等擲幣' : (g.f === 'p' ? ' · 先攻' : ' · 後攻');
        const mn = ((g.mode !== 'pvp' || g.firstChosen) && g.mullNote) ? ' · ' + g.mullNote : '';
        tb.textContent = (mySetupReady ? '已準備' : oppSetupReady ? '對手已就緒' : '擺陣') + ord + mn;
      }
      else if (isPvpOpp) tb.textContent = '對手回合';
      else if (isOpp) tb.textContent = '電腦回合';
      else if (g.ph === 'over') tb.textContent = '對戰結束';
      else tb.textContent = '你的回合';
    }
    const hd = $('hand-dock'), adk = $('act-dock');
    if (hd) hd.removeAttribute('inert');
    if (adk) adk.removeAttribute('inert');

    const ohb = $('opp-hand-bar');
    if (ohb) {
      const cnt = g.a.hand.length;
      const show = Math.min(cnt, 7);
      ohb.innerHTML = `<div class="oh-fan">${Array.from({ length: show }, () => '<span class="oh-c"></span>').join('')}</div><span class="mono" style="font-size:10px;font-weight:900;color:var(--gold)">敵手 ${cnt}</span>`;
    }

    $('a-pn').textContent = g.a.prz.length; $('p-pn').textContent = g.p.prz.length;
    ['a', 'p'].forEach(s => {
      $(`${s}-pg`).innerHTML = Array.from({ length: 6 }, (_, i) => { const taken = i < (6 - g[s].prz.length); return `<div class="cback ${taken ? 'taken' : ''}" data-pz="${s}-${i}"></div>`; }).join('');
      const top = g[s].dis[g[s].dis.length - 1];
      const topScan = top ? (safeUrl(S.d?.art?.[top.id]?.url) || safeUrl(DB[top.id]?.artUrl)) : '';
      const oppH = s === 'a' ? `<div class="pile-item"><div class="cback pile-card"><span class="pile-cnt">${g.a.hand.length}</span></div><span style="font-size:9px;color:var(--gold);font-weight:900">敵手</span></div>` : '';
      $(`pile-${s}`).innerHTML = `${oppH}<div class="pile-item"><div class="cback deck-3d pile-card" id="dk-p-${s}"><span class="pile-cnt">${g[s].dk.length}</span></div><span style="font-size:9px;color:var(--tx2)">牌庫</span></div><div class="pile-item"><div class="pile-dis" data-a="disView" data-v="${s}">${top ? (topScan ? `<img class="full-scan" src="${esc(toLowArt(topScan))}" ${corsAttr(topScan)} referrerpolicy="no-referrer" alt=""/>` : `<div style="width:100%;padding:2px">${this.art(DB[top.id])}</div>`) : '棄牌'}<span class="pile-cnt">${g[s].dis.length}</span></div><span style="font-size:9px;color:var(--tx2)">棄牌</span></div>`;
    });
    this.patchSlot('a-act', g.a.act, '對手出戰');
    this.patchSlot('p-act', g.p.act, '我方出戰');
    for (let i = 0; i < 8; i++) {
      this.patchSlot(`a-ben-${i}`, g.a.ben[i], '備戰');
      this.patchSlot(`p-ben-${i}`, g.p.ben[i], '備戰');
    }

    const sd = $('sta-dock'), ms = $('mh-sta');
    const isPeekOpen = Boolean($('modal')?.classList.contains('open') && $('modal')?.classList.contains('peek'));
    const isActSta = g.sta === '桌台市';
    const canSta = isActSta && g.ph === 'main' && !g.q.staU && !isMyPromo && g.p.dk.length > 0;
    if (g.sta) {
      const staTxt = isPeekOpen ? '點擊還原選牌窗' : !isActSta ? '被動生效中' : g.q.staU ? '本回已用 1/1' : g.ph !== 'main' ? (isOpp ? '對手回合 · 鎖定' : '等待開局') : '點擊發動 0/1';
      sd.className = `sta-dock has-sta ${isPeekOpen ? 'peek-resume' : g.q.staU ? 'used sta-used' : canSta ? '' : 'used sta-lock'}`;
      sd.innerHTML = `<div class="stripe st-stadium"></div><div class="col" style="padding:5px;align-items:center;justify-content:center;flex:1;text-align:center"><strong style="font-size:11px;color:${(canSta || isPeekOpen) ? '#6ee7b7' : g.q.staU ? 'var(--gold)' : '#cbd5e1'}">${esc(g.sta)}</strong><span class="badge ${(canSta || isPeekOpen) ? 'b-ok' : g.q.staU ? 'b-warn' : ''}">${staTxt}</span></div>`;
      ms.style.display = 'inline-flex';
      ms.style.transform = (g.q.staU && !isPeekOpen) ? 'rotate(7deg)' : '';
      ms.textContent = isPeekOpen ? '還原選牌' : `${g.sta} ${g.q.staU ? '已用' : canSta ? '0/1' : '鎖定'}`;
      ms.disabled = false;
      ms.classList.toggle('is-off', !canSta && !isPeekOpen);
    } else {
      sd.className = 'sta-dock'; sd.innerHTML = '<span style="font-size:10px;color:var(--tx2)">競技場</span>'; ms.style.display = 'none'; ms.style.transform = '';
    }

    const setLbl = mySetupReady ? '已準備' : oppSetupReady ? '準備完成 · 對手就緒' : '準備完成';
    $('box-set').innerHTML = g.ph === 'setup' ? `<button class="btn ${mySetupReady ? 'btn-ok' : 'btn-p'}" style="width:100%;min-height:38px" data-a="confirm" ${(!g.p.act || mySetupReady) ? 'disabled' : ''}>${setLbl}</button>` : '';
    $('mh-set').style.display = g.ph === 'setup' ? 'inline-flex' : 'none';
    $('mh-set').className = `btn ${mySetupReady ? 'btn-ok' : 'btn-p'}`;
    $('mh-set').textContent = mySetupReady ? '已準備' : '準備完成';
    $('mh-set').disabled = !g.p.act || mySetupReady;

    $('mh-t').textContent = `第${g.t}回`; $('mh-pr').textContent = `${g.p.prz.length}:${g.a.prz.length}`; $('mh-dk').textContent = g.p.dk.length;
    if ($('mh-ah')) $('mh-ah').textContent = `敵手 ${g.a.hand.length}`;
    $('btn-end').disabled = $('mh-end').disabled = g.ph !== 'main' || E.busy || Boolean(g.pendingPromote);
    $('r-q').innerHTML = [['能', g.q.en], ['支', g.q.sup], ['場', g.q.sta], ['撤', g.q.ret]].map(([n, u]) => `<div class="rcell ${u ? 'used' : ''}"><span>${n}</span><strong class="mono">${u}/1</strong></div>`).join('');

    const preCoin = Boolean(g.mode === 'pvp' && g.ph === 'setup' && !g.firstChosen);
    const _ph = $('p-hand');
    if (_ph) {
      if (preCoin || !g.p.hand.length) {
        if (_ph.childElementCount) { _ph.classList.add('no-tr'); _ph.innerHTML = ''; }
      } else {
        const oppActId = g.a?.act?.id || '';
        const prevMap = new Map();
        for (const ch of [..._ph.children]) {
          if (ch.dataset?.u) prevMap.set(ch.dataset.u, ch);
          else ch.remove();
        }
        const wantOrder = [];
        let structChanged = prevMap.size !== g.p.hand.length;
        g.p.hand.forEach((o, i) => {
          const uKey = String(o.u);
          const isArmedCandy = Boolean(g.candy && g.candy.u === o.u);
          const ok = !isArmedCandy && !this.boardSel && !this.swapMode && E.canPlay(i);
          const cls = ok ? 'play-ok' : (g.ph === 'main' && !isOpp && !E.busy) || isArmedCandy || this.boardSel || this.swapMode ? 'locked' : '';
          const tag = isArmedCandy ? '已指定糖果' : '';
          const flyCls = this._flying.has(o.u) ? ' is-flying' : '';
          const cu = S.d?.art?.[o.id];
          const rk = `${o.id}|${tag}|${oppActId}|${cu?.url || ''}|${cu?.crop ? 1 : 0}`;
          let el = prevMap.get(uKey);
          if (el) {
            prevMap.delete(uKey);
            if (!el.querySelector('.hcard-face') || el.dataset.rk !== rk) {
              el.innerHTML = `<div class="hcard-face">${this.card(DB[o.id], tag, true)}</div>`;
              el.dataset.rk = rk;
            }
          } else {
            structChanged = true;
            el = document.createElement('div');
            el.dataset.u = uKey;
            el.dataset.rk = rk;
            el.innerHTML = `<div class="hcard-face">${this.card(DB[o.id], tag, true)}</div>`;
          }
          const hasTouch = el.classList.contains('hand-touch');
          const fullCls = `hcard${cls ? ' ' + cls : ''}${flyCls}${hasTouch ? ' hand-touch' : ''}`;
          if (el.className !== fullCls) el.className = fullCls;
          if (el.dataset.hi !== String(i)) el.dataset.hi = String(i);
          if (el.dataset.cid !== String(o.id)) el.dataset.cid = String(o.id);
          wantOrder.push(el);
        });
        for (const stale of prevMap.values()) { stale.remove(); structChanged = true; }
        if (!structChanged) {
          for (let i = 0; i < wantOrder.length; i++) {
            if (_ph.children[i] !== wantOrder[i]) { structChanged = true; break; }
          }
        }
        if (structChanged) _ph.classList.add('no-tr');
        wantOrder.forEach((el, i) => {
          if (_ph.children[i] !== el) _ph.insertBefore(el, _ph.children[i] || null);
        });
      }
    }

    const act = g.p.act, ad = $('act-dock');
    if (this.boardSel) {
      const bs = this.boardSel;
      if (bs.kind === 'spread') {
        const rem = bs.rem();
        ad.innerHTML = `<div class="col" style="gap:5px;text-align:center"><strong style="color:var(--gold);font-size:11px">點擊對手備戰格分配傷害（右鍵 -10）</strong><span class="badge b-warn mono" style="align-self:center;font-size:11px">剩餘 ${rem} 點</span><button class="btn btn-p" style="min-height:34px;width:100%" data-a="bsOk" ${rem ? 'disabled' : ''}>確認發動招式</button><button class="btn" style="min-height:26px;width:100%" data-a="bsReset">重設分傷</button>${bs.cancel ? '<button class="btn" style="min-height:26px;width:100%" data-a="bsCancel">取消</button>' : ''}</div>`;
      } else {
        ad.innerHTML = `<div class="col" style="gap:5px;text-align:center"><strong style="color:#7dd3fc;font-size:10.5px">${esc(bs.title)}</strong>${bs.cancel ? '<button class="btn" style="min-height:30px;width:100%" data-a="bsCancel">取消選擇</button>' : ''}</div>`;
      }
    } else if (!act) ad.innerHTML = g.ph === 'setup' ? '' : `<div style="text-align:center;color:var(--tx3);font-size:10.5px">${isMyPromo ? '拖備戰怪上場' : '等待上場'}</div>`;
    else {
      const ac = DB[act.id], defC = g.a.act ? DB[g.a.act.id] : null;
      const noA = g.ph !== 'main' || E.busy || (g.t === 1 && g.f === 'p') || isCondBlocked(act, 'attack');
      const rCost = E.retCost(act);
      const canRet = E.canRetreatNow();
      const canActAb = E.canUseAbility('p-act');
      const condWarn = ({
        paralyzed: `<div class="badge b-warn" style="justify-content:center;font-size:10px">⚡ 麻痺中：本回合無法攻擊與撤退</div>`,
        asleep: `<div class="badge" style="justify-content:center;font-size:10px;background:rgba(29,78,216,.38);border-color:#60a5fa;color:#dbeafe">💤 睡眠中：目前無法攻擊與撤退</div>`,
        poisoned: `<div class="badge" style="justify-content:center;font-size:10px;background:rgba(147,51,234,.35);border-color:#c084fc;color:#f3e8ff">☠ 中毒中：回合間扣 10 傷害</div>`,
        burned: `<div class="badge b-err" style="justify-content:center;font-size:10px">🔥 灼傷中：回合間扣 20 傷害</div>`,
        confused: `<div class="badge b-warn" style="justify-content:center;font-size:10px">混亂中：出招前擲幣，反面自傷 30 並失敗</div>`
      })[act.cond] || '';
      const abBtn = ac.abAct ? `<button class="btn ${canActAb ? 'btn-p' : 'is-off'}" style="min-height:24px;padding:1px 8px;font-size:10px;width:100%;margin-top:3px" data-a="useAb" data-v="p-act">${act.abUsed ? '本回合已發動特性' : '發動特性'}</button>` : '';
      const _abN = typeof ac.ab === 'string' ? ac.ab.trim() : String(ac.ab?.n || ac.ab?.name || '').trim();
      const abHtml = _abN ? `<div class="ab-strip">特性：${esc(_abN)}${abBtn}</div>` : '';
      const atksHtml = E._getAtks(act).map((a, i) => {
        const psB = a.ps ? (6 - g.a.prz.length) * a.ps : 0;
        const enB = (a.perE ? act.en.length * a.perE : 0)
          + (a.perBothActE ? (act.en.length + (g.a.act?.en?.length || 0)) * a.perBothActE : 0)
          + (a.perSelfDmg ? act.dmg * a.perSelfDmg : 0)
          + (a.vsEvoBonus && defC && defC.st > 0 ? a.vsEvoBonus : 0)
          + (a.perOppBen ? E.benOcc('a').length * a.perOppBen : 0);
        const tlB = E.dmgBonus(act) + E.elecBonus('p', act);
        const wk = (!a.shred && defC && defC.weak === ac.type) ? 2 : 1;
        const base = (defC?.ab?.blockAbMon && ac.ab && !a.shred && !a.ignoreEff) ? 0 : (a.d + psB + enB + tlB);
        const live = base * wk;
        const gxOff = Boolean(a.gx && g.p.gxUsed);
        const okA = !noA && !gxOff && !(act.cantAtkTurn && act.cantAtkTurn === g.t) && E.canPay(act.en, a.c);
        const gxTag = gxOff ? '<span class="badge" style="font-size:8.5px;padding:0 4px">GX已用</span>' : a.gx ? '<span class="badge b-warn" style="font-size:8.5px;padding:0 4px">GX</span>' : '';
        return `<button class="atk-btn ${okA ? '' : 'is-off'}" data-a="atk" data-v="${i}"><div class="btw" style="width:100%"><span class="row" style="gap:3px;min-width:0">${a.c.map(x => orb(x, 12)).join('')}<strong style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.n)}</strong>${gxTag}</span>${this.dmgHtml(base, live, a.spread, wk)}</div>${a.desc ? `<div class="atk-sub">${esc(a.desc)}</div>` : ''}</button>`;
      }).join('');
      const isRetMode = this.swapMode?.kind === 'retreat';
      ad.innerHTML = condWarn + abHtml + atksHtml +
        `<button class="btn ${isRetMode ? 'btn-warn' : canRet ? '' : 'is-off'}" style="min-height:26px;font-size:10.5px" data-a="ret">${isRetMode ? '取消撤退' : act.cond === 'paralyzed' ? '⚡ 麻痺無法撤退' : act.cond === 'asleep' ? '💤 睡眠無法撤退' : '撤退'} ${Array.from({ length: rCost }, () => orb('colorless', 11)).join('') || '0'}</button>`;
    }
    this.syncTimer(); this.syncLog();
    try { const _ph2 = $('p-hand'); Arena3D.layoutHand(_ph2); if (_ph2) { void _ph2.offsetWidth; _ph2.classList.remove('no-tr'); } window.__ptcgPreloadMatch?.(g, DB); Arena3D.sync(g, this, E, DB, S); } catch (_) {}
  },
  syncTimer(bonus = 0) {
    const g = E.G; if (!g) return;
    const liveTm = (g.mode === 'pvp' && Number.isFinite(g.turnEndsAt) && g.turnEndsAt > 0 && g.ph !== 'setup' && g.ph !== 'over')
      ? computeRemainingSeconds(g.turnEndsAt, g.tm, Date.now(), MAX_TURN_SEC)
      : Math.max(0, Math.min(MAX_TURN_SEC, Math.floor(Number.isFinite(g.tm) ? g.tm : MAX_TURN_SEC)));
    g.tm = liveTm;
    const lbl = phaseLabel(g);
    const pct = Math.max(0, Math.min(1, liveTm / MAX_TURN_SEC));
    const bt = $('box-tm');
    if (bt) bt.innerHTML = `<div class="btw" style="font-size:10.5px"><span class="badge mono">第${g.t}回 · ${lbl}</span><strong class="mono" style="color:${liveTm <= 12 ? '#fda4af' : 'var(--gold)'}">${liveTm}秒</strong></div><div class="btrack"><div class="bfill ${liveTm <= 12 ? 'low' : liveTm <= 25 ? 'mid' : ''}" style="transform:scaleX(${pct})"></div></div>`;
    const mt = $('mh-tm');
    if (mt) mt.textContent = liveTm + '秒';
    const a3t = $('a3d-tm'), a3b = $('a3d-tmb');
    if (a3t) a3t.textContent = liveTm + 's';
    if (a3b) { a3b.style.transform = 'scaleX(' + pct + ')'; a3b.classList.toggle('low', liveTm <= 12); }
    if (bonus) {
      const popEl = (bt && bt.getBoundingClientRect().width) ? bt : mt;
      if (popEl) FX.pop(popEl, '+' + bonus + '秒', 'bonus');
    }
  },
  syncLog() {
    if (!E.G) return;
    $('r-log').innerHTML = E.G.log.map(x => `<div class="rli ${x.c}">${esc(x.m)}</div>`).join('');
  },

  /* Pure Physics Zero-Ghost Pointer Drag-and-Drop (Hand + Bench-to-Active) */
  bindDrag() {
    $('p-hand').addEventListener('pointerdown', ev => {
      const cardEl = ev.target.closest('.hcard');
      if (!cardEl || ev.button > 0) return;
      const idx = +cardEl.dataset.hi, cid = cardEl.dataset.cid;
      const sPt = toRotPt(ev.clientX, ev.clientY);
      const sx = sPt.x, sy = sPt.y;
      let drag = 0, gh = null, tgs = [], hv = null, hv3d = null, lx = sx, ly = sy;
      const cz = $('cast-zone');

      const move = e => {
        const pt = toRotPt(e.clientX, e.clientY);
        const dx = pt.x - sx, dy = pt.y - sy;
        if (!drag) {
          if (Math.hypot(dx, dy) < 7) return;
          if (E.busy || !E.canPlay(idx)) return;
          drag = 1; this.closePop(); tgs = E.targets(idx);
          window.__A3D__?.sfx?.('pickup');
          cardEl.style.visibility = 'hidden';
          gh = document.createElement('div'); gh.className = 'd-ghost'; gh.innerHTML = this.card(DB[cid]);
          document.body.appendChild(gh);
          if (window.__A3D__?.active && window.__A3D__?.ready) { document.body.classList.add('ptcg-dragging'); window.__A3D__.setDropTargets(tgs); } else { tgs.forEach(k => { if (k === 'CAST') { cz.textContent = `拖放至此中央區發動「${DB[cid].n}」`; cz.classList.add('show'); cz.dataset.ok = '1'; } else { const s = this.slotEl(k); if (s) { s.classList.add('drop-ok'); s.dataset.ok = '1'; } } }); }
        }
        const vx = Math.max(-20, Math.min(20, (pt.x - lx) * 1.3));
        const vy = Math.max(-18, Math.min(18, (ly - pt.y) * 1.1));
        lx = pt.x; ly = pt.y;
        gh.style.transform = `translate(${pt.x - 47}px,${pt.y - 66}px) perspective(500px) rotateY(${vx}deg) rotateX(${vy}deg) scale(1.06)`;
        if (window.__A3D__?.active && window.__A3D__?.ready) {
          hv3d = window.__A3D__.hitDrop(e.clientX, e.clientY, tgs);
          window.__A3D__.drawDragArc(sx, sy, pt.x, pt.y, hv3d);
        } else {
          const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
          const okHit = hit && hit.dataset.ok === '1' ? hit : null;
          if (hv && hv !== okHit) hv.classList.remove('drop-hv');
          if (okHit && okHit !== hv) window.__A3D__?.sfx?.('hoverSlot');
          if (okHit) okHit.classList.add('drop-hv');
          hv = okHit;
        }
      };

      const up = e => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        const pt = toRotPt(e.clientX, e.clientY);
        if (!drag) { if (Math.hypot(pt.x - sx, pt.y - sy) < 7) this.openPop(cid); return; }
        const tkDrop = (window.__A3D__?.active && window.__A3D__?.ready) ? hv3d : hv?.dataset?.drop;
        if (tkDrop && e.type !== 'pointercancel') {
          this.cleanDrag();
          E.execDrop(idx, tkDrop, { x: pt.x, y: pt.y });
        } else {
          const r = cardEl.getBoundingClientRect();
          const rl = isViewportRot() ? r.top : r.left, rt = isViewportRot() ? innerWidth - r.right : r.top;
          const rw = isViewportRot() ? r.height : r.width;
          this.cleanDrag({ keepGhost: true });
          if (gh && rw) {
            if (this._dragSnapAnim) { try { this._dragSnapAnim.onfinish = null; this._dragSnapAnim.cancel(); } catch (_) {} }
            const _an = gh.animate([
              { transform: `translate(${pt.x - 47}px,${pt.y - 66}px) scale(1.04)` },
              { transform: `translate(${rl}px,${rt}px) scale(${rw / 94})` }
            ], { duration: 170, easing: 'cubic-bezier(.22,1,.36,1)' });
            this._dragSnapAnim = _an;
            _an.onfinish = () => { if (this._dragSnapAnim === _an) { this._dragSnapAnim = null; this.cleanDrag(); } };
          } else this.cleanDrag();
        }
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  },

  bindBenchDrag() {
    const startFieldDrag = ev => {
      const slotEl = ev.target.closest('.fslot');
      if (!slotEl || slotEl.classList.contains('empty') || ev.button > 0) return;
      const g = E.G;
      if (!g || this.boardSel) return;
      const fromKey = slotEl.dataset.v || '';
      if (!fromKey.startsWith('p-')) return;
      const m = E.byKey(fromKey);
      if (!m) return;
      const isBench = fromKey.startsWith('p-ben-');
      const isMyPromo = (g.mode === 'pvp' && g.pendingPromote === E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
      const inSetupEdit = g.ph === 'setup' && !(g.mode === 'pvp' && g.p.prz.length > 0);
      const canDrag = inSetupEdit || (isBench && (isMyPromo || Boolean(this.swapMode) || E.canRetreatNow()));
      if (!canDrag) return;

      const sPt = toRotPt(ev.clientX, ev.clientY);
      const sx = sPt.x, sy = sPt.y;
      let drag = 0, gh = null, hv = null, lx = sx, ly = sy, gw = 94, ghH = 132;
      const validDrops = inSetupEdit
        ? ['p-act', ...Array.from({ length: E.getBenchMax ? E.getBenchMax('p') : 5 }, (_, i) => `p-ben-${i}`), 'p-hand'].filter(k => k !== fromKey)
        : ['p-act'];

      const move = e => {
        const pt = toRotPt(e.clientX, e.clientY);
        if (!drag) {
          if (Math.hypot(pt.x - sx, pt.y - sy) < 12) return;
          drag = 1; this._resetSlotTapState?.(); this.closePop();
          window.__A3D__?.sfx?.('pickup');
          const sb = FX.localBox(slotEl.getBoundingClientRect());
          gw = Math.max(76, sb.width); ghH = Math.max(92, sb.height);
          gh = document.createElement('div');
          gh.className = 'd-ghost u-ghost';
          gh.style.width = gw + 'px';
          gh.style.height = ghH + 'px';
          gh.innerHTML = slotEl.innerHTML;
          gh.querySelector('.sp-ov')?.remove();
          document.body.appendChild(gh);
          slotEl.classList.add('dragging-src');
          validDrops.forEach(k => {
            const target = k === 'p-hand' ? $('hand-dock') : this.slotEl(k);
            if (target) { target.classList.add('drop-ok'); target.dataset.ok = '1'; }
          });
        }
        const vx = Math.max(-20, Math.min(20, (pt.x - lx) * 1.3));
        const vy = Math.max(-18, Math.min(18, (ly - pt.y) * 1.1));
        lx = pt.x; ly = pt.y;
        gh.style.transform = `translate(${pt.x - gw / 2}px,${pt.y - ghH / 2}px) perspective(500px) rotateY(${vx}deg) rotateX(${vy}deg) scale(1.05)`;
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
        const okHit = hit && hit.dataset.ok === '1' ? hit : null;
        if (hv && hv !== okHit) hv.classList.remove('drop-hv');
        if (okHit && okHit !== hv) window.__A3D__?.sfx?.('hoverSlot');
        if (okHit) okHit.classList.add('drop-hv');
        hv = okHit;
      };

      const up = e => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if (!drag) return;
        const pt = toRotPt(e.clientX, e.clientY);
        const tk = (hv && e.type !== 'pointercancel') ? hv.dataset.drop : null;
        if (!tk) {
          const sb = FX.localBox(slotEl.getBoundingClientRect());
          this.cleanDrag({ keepGhost: true });
          if (gh && sb.width) {
            if (this._dragSnapAnim) { try { this._dragSnapAnim.onfinish = null; this._dragSnapAnim.cancel(); } catch (_) {} }
            const _an = gh.animate([
              { transform: `translate(${pt.x - gw / 2}px,${pt.y - ghH / 2}px) scale(1.04)` },
              { transform: `translate(${sb.left}px,${sb.top}px) scale(1)` }
            ], { duration: 165, easing: 'cubic-bezier(.22,1,.36,1)' });
            this._dragSnapAnim = _an;
            _an.onfinish = () => { if (this._dragSnapAnim === _an) { this._dragSnapAnim = null; this.cleanDrag(); this.render(); } };
          } else { this.cleanDrag(); this.render(); }
          return;
        }
        const dropRect = gh ? gh.getBoundingClientRect() : null;
        this.cleanDrag();
        if (inSetupEdit) {
          if (tk === 'p-hand') E.returnSetupToHand(fromKey);
          else E.moveSetupSlot(fromKey, tk, dropRect);
        } else if (isBench && tk === 'p-act') {
          E.swapBenchToActive(+fromKey.split('-')[2], dropRect);
        }
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    };
    $('r-pben').addEventListener('pointerdown', startFieldDrag);
    $('s-pact').addEventListener('pointerdown', startFieldDrag);
  },

  /* Unified Solid-Slate Draggable Sheet & Exclusive-Call 3D Coin System */
  sheet(title, badge, body, foot = '', tag = 'pick') {
    const isPeek = $('modal')?.classList.contains('peek');
    this.modal(`<div class="btw m-drag"><strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(title)}</strong><div class="row">${badge ? `<span class="badge mono">${badge}</span>` : ''}<button type="button" class="btn btn-peek" id="btn-peek" data-a="peekM">${isPeek ? '展開選牌' : '收起看全場'}</button></div></div><div class="m-body-hide col" style="gap:7px">${body}${foot ? `<div class="row m-foot" style="justify-content:flex-end">${foot}</div>` : ''}</div>`, 1, { midSheet: true, keepPeek: true, tag });
  },
  deckPick({ title, deck, filterFn, maxPick = 1, minPick = 1, cancel = 0, tag = 'sta' }) {
    return new Promise(res => {
      const map = new Map(), picked = new Map();
      deck.forEach(o => {
        const g = map.get(o.id) || { id: o.id, ok: Boolean(filterFn(o)), uids: [] };
        g.uids.push(o.u); map.set(o.id, g);
      });
      const groups = [...map.values()].sort((a, b) => b.ok - a.ok);
      const tot = () => [...picked.values()].reduce((s, a) => s + a.length, 0);
      const done = out => { this._abortModal = null; this.closeM(); res(out); };
      this._abortModal = () => done(cancel ? null : (minPick === 0 ? [] : null));
      const cards = groups.map(g => {
        const n = g.uids.length, gh = Math.min(n - 1, 3);
        const ghosts = Array.from({ length: gh }, (_, k) => `<div class="dk-ghost" style="left:${(k + 1) * 8}px;z-index:${5 - k}"></div>`).join('');
        return `<div class="dk-grp ${g.ok ? '' : 'dk-dis'}" style="--st:${gh}"><div class="dk-stk" data-zcard="${esc(g.id)}">${ghosts}<button type="button" class="m-card-btn dk-top" ${g.ok ? `data-dpid="${esc(g.id)}"` : 'disabled'}>${this.card(DB[g.id])}<span class="dk-qty mono">×${n}</span><span class="dk-sel-tag mono" hidden></span></button>${this._enZhBadge(g.id)}<button type="button" class="dk-zoom-btn" data-zoom="${esc(g.id)}" title="查看繁中大圖詳情" aria-label="查看詳情">🔍</button></div></div>`;
      }).join('');
      const foot = `${cancel ? '<button class="btn" id="dp-can">取消</button>' : ''}${minPick === 0 ? '<button class="btn" id="dp-skip">不選擇</button>' : ''}<button class="btn btn-p" id="dp-ok" ${minPick === 0 ? '' : 'disabled'}>確認 0/${maxPick}</button>`;
      this.sheet(title, `0/${maxPick}`, `<div class="dk-row-grid">${cards}</div>`, foot, tag);
      const box = $('mbox'); this._bindScrollGuard(box.querySelector('.dk-row-grid')); const btns = [...box.querySelectorAll('[data-dpid]')], bg = box.querySelector('.m-drag .badge'), ok = $('dp-ok');
      const sync = () => {
        const cnt = tot();
        btns.forEach(b => {
          const c = (picked.get(b.dataset.dpid) || []).length, tg = b.querySelector('.dk-sel-tag');
          b.classList.toggle('sel', c > 0);
          if (tg) { tg.hidden = !c; if (c) tg.textContent = '已選 ' + c; }
        });
        if (bg) bg.textContent = `${cnt}/${maxPick}`;
        if (ok) { ok.disabled = !(cnt >= minPick && cnt <= maxPick); ok.textContent = `確認 ${cnt}/${maxPick}`; }
      };
      box.querySelector('.dk-row-grid').onclick = e => {
        const b = e.target.closest('[data-dpid]'); if (!b) return;
        const grp = map.get(b.dataset.dpid); if (!grp?.ok) return;
        if (maxPick === 1 && minPick === 1) return done([grp.uids[0]]);
        const cur = picked.get(grp.id) || [];
        if (maxPick === 1) { picked.clear(); if (!cur.length) picked.set(grp.id, [grp.uids[0]]); }
        else if (cur.length < grp.uids.length && tot() < maxPick) picked.set(grp.id, [...cur, grp.uids[cur.length]]);
        else picked.delete(grp.id);
        sync();
      };
      if ($('dp-can')) $('dp-can').onclick = () => done(null);
      if ($('dp-skip')) $('dp-skip').onclick = () => done([]);
      if (ok) ok.onclick = () => done([...picked.values()].flat());
    });
  },
  pick({ title, items, need = 1, cancel = 0, sec = 0, tag = 'pick' }) {
    return new Promise(res => {
      const sel = new Set(); let left = sec;
      const done = out => { this._abortModal = null; clearInterval(Clock.a); Clock.a = null; this.closeM(); res(out); };
      this._abortModal = () => done(cancel ? null : items.slice(0, need).map(x => x.val));
      const cards = items.map((it, i) => `<div class="pk-wrap" data-zcard="${esc(it.o.id)}"><button type="button" class="m-card-btn" data-pi="${i}">${this.card(DB[it.o.id], it.sub || '', true)}</button>${this._enZhBadge(it.o.id)}<button type="button" class="dk-zoom-btn" data-zoom="${esc(it.o.id)}" title="查看繁中大圖詳情" aria-label="查看詳情">🔍</button></div>`).join('');
      const foot = `${cancel ? '<button class="btn" id="pk-can">取消</button>' : ''}${need > 1 ? `<button class="btn btn-p" id="pk-ok" disabled>確認 0/${need}</button>` : ''}`;
      this.sheet(title, left ? `${left}秒` : `0/${need}`, `<div class="m-cards">${cards}</div>`, foot, tag);
      const box = $('mbox'), bg = box.querySelector('.m-drag .badge'), ok = $('pk-ok');
      /* v127-mcards-wheel-x */ const _mc = box.querySelector('.m-cards'); if (_mc) this._bindScrollGuard(_mc);
      box.querySelector('.m-cards').onclick = e => {
        const b = e.target.closest('[data-pi]'); if (!b) return;
        const i = +b.dataset.pi;
        if (need === 1) return done([items[i].val]);
        if (sel.has(i)) sel.delete(i); else if (sel.size < need) sel.add(i); else return;
        b.classList.toggle('sel', sel.has(i));
        if (bg && !sec) bg.textContent = `${sel.size}/${need}`;
        if (ok) { ok.disabled = sel.size !== need; ok.textContent = `確認 ${sel.size}/${need}`; }
      };
      if ($('pk-can')) $('pk-can').onclick = () => done(null);
      if (ok) ok.onclick = () => done([...sel].map(i => items[i].val));
      if (sec > 0) Clock.aux(() => { left--; if (bg) bg.textContent = left + '秒'; if (left <= 0) done(items.slice(0, need).map(x => x.val)); });
    });
  },
  ePick(mon, need, title) {
    return new Promise(res => {
      const sel = new Set(), types = new Set(mon.en.map(e => DB[e.id]?.type || 'colorless'));
      if (types.size <= 1 || mon.en.length === need) for (let i = 0; i < Math.min(need, mon.en.length); i++) sel.add(i);
      const done = out => { this._abortModal = null; this.closeM(); res(out); };
      this._abortModal = () => done(null);
      const btns = mon.en.map((e, i) => `<button type="button" class="btn ep-btn ${sel.has(i) ? 'sel' : ''}" data-ei="${i}">${orb(DB[e.id].type, 20)}<span>${esc(DB[e.id].n)}</span></button>`).join('');
      this.sheet(title, `${sel.size}/${need}`, `<div class="row" id="ep-g" style="flex-wrap:wrap;justify-content:center;gap:8px;padding:6px 0">${btns}</div><div class="g2"><button class="btn" id="ep-c">取消</button><button class="btn btn-p" id="ep-ok" ${sel.size === need ? '' : 'disabled'}>確認棄置</button></div>`, '', 'ep');
      const box = $('mbox'), bg = box.querySelector('.m-drag .badge'), ok = $('ep-ok');
      $('ep-g').onclick = e => {
        const b = e.target.closest('[data-ei]'); if (!b) return;
        const i = +b.dataset.ei;
        if (sel.has(i)) sel.delete(i); else if (sel.size < need) sel.add(i); else return;
        b.classList.toggle('sel', sel.has(i));
        if (bg) bg.textContent = `${sel.size}/${need}`;
        if (ok) ok.disabled = sel.size !== need;
      };
      $('ep-c').onclick = () => done(null);
      ok.onclick = () => done([...sel]);
    });
  },
  boardPick({ title, keys = [], cancel = 1 }) {
    return new Promise(res => {
      this.closeM(); this.closePop();
      this.boardSel = { kind: 'pick', title, keys: new Set(keys), cancel, res };
      this.render();
    });
  },
  spreadPick(total, cancel = 0) {
    return new Promise(res => {
      const al = [0, 0, 0, 0, 0], caps = [0, 0, 0, 0, 0], occ = E.benOcc('a');
      occ.forEach(({ m, i }) => { caps[i] = Math.ceil(Math.max(0, E.mHp(m) - m.dmg) / 10) * 10; });
      const needTot = Math.min(total, occ.reduce((s, { i }) => s + caps[i], 0));
      if (needTot <= 0) return res(al);
      Arena3D.setCam('overview');
      this.closeM(); this.closePop();
      this.boardSel = {
        kind: 'spread', al, caps, needTot, cancel, res,
        rem: () => needTot - al.reduce((a, b) => a + b, 0)
      };
      this.render();
    });
  },
  _use3dCoin() {
    return Boolean(document.body?.classList?.contains('ar3d-on') && Arena3D?.active && Arena3D?.ready && typeof Arena3D.fxCoinToss === 'function');
  },
  _coinHud(title, resHtml) {
    let el = document.getElementById('a3d-coin-hud');
    if (!el) {
      el = document.createElement('div');
      el.id = 'a3d-coin-hud';
      document.body.appendChild(el);
    }
    el.innerHTML = `<div class="a3d-coin-title">${esc(title)}</div><div class="a3d-coin-res" id="c-res">${resHtml}</div>`;
    el.classList.add('open');
    return el;
  },
  closeCoinHud(fadeMs = 180) {
    this._coinSeq = (this._coinSeq || 0) + 1;
    const el = document.getElementById('a3d-coin-hud');
    if (el) { el.classList.remove('open'); el.innerHTML = ''; }
    Arena3D?.clearCoin?.(fadeMs);
  },
  coinBox(title, resHtml, lk = 1) {
    this._coinSeq = (this._coinSeq || 0) + 1;
    if (this._use3dCoin()) {
      if ($('modal')?.dataset?.tag === 'pvp-coin') this.closeM();
      this._coinHud(title, resHtml);
      return;
    }
    this.modal(`<div style="text-align:center"><strong>${esc(title)}</strong><div class="coin-st"><div class="coin-3d" id="c3d"><div class="cface">${I.cF()}</div><div class="cface cback-coin">${I.cB()}</div></div></div><div id="c-res" style="min-height:38px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;font-weight:800;color:var(--gold)">${resHtml}</div></div>`, lk, { tag: 'pvp-coin' });
  },
  spinCoin(title, heads, onLand, lk = 1, side = 'p') {
    const seq = (this._coinSeq = (this._coinSeq || 0) + 1);
    let landed = false;
    const finish = use3d => {
      if (landed || this._coinSeq !== seq) return;
      landed = true;
      const r = use3d ? document.querySelector('#a3d-coin-hud #c-res') : $('c-res');
      if (r && typeof onLand === 'function') onLand(r);
    };
    if (this._use3dCoin()) {
      if ($('modal')?.dataset?.tag === 'pvp-coin') this.closeM();
      this._coinHud(title, '<span class="a3d-coin-spin">擲幣中...</span>');
      const timer = setTimeout(() => finish(true), 2400);
      Promise.resolve()
        .then(() => Arena3D.fxCoinToss(Boolean(heads), { side }))
        .then(() => { clearTimeout(timer); finish(true); }, () => { clearTimeout(timer); finish(true); });
      return;
    }
    Bus.emit('fx:coin', { heads });
    this.modal(`<div style="text-align:center"><strong>${esc(title)}</strong><div class="coin-st"><div class="coin-3d" id="c3d"><div class="cface">${I.cF()}</div><div class="cface cback-coin">${I.cB()}</div></div></div><div id="c-res" style="min-height:38px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;font-weight:800;color:var(--gold)">擲幣中...</div></div>`, lk, { tag: 'pvp-coin' });
    const c = $('c3d');
    if (!c) { finish(false); return; }
    const timer = setTimeout(() => finish(false), 1200);
    const anim = c.animate([
      { transform: 'rotateX(0) scale(1)' },
      { transform: 'rotateX(900deg) scale(1.24)', offset: 0.5 },
      { transform: `rotateX(${heads ? 1800 : 1980}deg) scale(1)` }
    ], { duration: 740, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    anim.onfinish = () => { clearTimeout(timer); finish(false); };
    anim.oncancel = () => { clearTimeout(timer); finish(false); };
  },
  pveCoin() {
    return new Promise(res => {
      const pickSide = pickHeads => {
        const heads = fairCoin(), face = heads ? '正面' : '反面';
        this.spinCoin('開局擲幣決定先後攻', heads, r => {
          if (pickHeads === heads) {
            r.innerHTML = `<span style="width:100%;font-size:12px">擲出${face}（你猜中）· 請選先後攻</span><button class="btn btn-p" id="cf-1">我方先攻</button><button class="btn" id="cf-2">我方後攻</button>`;
            $('cf-1').onclick = () => { this.closeCoinHud(); this.closeM(); res('p'); };
            $('cf-2').onclick = () => { this.closeCoinHud(); this.closeM(); res('a'); };
          } else {
            r.innerHTML = `<span style="color:var(--tx2)">擲出${face} · 電腦獲得先攻</span><button class="btn btn-p" id="cf-go">開始擺陣</button>`;
            $('cf-go').onclick = () => { this.closeCoinHud(); this.closeM(); res('a'); };
          }
        });
      };
      this.coinBox('開局擲幣：請猜正面或反面', `<button class="btn btn-p" id="cc-h">猜正面</button><button class="btn" id="cc-t">猜反面</button>`);
      $('cc-h').onclick = () => pickSide(true);
      $('cc-t').onclick = () => pickSide(false);
    });
  },
  coin(title, forcedHeads = null, side = 'p') {
    return new Promise(res => {
      const heads = typeof forcedHeads === 'boolean' ? forcedHeads : fairCoin();
      this.spinCoin(title, heads, r => {
        r.textContent = heads ? '正面 · 成功' : '反面 · 未命中';
        setTimeout(() => { this.closeCoinHud(160); this.closeM(); res(heads); }, 380);
      }, 1, side);
    });
  },
  watchCoin(title, heads, side = 'a') {
    const m = $('modal');
    if (m?.classList.contains('open') && m.dataset.lk === '1' && m.dataset.tag !== 'pvp-coin') {
      Arena3D?.fxCoinToss?.(Boolean(heads), { side });
      this.toast(`${title}：${heads ? '正面' : '反面'}`);
      return;
    }
    this.spinCoin(title, heads, r => {
      r.textContent = heads ? '正面 · 成功' : '反面 · 未命中';
      setTimeout(() => {
        this.closeCoinHud(160);
        if ($('modal')?.dataset.tag === 'pvp-coin') this.closeM();
      }, 460);
    }, 0, side);
  }
};

bindArtRenderer((c, foil = 0, mode = 'slot') => mode === 'card' ? V.card(c) : V.art(c, foil, mode));
bindView(V);
initMobileShell({ V, E });
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => V.init());
else V.init();
