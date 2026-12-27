import { $, esc, ORB_COL, stCls } from './data.js?v=17';

let _artFn = () => '';
export function bindArtRenderer(fn) {
  _artFn = fn;
}

export const isRot = () => innerWidth < innerHeight && innerWidth <= 950;
export const toRotPt = (x, y) => isRot() ? { x: y, y: innerWidth - x } : { x, y };
const rotDelta = (dx, dy) => isRot() ? { x: dy, y: -dx } : { x: dx, y: dy };

export const fly=async(f,c,z,s=f?.getBoundingClientRect(),e=c?.getBoundingClientRect(),r='y 0deg',q='0 0 20px '+(z?'#fc0':'#0008'),D=(x,y)=>`${x-e.x}px ${y-e.y}px`,m=e&&D((innerWidth-e.width)/2,(innerHeight-e.height)/2))=>s&&e&&c.animate({translate:[D(s.x,s.y),m,m,'0'],scale:[.55,1.45,1.45,1],rotate:[z?'y 180deg':r,r,r,r],zIndex:[99,99],boxShadow:[q,q]},1500).finished;

/* ================= FX ENGINE (4-Line FLIP + Pure Animations) ================= */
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
  fly(fromEl, toEl, prize = 0, delay = 0) {
    if (!fromEl || !toEl) return;
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const rot = isRot();
    const g = toEl.cloneNode(true);
    Object.assign(g.style, {
      position: 'fixed', left: b.left + 'px', top: b.top + 'px',
      width: b.width + 'px', height: b.height + 'px', margin: 0, zIndex: 490, pointerEvents: 'none',
      visibility: 'visible'
    });
    if (rot) {
      const topR = (innerWidth - b.right), leftR = b.top;
      Object.assign(g.style, { left: leftR + 'px', top: topR + 'px', width: b.height + 'px', height: b.width + 'px' });
    }
    $('fx').appendChild(g);
    toEl.style.visibility = 'hidden';
    const d0 = rotDelta(a.left - b.left, a.top - b.top);
    const cx = rot ? (innerHeight - b.height) / 2 : (innerWidth - b.width) / 2;
    const cy = rot ? (innerWidth - b.width) / 2 : (innerHeight - b.height) / 2;
    const dc = rot ? { x: cx - b.top, y: cy - (innerWidth - b.right) } : { x: cx - b.left, y: cy - b.top };
    const sc0 = Math.max(0.45, Math.min(1, (rot ? a.height : a.width) / Math.max(1, rot ? b.height : b.width)));
    const q = prize ? '0 0 26px rgba(250,204,21,.95)' : '0 0 22px rgba(56,189,248,.7)';
    g.animate([
      {
        transform: `translate(${d0.x}px,${d0.y}px) scale(${sc0}) rotateY(${prize ? 180 : 90}deg)`,
        filter: prize ? 'brightness(1.8)' : 'none',
        boxShadow: q
      },
      {
        transform: `translate(${dc.x}px,${dc.y}px) scale(1.45) rotateY(0deg)`,
        filter: 'none',
        boxShadow: q,
        offset: 0.28
      },
      {
        transform: `translate(${dc.x}px,${dc.y}px) scale(1.45) rotateY(0deg)`,
        filter: 'none',
        boxShadow: q,
        offset: 0.65
      },
      {
        transform: 'none',
        filter: 'none',
        boxShadow: 'none'
      }
    ], { duration: 1350, delay, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' })
      .onfinish = () => { toEl.style.visibility = ''; g.remove(); };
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
  slap(el, col = '#facc15') {
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.animate([
      { transform: 'perspective(600px) scale(1.15) rotateX(18deg)', filter: 'brightness(1.3)' },
      { transform: 'perspective(600px) scale(.95) rotateX(-5deg)', offset: 0.45 },
      { transform: 'none', filter: 'none' }
    ], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
    this.burst(r.left + r.width / 2, r.top + r.height / 2, col, 8);
  },
  /* 4-Line FLIP Cross-Slide Swap (replaces giant 180° flip) */
  crossSlide(elA, elB, rA, rB) {
    const glide = (el, from, to) => {
      if (!el || !from || !to) return;
      const d = rotDelta(from.left - to.left, from.top - to.top);
      el.animate([
        { transform: `translate(${d.x}px,${d.y}px) scale(1.06)`, zIndex: 30 },
        { transform: 'none', zIndex: 2 }
      ], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
    };
    if (elA && elB) {
      const nA = elA.getBoundingClientRect(), nB = elB.getBoundingClientRect();
      glide(elA, rB, nA);
      glide(elB, rA, nB);
    } else if (elA && rB) {
      glide(elA, rB, elA.getBoundingClientRect());
    }
  },
  evoFlash(el) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.12)', filter: 'brightness(2.4)', offset: 0.45 },
      { transform: 'none', filter: 'none' }
    ], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
    this.burst(r.left + r.width / 2, r.top + r.height / 2, '#facc15', 12);
  },
  candySandwich(candyCard, stage2Card, targetEl, pt) {
    if (!targetEl || !candyCard || !stage2Card) return Promise.resolve();
    const r = targetEl.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const sx = pt ? pt.x : innerWidth / 2, sy = pt ? pt.y : innerHeight * 0.8;
    const mkMini = (c, border, z) => this.node('', {
      position: 'fixed', left: tx + 'px', top: ty + 'px', width: '92px', aspectRatio: '5/7',
      borderRadius: '9px', background: 'var(--s2)', border: `2px solid ${border}`,
      overflow: 'hidden', display: 'flex', flexDirection: 'column', zIndex: z,
      boxShadow: `0 12px 28px rgba(0,0,0,.7), 0 0 18px ${border}`
    }, `<div class="stripe ${stCls(c)}"></div><div style="padding:3px;font-weight:900;font-size:9.5px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.n)}</div><div style="padding:0 4px 4px;flex:1;min-height:0;display:flex">${_artFn(c, 1)}</div>`);

    const cEl = mkMini(candyCard, '#c084fc', 492);
    const s2El = mkMini(stage2Card, '#facc15', 494);
    this.burst(tx, ty - 16, '#c084fc', 10);

    const a1 = cEl.animate([
      { transform: `translate(calc(-50% + ${(sx - tx) * 0.45}px), calc(-50% + ${Math.max(70, sy - ty)}px)) scale(.75) rotate(-12deg)`, opacity: 0.2 },
      { transform: 'translate(-50%, -68%) scale(1.08) rotate(4deg)', opacity: 1, filter: 'brightness(1.3)', offset: 0.42 },
      { transform: 'translate(-50%, -56%) scale(1.12) rotate(0deg)', opacity: 1, filter: 'brightness(1.8)', offset: 0.68 },
      { transform: 'translate(-50%, -50%) scale(.65)', opacity: 0, filter: 'brightness(3)' }
    ], { duration: 640, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });

    const a2 = s2El.animate([
      { transform: `translate(calc(-50% + ${(sx - tx) * 0.35}px), calc(-50% - 92px)) scale(1.06)`, opacity: 0.85 },
      { transform: 'translate(-50%, -106%) scale(1.18)', opacity: 1, offset: 0.48 },
      { transform: 'translate(-50%, -50%) scale(.96)', opacity: 1, filter: 'brightness(1.7)', offset: 0.82 },
      { transform: 'translate(-50%, -50%) scale(1.08)', opacity: 0, filter: 'brightness(2.6)' }
    ], { duration: 640, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });

    return Promise.all([a1.finished, a2.finished]).then(() => {
      cEl.remove(); s2El.remove();
      this.burst(tx, ty, '#c084fc', 12);
      this.burst(tx, ty, '#facc15', 10);
    }).catch(() => { cEl.remove(); s2El.remove(); });
  },
  pop(el, txt, cls = '') {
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
  cast(c, pt) {
    const sx = pt ? pt.x : innerWidth / 2, sy = pt ? pt.y : innerHeight * 0.75;
    const d = this.node('', {
      position: 'fixed', left: innerWidth / 2 + 'px', top: innerHeight * 0.44 + 'px', width: '120px',
      aspectRatio: '5/7', borderRadius: '10px', background: 'var(--s2)', border: '2px solid var(--gold)',
      overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 18px 40px rgba(0,0,0,.7)'
    }, `<div class="stripe ${stCls(c)}"></div><div style="padding:5px;font-weight:900;font-size:11px;text-align:center">${esc(c.n)}</div><div style="padding:0 5px;flex:1">${_artFn(c)}</div>`);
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
  lunge(aEl, dEl, txt, wk = 0) {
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
      this.burst(dr.left + dr.width / 2, dr.top + dr.height / 2, wk ? '#facc15' : '#f97316', 12);
      this.pop(dEl, txt, wk ? 'weak' : '');
      setTimeout(res, 260);
    }, 170));
  }
};
