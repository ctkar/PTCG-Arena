/* ================= MOBILE SHELL (IDB Cache + Dynamic DPR + Champions Team HUD + Gestures) ================= */
import { $, esc, orb, S } from './data.js?v=141';
import { isRot as isViewportRot } from './fx.js?v=141';

export function initMobileShell({ V, E }) {
/* ptcg-mobile-runtime-v5 (IDB 250 LRU + RAM blob + Champions side team HUD + Dynamic DPR + auto-landscape + hand peek) */
(() => {
  if (window.__ptcgMobRT5) return;
  window.__ptcgMobRT5 = 1;
  const blobMap = (window.__ptcgBlobMap = window.__ptcgBlobMap || new Map());
  const inFlight = new Map(), queued = new Set();
  const HOSTS = ['https://assets.tcgdex.net/', 'https://raw.githubusercontent.com/', 'https://images.pokemontcg.io/'];
  const isRem = u => { const s = String(u || ''); return HOSTS.some(h => s.startsWith(h)) && !s.startsWith('blob:') && !s.startsWith('data:'); };
  const toLow = u => { const s = String(u || ''); return s.startsWith(HOSTS[0]) && s.includes('/high.') ? s.replace('/high.', '/low.') : s; };
  const toHi = u => { const s = String(u || ''); return s.startsWith(HOSTS[0]) && s.includes('/low.') ? s.replace('/low.', '/high.') : s; };
  let dbRef = null;

  const idbReady = new Promise(res => {
    try {
      if (!window.indexedDB) return res(null);
      const req = indexedDB.open('ptcg-art-idb', 1);
      req.onupgradeneeded = () => { const d = req.result; if (!d.objectStoreNames.contains('arts')) d.createObjectStore('arts', { keyPath: 'u' }).createIndex('ts', 'ts'); };
      req.onsuccess = () => {
        dbRef = req.result;
        const all = dbRef.transaction('arts', 'readonly').objectStore('arts').getAll();
        all.onsuccess = () => { (all.result || []).forEach(r => { if (r?.u && r?.b?.size > 200 && !blobMap.has(r.u)) try { blobMap.set(r.u, URL.createObjectURL(r.b)); } catch (_) {} }); res(dbRef); };
        all.onerror = () => res(dbRef);
      };
      req.onerror = () => res(null);
    } catch (_) { res(null); }
  });

  const saveIdb = (u, b) => {
    if (!dbRef || !b || b.size <= 200) return;
    try {
      const st = dbRef.transaction('arts', 'readwrite').objectStore('arts');
      st.put({ u, b, ts: Date.now() });
      st.count().onsuccess = e => {
        let over = (e.target.result || 0) - 250; if (over <= 0) return;
        st.index('ts').openCursor().onsuccess = ev => { const c = ev.target.result; if (!c || over-- <= 0) return; st.delete(c.primaryKey); c.continue(); };
      };
    } catch (_) {}
  };

  const applyBlob = (im, bl) => { im.removeAttribute('crossorigin'); im.style.display = ''; im.style.opacity = '1'; im.src = bl; };
  window.__ptcgGetArtBlob = (u, tries = 2) => {
    if (!isRem(u)) return Promise.resolve(null);
    if (blobMap.has(u)) return Promise.resolve(blobMap.get(u));
    if (inFlight.has(u)) return inFlight.get(u);
    const p = (async () => {
      await idbReady;
      if (blobMap.has(u)) return blobMap.get(u);
      for (let i = 0; i < tries; i++) {
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000);
        try {
          const r = await fetch(u, { mode: 'cors', credentials: 'omit', signal: ac.signal });
          clearTimeout(tm);
          if (r.ok && r.type !== 'opaque' && (r.headers.get('content-type') || '').startsWith('image/')) {
            const b = await r.blob();
            if (b.size > 200) {
              const obj = URL.createObjectURL(b);
              blobMap.set(u, obj); saveIdb(u, b);
              document.querySelectorAll('img').forEach(im => { if ((im.dataset?.orig === u || im.getAttribute('src') === u) && im.getAttribute('src') !== obj) applyBlob(im, obj); });
              return obj;
            }
          }
        } catch (_) { clearTimeout(tm); }
        if (i + 1 < tries) await new Promise(r => setTimeout(r, 550));
      }
      return null;
    })().finally(() => inFlight.delete(u));
    inFlight.set(u, p); return p;
  };

  window.__ptcgImgErr = im => {
    if (!im) return;
    const step = Number(im.dataset.rstep || 0), orig = im.dataset.orig || im.getAttribute('src') || '', hi = im.dataset.hi || toHi(orig);
    im.style.opacity = '0';
    if (step < 2) {
      im.dataset.rstep = String(step + 1);
      const nxt = step === 0 ? orig : (hi !== orig ? hi : '');
      if (isRem(nxt)) return window.__ptcgGetArtBlob(nxt, step === 0 ? 2 : 1).then(bl => bl ? applyBlob(im, bl) : window.__ptcgImgErr(im));
    }
    im.style.display = 'none';
  };

  // Top-bar counts + Pokemon Champions Left (Player) & Right (Opponent) Team HP HUD
  const ECOL = { fire: '#ef4444', psychic: '#a855f7', lightning: '#facc15', grass: '#22c55e', water: '#38bdf8', fighting: '#ea580c', dark: '#64748b', metal: '#cbd5e1', dragon: '#d97706', colorless: '#e2e8f0' };
  const CLBL = { paralyzed: '麻痺', poisoned: '中毒', burned: '灼傷', asleep: '睡眠' };
  let cntBar = null, teamP = null, teamA = null, lastSigP = '', lastSigA = '';

  const ensureTeamRail = (id, side) => {
    let el = document.getElementById(id);
    if (el) return el;
    el = document.createElement('div');
    el.id = id;
    el.className = 'ptcg-team-rail';
    el.innerHTML = '<div class="ptcg-thdr is-' + side + '"><strong>' + (side === 'p' ? '我方隊伍' : '敵方隊伍') + '</strong><span id="' + id + '-pz">獎賞 6</span></div><div class="ptcg-team-list" id="' + id + '-ls"></div>';
    el.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-tk]');
      if (!btn || V?.boardSel) return;
      const k = btn.dataset.tk, cid = btn.dataset.cid;
      /* v141-rail-unified-tap */
      if (k && typeof V?.handleMonSlotTap === 'function') V.handleMonSlotTap(k, { onAbility: () => window.__A3D__?.sfx?.('en') });
      else if (cid && typeof V?.openPop === 'function') V.openPop(cid, k);
    });
    (document.getElementById('v-battle') || document.body).appendChild(el);
    return el;
  };

  const renderTeamSide = (g, db, side, el, prevSig) => {
    const sd = g[side]; if (!sd) return prevSig;
    const przN = (sd.prz || sd.pz || []).length;
    const units = [];
    if (sd.act) units.push({ k: side + '-act', m: sd.act, isAct: true });
    (sd.ben || []).forEach((m, i) => { if (m) units.push({ k: side + '-ben-' + i, m, isAct: false }); });

    if (side === 'a' && g.ph === 'setup') {
      const sig = 'setup:' + units.length + ':' + przN;
      if (sig === prevSig) return prevSig;
      const pzEl = document.getElementById(el.id + '-pz');
      if (pzEl) pzEl.textContent = '獎賞 ' + przN;
      const lsEl = document.getElementById(el.id + '-ls');
      if (lsEl) lsEl.innerHTML = '<div class="ptcg-tempty">' + (units.length ? '已覆蓋 ' + units.length + ' 隻' : '擺陣中') + '</div>';
      return sig;
    }
    const rows = units.map(({ k, m, isAct }) => {
      const c = db[m.id] || {};
      const mx = (typeof E?.mHp === 'function' ? E.mHp(m) : (c.hp || 100)) || 100;
      const rem = Math.max(0, mx - (m.dmg || 0));
      const enT = typeof E?.enTypes === 'function' ? E.enTypes(m) : (m.en || []).map(e => db[e.id]?.type || 'colorless');
      const canAb = side === 'p' && typeof E?.canUseAbility === 'function' && E.canUseAbility(k);
      const tlObj = m.tool || (Array.isArray(m.tools) ? m.tools[0] : null);
      const tlC = tlObj ? (db[tlObj.id] || tlObj) : null;
      const tlHp = tlC?.tags?.find?.(t => /^hp_bonus:/.test(t));
      const tlDmg = tlC?.tags?.find?.(t => /^dmg_bonus:/.test(t));
      const tlExt = tlHp ? (' +' + tlHp.split(':')[1] + 'HP') : tlDmg ? (' +' + tlDmg.split(':')[1] + '傷') : '';
      const tl = tlC ? ((tlC.n || tlObj.id) + tlExt) : '';
      return { k, m, c, isAct, mx, rem, enT, canAb, cond: m.cond || '', tl };
    });

    const sig = przN + '|' + rows.map(r => [r.k, r.m.u, r.m.id, r.rem, r.mx, r.enT.join('.'), r.cond, r.tl, r.canAb ? 1 : 0].join(':')).join(';');
    if (sig === prevSig) return prevSig;

    const pzEl = document.getElementById(el.id + '-pz');
    if (pzEl) pzEl.textContent = '獎賞 ' + przN;
    const lsEl = document.getElementById(el.id + '-ls');
    if (!lsEl) return sig;

    if (!rows.length) {
      lsEl.innerHTML = side === 'p' ? '' : '<div class="ptcg-tempty">擺陣中</div>';
      return sig;
    }

    lsEl.innerHTML = rows.map(r => {
      const pct = Math.max(0, Math.min(1, r.rem / r.mx));
      const lv = pct <= 0.25 ? 'lo' : pct <= 0.55 ? 'mid' : 'hi';
      const rawUrl = toLow((S?.d?.art?.[r.c.id]?.url) || r.c.artUrl || '');
      const src = blobMap.get(rawUrl) || rawUrl;
      const imgHtml = src
        ? '<img src="' + esc(src) + '" data-orig="' + esc(rawUrl) + '" referrerpolicy="no-referrer" alt=""/>'
        : '';
      const orbs = r.enT.length
        ? '<span class="ptcg-en-wrap">' + r.enT.slice(0, 6).map(t => orb(t, 14)).join('') +
          (r.enT.length > 6 ? '<span class="ptcg-emini">+' + (r.enT.length - 6) + '</span>' : '') + '</span>'
        : '';
      const badges =
        (r.cond && CLBL[r.cond] ? '<span class="ptcg-tbadge cond">' + CLBL[r.cond] + '</span>' : '') +
        (r.canAb ? '<span class="ptcg-tbadge ab">特性</span>' : '');
      const toolHtml = r.tl ? '<div class="ptcg-ttool"><span>🛡</span><b>' + esc(r.tl) + '</b></div>' : '';
      const metaHtml = (orbs || badges ? '<div class="ptcg-tmeta">' + orbs + badges + '</div>' : '') + toolHtml;
      return '<button type="button" class="ptcg-trow is-' + side + (r.isAct ? ' is-act' : '') + '" data-tk="' + esc(r.k) + '" data-cid="' + esc(r.m.id) + '">' +
        '<div class="ptcg-tav" style="border-color:' + (ECOL[r.c.type] || '#64748b') + '">' + imgHtml + '</div>' +
        '<div class="ptcg-tinfo">' +
          '<div class="ptcg-ttop"><span class="ptcg-tname"><span class="ptcg-trole ' + (r.isAct ? 'act' : 'ben') + '">' + (r.isAct ? '出戰' : '備') + '</span>' + esc(r.c.n || r.m.id) + '</span><span class="ptcg-thp ' + lv + '">' + r.rem + '/' + r.mx + '</span></div>' +
          '<div class="ptcg-hbar"><div class="ptcg-hfill ' + lv + '" style="transform:scaleX(' + pct.toFixed(3) + ')"></div></div>' +
          metaHtml +
        '</div></button>';
    }).join('');
    return sig;
  };

  const syncHud = (g, db) => {
    if (!g?.p || !g?.a) return;
    if (!cntBar) {
      cntBar = document.createElement('div');
      cntBar.id = 'ptcg-counts-hud';
      cntBar.innerHTML = '<span class="ptcg-cnt">敵手<b id="pc-ah">0</b></span><span class="ptcg-cnt">敵庫<b id="pc-adk">0</b></span><button type="button" class="ptcg-cnt is-btn" id="pc-adis-b">敵棄<b id="pc-adis">0</b></button><span class="ptcg-cnt" id="pc-pdk-pill">我庫<b id="pc-pdk">0</b></span><button type="button" class="ptcg-cnt is-btn" id="pc-pdis-b">我棄<b id="pc-pdis">0</b></button>';
      (document.getElementById('v-battle') || document.body).appendChild(cntBar);
      document.getElementById('pc-pdis-b').onclick = () => document.querySelector('[data-a="disView"][data-v="p"]')?.click();
      document.getElementById('pc-adis-b').onclick = () => document.querySelector('[data-a="disView"][data-v="a"]')?.click();
    }
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    set('pc-ah', g.a.hand?.length || 0);
    set('pc-adk', g.a.dk?.length || 0);
    set('pc-adis', g.a.dis?.length || 0);
    const _pdkN = g.p.dk?.length || 0;
    set('pc-pdk', _pdkN);
    const _pdkPill = document.getElementById('pc-pdk-pill') || document.getElementById('pc-pdk')?.closest('.ptcg-cnt');
    if (_pdkPill) _pdkPill.classList.toggle('is-low-deck', _pdkN <= 5);
    set('pc-pdis', g.p.dis?.length || 0);

    if (db) {
      teamP = ensureTeamRail('ptcg-team-p', 'p');
      teamA = ensureTeamRail('ptcg-team-a', 'a');
      lastSigP = renderTeamSide(g, db, 'p', teamP, lastSigP);
      lastSigA = renderTeamSide(g, db, 'a', teamA, lastSigA);
      requestAnimationFrame(fitRails);
    }
  };

  // Zero-overlap dynamic clamp between #ptcg-team-a and #act-dock / .a3d-primary-wrap
  let _roBound = 0;
  const fitRails = () => {
    const ta = document.getElementById('ptcg-team-a');
    if (!ta) return;
    const ad = document.getElementById('act-dock');
    if (!_roBound && ad && typeof ResizeObserver === 'function') {
      _roBound = 1;
      new ResizeObserver(() => requestAnimationFrame(fitRails)).observe(ad);
    }
    const rot = isViewportRot();
    const topPos = r => rot ? (innerWidth - r.right) : r.top;
    const rA = ta.getBoundingClientRect();
    if (rA.width <= 0 || rA.height <= 0) return;
    const tA = topPos(rA);
    let lim = (rot ? innerWidth : innerHeight) - 12;
    for (const el of [ad, document.querySelector('.a3d-primary-wrap')]) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 2 && r.height > 2) {
        const t = topPos(r);
        if (t > tA + 20) lim = Math.min(lim, t);
      }
    }
    const mh = Math.max(58, Math.floor(lim - tA - 8));
    ta.style.maxHeight = mh + 'px';
    ta.classList.toggle('is-tight', mh < 176);
  };
  addEventListener('resize', () => requestAnimationFrame(fitRails), { passive: true });
  addEventListener('orientationchange', () => setTimeout(fitRails, 120), { passive: true });

  // Deduplicate rapid repeated toast spam
  if (!V.__toastDedup && typeof V.toast === 'function') {
    const _rawToast = V.toast.bind(V);
    let _lt = '', _lts = 0;
    V.toast = (msg, ...rest) => {
      const s = String(msg ?? ''), now = Date.now();
      if (s && s === _lt && now - _lts < 1400) return;
      _lt = s; _lts = now;
      document.querySelectorAll('#toasts .toast, .toast').forEach(el => { if (el.textContent?.trim() === s) el.remove(); });
      return _rawToast(msg, ...rest);
    };
    V.__toastDedup = 1;
  }

  let pill = null, pTm = null, pCap = null, runId = 0, closed = false;
  const hidePill = (ms = 0) => { clearTimeout(pTm); const fn = () => { clearTimeout(pCap); closed = true; if (pill) { pill.classList.add('is-done'); pill.style.opacity = '0'; } }; ms ? (pTm = setTimeout(fn, ms)) : fn(); };
  const showPill = txt => { if (!pill) { pill = document.createElement('div'); pill.className = 'ptcg-preload-pill'; document.body.appendChild(pill); } pill.classList.remove('is-done'); pill.textContent = txt; pill.style.opacity = '1'; };
  window.__ptcgPreloadReset = () => { runId++; hidePill(0); lastSigP = ''; lastSigA = ''; };
  window.__ptcgPreloadMatch = async (g, db) => {
    syncHud(g, db);
    if (!g || !db) return;
    await idbReady;
    const miss = [], loc = new Set();
    for (const s of ['p', 'a']) {
      const sd = g[s]; if (!sd) continue;
      for (const o of [...(sd.dk || []), ...(sd.hand || []), ...(sd.prz || sd.pz || []), ...(sd.ben || []), ...(sd.dis || []), sd.act]) {
        const c = db[o?.id]; if (!c) continue;
        const lo = toLow((S?.d?.art?.[c.id]?.url) || c.artUrl || '');
        if (!isRem(lo) || loc.has(lo) || blobMap.has(lo) || queued.has(lo)) continue;
        loc.add(lo); queued.add(lo); miss.push(lo);
      }
    }
    if (!miss.length) return;
    const run = ++runId, loud = miss.length >= 4;
    closed = false; clearTimeout(pTm); clearTimeout(pCap);
    if (loud) { showPill('載入卡圖 0/' + miss.length); pCap = setTimeout(() => { if (run === runId) hidePill(0); }, 8000); }
    let idx = 0, done = 0, ok = 0;
    const wk = async () => { while (idx < miss.length) { const u = miss[idx++], bl = await window.__ptcgGetArtBlob(u, 2); bl ? ok++ : queued.delete(u); done++; if (loud && run === runId && !closed) showPill('載入卡圖 ' + done + '/' + miss.length); } };
    Promise.all(Array.from({ length: Math.min(6, miss.length) }, wk)).then(() => { if (loud && run === runId && !closed) { showPill('卡圖就緒 ' + ok + '/' + miss.length); hidePill(900); } });
  };

  const swap = r => {
    if (!r || r.nodeType !== 1) return;
    (r.tagName === 'IMG' ? [r] : r.querySelectorAll('img')).forEach(im => {
      const raw = im.dataset?.orig || im.getAttribute('src') || '';
      if (!isRem(raw)) return;
      const t = im.classList.contains('det-scan') ? raw : toLow(raw);
      if (!im.dataset.orig) im.dataset.orig = t;
      const hit = blobMap.get(t);
      hit ? (im.getAttribute('src') !== hit && applyBlob(im, hit)) : window.__ptcgGetArtBlob(t, 2);
    });
  };
  idbReady.then(() => { swap(document.body); try { new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(swap))).observe(document.body, { childList: true, subtree: true }); } catch (_) {} });

  // Dynamic DPR (2x idle <-> 1.25x drag/touchmove) + visibilitychange hard sleep + WebGL restore
  const dIdle = Math.min(devicePixelRatio || 1, 2), dMove = Math.min(devicePixelRatio || 1, 1.25);
  let curD = dIdle, sTm = null, cvBound = 0;
  const setD = d => { const ren = window.__A3D__?.renderer; if (!ren || Math.abs(curD - d) < 0.01) return; curD = d; try { ren.setPixelRatio(d); window.__A3D__?.wake?.(160); } catch (_) {} };
  const onMove = e => {
    if (document.hidden || !window.__A3D__?.active) return;
    if (!cvBound) { const cv = document.querySelector('#ar-3d-host canvas'); if (cv) { cvBound = 1; cv.addEventListener('webglcontextlost', ev => ev.preventDefault(), { passive: false }); cv.addEventListener('webglcontextrestored', () => window.__A3D__?.wake?.(600)); } }
    const heavy = e.type === 'touchmove' || e.type === 'wheel' || (e.type === 'pointermove' && (e.buttons > 0 || document.body.classList.contains('ptcg-dragging')));
    if (!heavy) return window.__A3D__?.wake?.(260);
    setD(dMove); clearTimeout(sTm); sTm = setTimeout(() => { setD(dIdle); window.__A3D__?.wake?.(80); }, 260);
  };
  ['pointerdown', 'pointermove', 'touchmove', 'wheel'].forEach(ev => document.addEventListener(ev, onMove, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    clearTimeout(sTm);
    if (document.hidden) { if (window.__A3D__?._idleTm) { clearTimeout(window.__A3D__._idleTm); window.__A3D__._idleTm = 0; } if (window.__A3D__?._raf) { cancelAnimationFrame(window.__A3D__._raf); window.__A3D__._raf = null; } }
    else if (window.__A3D__?.active) { setD(dIdle); window.__A3D__?.wake?.(500); }
  });

  // Auto-request landscape lock on first tap + native lock + hand peek + portrait <select>
  document.addEventListener('pointerdown', () => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch (_) {} }, { once: true, passive: true });
  const isForm = t => Boolean(t?.closest?.('input,textarea,select'));
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
  document.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
  ['contextmenu', 'selectstart', 'dragstart'].forEach(ev => document.addEventListener(ev, e => { if (!isForm(e.target)) e.preventDefault(); }));

  let hSy = 0;
  document.addEventListener('pointerdown', e => {
    const hd = document.getElementById('hand-dock'); if (!hd || !document.body.classList.contains('ar3d-on')) return;
    if (e.target.closest('#hand-dock')) {
      hSy = e.clientY;
      const hc = e.target.closest('.hcard'); if (hc) { hc.classList.add('hand-touch'); setTimeout(() => hc.classList.remove('hand-touch'), 1600); }
      if (!hd.classList.contains('hand-open')) { hd.classList.add('hand-open'); hd.dataset.justOpen = String(Date.now()); }
    } else if (!e.target.closest('#pop,.modal-card,.ptcg-sel-ov,.ptcg-team-rail')) hd.classList.remove('hand-open');
  }, true);
  document.addEventListener('pointerup', e => { const hd = document.getElementById('hand-dock'); if (!hd || !hSy) return; const dy = e.clientY - hSy; hSy = 0; if (Math.abs(dy) > 36) hd.classList.toggle('hand-open', dy < 0); }, true);
  document.addEventListener('click', e => {
    const hd = document.getElementById('hand-dock'); if (!hd || !e.target.closest('#hand-dock')) return;
    const jo = Number(hd.dataset.justOpen || 0);
    if (jo && Date.now() - jo < 320 && Math.min(innerWidth, innerHeight) <= 520) { hd.dataset.justOpen = '0'; e.preventDefault(); e.stopPropagation(); }
  }, true);

  const portMq = window.matchMedia?.('(max-width:950px) and (orientation:portrait)');
  document.addEventListener('pointerdown', e => {
    if (!portMq?.matches) return;
    const sel = e.target.closest('select'); if (!sel || sel.disabled) return;
    e.preventDefault(); e.stopPropagation();
    document.querySelector('.ptcg-sel-ov')?.remove();
    const ov = document.createElement('div'); ov.className = 'ptcg-sel-ov';
    const box = document.createElement('div'); box.className = 'ptcg-sel-box';
    [...sel.options].forEach(op => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = 'ptcg-sel-opt' + (op.value === sel.value ? ' is-cur' : '');
      btn.textContent = op.textContent; btn.disabled = op.disabled;
      btn.onclick = () => { sel.value = op.value; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); ov.remove(); };
      box.appendChild(btn);
    });
    ov.onclick = ev => { if (ev.target === ov) ov.remove(); };
    ov.appendChild(box); (sel.closest('.view.on,#ar-root') || document.body).appendChild(ov);
  }, true);
})();
}
