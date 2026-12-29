import { $, esc, ORB_COL, stCls } from './data.js?v=107';
import { Arena3D } from './arena3d.js?v=107';

let _artFn = () => '';
export const bindArtRenderer = fn => { _artFn = fn; };
export const isRot = () => Boolean(window.matchMedia?.('(max-width:950px) and (orientation:portrait)')?.matches);
export const toRotPt = (x, y) => isRot() ? { x: y, y: innerWidth - x } : { x, y };
const rotDelta = (dx, dy) => isRot() ? { x: dy, y: -dx } : { x: dx, y: dy };

export const FX = {
  node(cls, css, html = '') {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    if (css) Object.assign(d.style, css);
    if (html) d.innerHTML = html;
    $('fx').appendChild(d);
    return d;
  },
  vsRibbon(txt) {
    const d = this.node('vs-rib');
    d.textContent = txt;
    d.addEventListener('animationend', () => d.remove());
  },
  fly(fromEl, toEl, prize = 0, delay = 0, onDone = null, slotIdx = 0, total = 1) {
    const finish = () => { if (typeof onDone === 'function') onDone(); };
    if (!fromEl || !toEl) return finish();
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    if (!a.width || !b.width) return finish();
    const rot = isRot();
    const g = toEl.cloneNode(true);
    const w = rot ? b.height : b.width, h = rot ? b.width : b.height;
    const left0 = rot ? b.top : b.left, top0 = rot ? (innerWidth - b.right) : b.top;
    Object.assign(g.style, {
      position: 'fixed', left: left0 + 'px', top: top0 + 'px',
      width: w + 'px', height: h + 'px', margin: 0, zIndex: 9999 + slotIdx, pointerEvents: 'none',
      visibility: 'visible'
    });
    $('fx').appendChild(g);
    const d0 = rotDelta(a.left - b.left, a.top - b.top);
    const sc0 = Math.max(0.42, Math.min(1, (rot ? a.height : a.width) / Math.max(1, w)));
    const vw = rot ? innerHeight : innerWidth, vh = rot ? innerWidth : innerHeight;
    const revScale = Math.min(1.24, Math.max(0.95, (vw * 0.12) / Math.max(1, w)));
    const stepX = w * revScale + 12;
    const midX = (vw - (total - 1) * stepX) / 2 + slotIdx * stepX - (left0 + w / 2);
    const midY = vh * 0.44 - (top0 + h / 2);
    const glow = prize ? '0 0 24px rgba(250,204,21,.95)' : '0 0 18px rgba(56,189,248,.65)';
    Arena3D.burst(a.left + a.width / 2, a.top + a.height / 2, prize ? '#facc15' : '#38bdf8', 10);
    g.animate([
      { transform: `translate(${d0.x}px,${d0.y}px) scale(${sc0}) rotateY(${prize ? 180 : 90}deg)`, opacity: 0, boxShadow: glow, offset: 0 },
      { transform: `translate(${d0.x}px,${d0.y}px) scale(${sc0}) rotateY(${prize ? 180 : 90}deg)`, opacity: 1, boxShadow: glow, offset: 0.05 },
      { transform: `translate(${midX}px,${midY}px) scale(${revScale}) rotateY(0deg)`, opacity: 1, boxShadow: glow, offset: 0.28 },
      { transform: `translate(${midX}px,${midY}px) scale(${revScale}) rotateY(0deg)`, opacity: 1, boxShadow: glow, offset: 0.74 },
      { transform: 'none', opacity: 1, boxShadow: 'none', offset: 1 }
    ], { duration: prize ? 1280 : 1080, delay, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' })
      .onfinish = () => { g.remove(); finish(); };
  },
  tuckCard(pt, toEl, card) {
    /* a3d-tuck */ if (window.__A3D__?.active && window.__A3D__?.ready && toEl?.dataset?.v) {
      if (card?.cat === 'trainer' && card?.sub === 'tool' && window.__A3D__.fxTrainerFlash) {
        return window.__A3D__.fxTrainerFlash(card, { side: 'p', targetKey: toEl.dataset.v, kind: 'tool' });
      }
      return window.__A3D__.fxEnergy(pt, toEl.dataset.v, card?.cat === 'trainer' ? card.sub : (card?.type || 'colorless'), card);
    }
    return new Promise(res => {
      if (!toEl || !card) return res();
      const tr = toEl.getBoundingClientRect();
      const tb = this.localBox(tr);
      const sx = pt ? pt.x : tb.left + tb.width / 2, sy = pt ? pt.y : tb.top - 40;
      const col = ORB_COL[card.type] || (card.sub === 'tool' ? '#a855f7' : '#facc15');
      Arena3D.beam(sx, sy, tr.left + tr.width / 2, tr.top + tr.height / 2, col, 22);
      const cw = Math.min(76, tb.width * 0.78), ch = cw * 1.4;
      const g = this.node('', {
        position: 'fixed', left: (tb.left + tb.width / 2 - cw / 2) + 'px', top: (tb.top + tb.height / 2 - ch / 2) + 'px',
        width: cw + 'px', height: ch + 'px', borderRadius: '8px', border: '2px solid #fff',
        background: 'var(--s2)', boxShadow: `0 12px 28px rgba(0,0,0,.7),0 0 18px ${col}`,
        zIndex: 485, overflow: 'hidden', display: 'flex', flexDirection: 'column', pointerEvents: 'none'
      }, _artFn(card, 1, 'card'));
      const dx0 = sx - (tb.left + tb.width / 2), dy0 = sy - (tb.top + tb.height / 2);
      g.animate([
        { transform: `translate(${dx0}px,${dy0}px) scale(1.06)`, opacity: 1, zIndex: 485, offset: 0 },
        { transform: `translate(0px,-32px) scale(1.02)`, opacity: 1, zIndex: 485, offset: 0.28 },
        { transform: `translate(0px,${-tb.height * 0.85}px) scale(.86)`, opacity: 0.96, zIndex: 485, offset: 0.56 },
        { transform: `translate(0px,${-tb.height * 0.42}px) scale(.78)`, opacity: 0.82, zIndex: 1, offset: 0.82 },
        { transform: `translate(0px,-14px) scale(.72)`, opacity: 0, zIndex: 1, offset: 1 }
      ], { duration: 540, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).onfinish = () => {
        Arena3D.burst(tr.left + tr.width / 2, tr.top + tr.height / 2, col, 16);
        this.haptic(10);
        g.remove(); res();
      };
    });
  },
  burst(x, y, col = '#facc15', n = 10) {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.3, ds = 24 + Math.random() * 26;
      const p = this.node('', {
        position: 'fixed', left: x + 'px', top: y + 'px', width: '7px', height: '7px',
        borderRadius: '50%', background: col, boxShadow: `0 0 10px ${col}`
      });
      p.animate([
        { transform: 'translate(-50%,-50%) scale(1.2)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * ds}px),calc(-50% + ${Math.sin(a) * ds}px)) scale(0)`, opacity: 0 }
      ], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => p.remove();
    }
    const r = this.node('', {
      position: 'fixed', left: x + 'px', top: y + 'px', width: '22px', height: '22px',
      borderRadius: '50%', border: `2.5px solid ${col}`
    });
    r.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0.95 },
      { transform: 'translate(-50%,-50%) scale(3.4)', opacity: 0 }
    ], { duration: 380 }).onfinish = () => r.remove();
  },
  haptic(ms = 10) { try { navigator.vibrate?.(ms); } catch (_) {} },
  slap(el, col = '#facc15') {
    if (!el) return;
    this.haptic(8);
    const r = el.getBoundingClientRect();
    el.animate([
      { transform: 'perspective(600px) scale(1.15) rotateX(18deg)', filter: 'brightness(1.3)' },
      { transform: 'perspective(600px) scale(.95) rotateX(-5deg)', offset: 0.45 },
      { transform: 'none', filter: 'none' }
    ], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
    this.burst(r.left + r.width / 2, r.top + r.height / 2, col, 8);
  },
  localBox(r) {
    return isRot()
      ? { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width }
      : { left: r.left, top: r.top, width: r.width, height: r.height };
  },
  /* 4-Line FLIP Cross-Slide Swap (Full Unit Stack: Pokemon + Energy + Tool) */
  crossSlide(elA, elB, rA, rB, durA = 270, fromKey = '') {
    if (window.__A3D__?.active && window.__A3D__?.ready && elA?.dataset?.v) { const fk = elB?.dataset?.v || fromKey; if (fk) { window.__A3D__.fxSwap(elA.dataset.v, fk, Boolean(elB)); return; } }
    const glide = (el, from, to, dur) => {
      if (!el || !from || !to || !from.width || !to.width) return;
      const d = rotDelta(
        (from.left + from.width / 2) - (to.left + to.width / 2),
        (from.top + from.height / 2) - (to.top + to.height / 2)
      );
      if (Math.hypot(d.x, d.y) < 3) return;
      el.animate([
        { transform: `translate(${d.x}px,${d.y}px) scale(1.04)`, zIndex: 30 },
        { transform: 'none', zIndex: 2 }
      ], { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)' });
    };
    if (elA && elB) {
      glide(elA, rB, elA.getBoundingClientRect(), durA);
      glide(elB, rA, elB.getBoundingClientRect(), 270);
    } else if (elA && rB) {
      glide(elA, rB, elA.getBoundingClientRect(), durA);
    }
  },
  evoFlash(el) {
    if (!el) return;
    const b = this.localBox(el.getBoundingClientRect());
    el.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.07)', filter: 'brightness(2)', offset: 0.4 },
      { transform: 'none', filter: 'none' }
    ], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' });
    this.burst(b.left + b.width / 2, b.top + b.height / 2, '#facc15', 12);
  },
  evoDrop(evoCard, targetEl, pt, candyCard = null) {
    if (window.__A3D__?.active && window.__A3D__?.ready && targetEl?.dataset?.v) return window.__A3D__.fxEvo(targetEl.dataset.v, evoCard, candyCard);
    const r = targetEl?.getBoundingClientRect();
    if (!r?.width || !evoCard) return Promise.resolve();
    const b = this.localBox(r), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const dx = pt ? Math.max(-85, Math.min(85, (pt.x - cx) * 0.3)) : 0;
    const dy = pt ? Math.max(-85, Math.min(-16, (pt.y - cy) * 0.3)) : -24;
    const mkSlotCard = (c, border, z) => this.node('', {
      position: 'fixed', left: b.left + 'px', top: b.top + 'px',
      width: b.width + 'px', height: b.height + 'px',
      borderRadius: '9px', zIndex: z, pointerEvents: 'none'
    }, `<div class="fslot-in" style="border:2px solid ${border};box-shadow:0 12px 26px rgba(0,0,0,.74),0 0 18px ${border}"><div class="btw" style="font-size:10px;gap:2px;min-width:0"><strong style="color:var(--gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.n)}</strong><span class="mono" style="font-weight:900;font-size:10px;flex-shrink:0">${c.hp || ''}</span></div><div class="f-art">${_artFn(c, 1)}</div><div class="btrack"><div class="bfill"></div></div><div style="min-height:14px"></div></div>`);
    const jobs = [];
    let cEl = null;
    if (candyCard) {
      cEl = mkSlotCard(candyCard, '#c084fc', 492);
      this.burst(cx, cy, '#c084fc', 8);
      jobs.push(cEl.animate([
        { transform: `translate(${dx * 0.45}px,${Math.max(16, -dy)}px) scale(.88) rotate(-5deg)`, opacity: 0.5 },
        { transform: 'scale(1.03) rotate(0deg)', opacity: 1, filter: 'brightness(1.45)', offset: 0.55 },
        { transform: 'scale(.94)', opacity: 0, filter: 'brightness(2.4)' }
      ], { duration: 190, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).finished);
    }
    const sEl = mkSlotCard(evoCard, '#facc15', 494);
    jobs.push(sEl.animate([
      { transform: `translate(${dx}px,${dy - (candyCard ? 14 : 0)}px) scale(1.1)`, opacity: candyCard ? 0 : 0.95 },
      { transform: `translate(${dx * 0.3}px,${dy * 0.3}px) scale(1.04)`, opacity: 1, offset: 0.28 },
      { transform: 'none', opacity: 1, filter: 'brightness(1.3)' }
    ], { duration: candyCard ? 230 : 185, delay: candyCard ? 25 : 0, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).finished);
    return Promise.all(jobs).then(() => { if (cEl) cEl.remove(); sEl.remove(); }).catch(() => { if (cEl) cEl.remove(); sEl.remove(); });
  },
  candySandwich(candyCard, stage2Card, targetEl, pt) {
    return this.evoDrop(stage2Card, targetEl, pt, candyCard);
  },
  shake(el) {
    if (!el) return;
    el.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], { duration: 230 });
  },
  pop(el, txt, cls = '') {
    if (arguments[2] === 'heal') window.__A3D__?.sfx?.('heal');
    const sk = typeof el === 'string' ? el : el?.dataset?.v;
    if (window.__A3D__?.active && window.__A3D__?.ready && sk) { window.__A3D__.fxPop(sk, txt, cls === 'heal' ? '#6ee7b7' : cls === 'weak' ? '#fde047' : cls === 'poison' ? '#d8b4fe' : '#fda4af'); return; }
    if (!el) return;
    const r = el.getBoundingClientRect();
    const d = this.node('fpop ' + cls, { left: (r.left + r.width / 2) + 'px', top: (r.top + r.height / 2) + 'px' });
    d.textContent = txt;
    d.animate([
      { opacity: 0, transform: 'translate(-50%,8px) scale(.7)' },
      { opacity: 1, transform: 'translate(-50%,-16px) scale(1.15)', offset: 0.25 },
      { opacity: 0, transform: 'translate(-50%,-52px) scale(.95)' }
    ], { duration: 860, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => d.remove();
  },
  cast(c, pt = null, _opts = {}) {
    if (window.__A3D__?.active && window.__A3D__?.ready && typeof window.__A3D__.fxTrainerFlash === 'function') { window.__A3D__.fxTrainerFlash(c, _opts); return; }
    if (window.__A3D__?.active && window.__A3D__?.ready) { window.__A3D__.fxCast(c, pt && pt.y < 80 ? 'a' : 'p'); return; }
    const sx = pt ? pt.x : innerWidth / 2, sy = pt ? pt.y : innerHeight * 0.75;
    const d = this.node('', {
      position: 'fixed', left: innerWidth / 2 + 'px', top: innerHeight * 0.44 + 'px', width: '120px',
      aspectRatio: '5/7', borderRadius: '10px', background: 'var(--s2)', border: '2px solid var(--gold)',
      overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 18px 40px rgba(0,0,0,.7)'
    }, _artFn(c, 1, 'card'));
    d.animate([
      { transform: `translate(calc(-50% + ${sx - innerWidth / 2}px),calc(-50% + ${sy - innerHeight * 0.44}px)) scale(.85)`, opacity: 0.9 },
      { transform: 'translate(-50%,-50%) scale(1.2)', opacity: 1, filter: 'brightness(1.1)', offset: 0.38 },
      { transform: 'translate(-50%,-50%) scale(1.32)', opacity: 0, filter: 'brightness(3.5)' }
    ], { duration: 680, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => {
      this.burst(innerWidth / 2, innerHeight * 0.44, '#facc15', 10);
      d.remove();
    };
  },
  bezierEnergy(pt, toEl, type) {
    if (window.__A3D__?.active && window.__A3D__?.ready && toEl?.dataset?.v) return window.__A3D__.fxEnergy(pt, toEl.dataset.v, type);
    return new Promise(res => {
      if (!toEl) return res();
      const tr = toEl.getBoundingClientRect();
      const sx = pt ? pt.x : innerWidth / 2, sy = pt ? pt.y : innerHeight - 70;
      const tx = tr.left + tr.width / 2, ty = tr.top + tr.height / 2;
      const col = ORB_COL[type] || ORB_COL.colorless;
      let hit = 0;
      for (let i = 0; i < 14; i++) {
        const sz = 7 + Math.random() * 6;
        const p = this.node('', {
          position: 'fixed', left: 0, top: 0, width: sz + 'px', height: sz + 'px', borderRadius: '50%',
          background: `radial-gradient(circle,#fff 15%,${col} 70%,transparent 100%)`,
          boxShadow: `0 0 ${sz * 1.5}px ${col}`, opacity: 0, willChange: 'transform,opacity'
        });
        const t0 = performance.now() + i * 16, dur = 320 + Math.random() * 110;
        const cx = (sx + tx) / 2 + (i % 2 ? 1 : -1) * (45 + Math.random() * 80);
        const cy = (sy + ty) / 2 - 40 + (Math.random() * 50 - 25);
        const step = now => {
          if (now < t0) return requestAnimationFrame(step);
          const u = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - u, 2.2), iv = 1 - e;
          p.style.transform = `translate(${iv * iv * sx + 2 * iv * e * cx + e * e * tx - sz / 2}px,${iv * iv * sy + 2 * iv * e * cy + e * e * ty - sz / 2}px) scale(${1.2 - e * 0.7})`;
          p.style.opacity = u < 0.15 ? u / 0.15 : 1 - u * 0.85;
          if (u < 1) requestAnimationFrame(step);
          else {
            p.remove();
            if (++hit === 8) {
              this.burst(tx, ty, col, 9);
              toEl.animate([
                { transform: 'scale(1)' },
                { transform: 'scale(1.06)', filter: 'brightness(1.4)', offset: 0.4 },
                { transform: 'none', filter: 'none' }
              ], { duration: 240 });
              res();
            }
          }
        };
        requestAnimationFrame(step);
      }
    });
  },
  lunge(aEl, dEl, txt, wk = 0, meta = null) {
    if (window.__A3D__?.active && window.__A3D__?.ready && aEl?.dataset?.v && dEl?.dataset?.v) return window.__A3D__.fxAttack(aEl.dataset.v, dEl.dataset.v, txt, wk, meta);
    if (!aEl || !dEl) return Promise.resolve();
    const ar = aEl.getBoundingClientRect(), dr = dEl.getBoundingClientRect();
    const raw = rotDelta((dr.left - ar.left) * 0.62, (dr.top - ar.top) * 0.62);
    const dx = raw.x, dy = raw.y;
    aEl.animate([
      { transform: 'none' },
      { transform: `translate(${-dx * 0.12}px,${-dy * 0.12}px) scale(1.07)`, offset: 0.22 },
      { transform: `translate(${dx}px,${dy}px) scale(1.14)`, offset: 0.5 },
      { transform: 'none' }
    ], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' });
    return new Promise(res => setTimeout(() => {
      dEl.animate([
        { filter: 'brightness(3)', transform: 'translateX(-9px)' },
        { transform: 'translateX(9px)' },
        { filter: 'none', transform: 'none' }
      ], { duration: 280 });
      $('ar-root').animate([
        { transform: 'none' },
        { transform: 'translate(-4px,3px)' },
        { transform: 'translate(4px,-3px)' },
        { transform: 'none' }
      ], { duration: 200 });
      this.haptic(wk ? 22 : 14);
      Arena3D.burst(dr.left + dr.width / 2, dr.top + dr.height / 2, wk ? '#facc15' : '#f97316', 24);
      this.burst(dr.left + dr.width / 2, dr.top + dr.height / 2, wk ? '#facc15' : '#f97316', 12);
      this.pop(dEl, txt, wk ? 'weak' : '');
      setTimeout(res, 260);
    }, 170));
  }
};
