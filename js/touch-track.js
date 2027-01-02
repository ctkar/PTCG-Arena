/* ptcg-v139 touch-track: GPU translate3d horizontal inertia with single-axis lock, touchmove guard & zero capture drop */
const REGISTRY = new WeakMap();
const ACTIVE = new Set();

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rubberBand = (over, c, dim) => (over * c * dim) / (dim + c * over);

function getAccumRotDeg(el) {
  let rad = 0, cur = el;
  while (cur && cur.nodeType === 1) {
    const tf = getComputedStyle(cur).transform;
    if (tf && tf !== 'none' && tf.startsWith('matrix(')) {
      const p = tf.slice(7, -1).split(',').map(Number);
      if (p.length >= 4 && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
        rad += Math.atan2(p[1], p[0]);
      }
    }
    cur = cur.parentElement;
  }
  return Math.round((rad * 180) / Math.PI / 90) * 90;
}

function mapDelta(dxS, dyS, rotDeg) {
  const r = ((rotDeg % 360) + 360) % 360;
  if (r === 90) return { dx: dyS, dy: -dxS };
  if (r === 270) return { dx: -dyS, dy: dxS };
  if (r === 180) return { dx: -dxS, dy: -dyS };
  return { dx: dxS, dy: dyS };
}

function ensureRail(el) {
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].classList && el.children[i].classList.contains('tt-rail')) return el.children[i];
  }
  const rail = document.createElement('div');
  rail.className = 'tt-rail';
  while (el.firstChild) rail.appendChild(el.firstChild);
  el.appendChild(rail);
  return rail;
}

export function attachTouchTrack(el, opts = {}) {
  if (!el) return null;
  const existing = REGISTRY.get(el);
  if (existing) { existing.refresh(); return existing; }
  const nested = opts.nested !== false;
  el.classList.add('tt-viewport');
  const rail = ensureRail(el);

  let x = 0, vx = 0, maxScroll = 0, raf = 0, lastTick = 0;
  let activeId = null, isMouse = false, rotDeg = 0, lockAxis = null;
  let sx = 0, sy = 0, startX = 0, dragging = false;
  let blockClickUntil = 0, winBound = false, dead = false;
  const samples = [];

  const paint = () => {
    const rx = Math.round(x * 2) / 2;
    rail.style.transform = 'translate3d(' + rx + 'px,0,0)';
  };

  const stopRaf = () => {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    lastTick = 0;
  };

  const measure = () => {
    if (dead || !el.isConnected) return 0;
    maxScroll = Math.max(0, Math.ceil(rail.scrollWidth - el.clientWidth));
    if (!dragging && !raf) {
      x = clamp(x, -maxScroll, 0);
      paint();
    }
    return maxScroll;
  };

  const unbindWin = () => {
    if (!winBound) return;
    winBound = false;
    window.removeEventListener('pointermove', onMove, { passive: false });
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    window.removeEventListener('blur', onBlur);
  };

  const tick = now => {
    raf = 0;
    if (dead || !el.isConnected) { destroy(); return; }
    if (dragging) { paint(); return; }
    const dt = lastTick ? clamp(now - lastTick, 1, 34) : 16.67;
    lastTick = now;
    if (x > 0 || x < -maxScroll) {
      const edge = x > 0 ? 0 : -maxScroll;
      const acc = (edge - x) * 0.00028 - vx * 0.032;
      vx += acc * dt;
      x += vx * dt;
      if (Math.abs(edge - x) < 0.4 && Math.abs(vx) < 0.03) {
        x = edge; vx = 0; lastTick = 0; paint(); return;
      }
      paint();
      raf = requestAnimationFrame(tick);
      return;
    }
    x += vx * dt;
    vx *= Math.exp(-dt / 340);
    if (x > 0 || x < -maxScroll) {
      paint();
      raf = requestAnimationFrame(tick);
      return;
    }
    if (Math.abs(vx) < 0.015) { vx = 0; lastTick = 0; paint(); return; }
    paint();
    raf = requestAnimationFrame(tick);
  };

  const onDown = e => {
    if (dead || !e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('input,textarea,select')) return;
    if (nested && e.target && e.target.closest) {
      const hitVp = e.target.closest('.tt-viewport');
      if (hitVp && hitVp !== el) {
        const inner = REGISTRY.get(hitVp);
        if (inner && inner.getMaxScroll() > 2) return;
      }
    }
    if (activeId !== null) onUp(null);
    blockClickUntil = 0;
    stopRaf();
    activeId = e.pointerId;
    isMouse = e.pointerType === 'mouse';
    rotDeg = getAccumRotDeg(el);
    lockAxis = null;
    measure();
    sx = e.clientX; sy = e.clientY; startX = x;
    vx = 0; dragging = false;
    samples.length = 0;
    samples.push({ t: performance.now(), x });
    if (!winBound) {
      winBound = true;
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      window.addEventListener('blur', onBlur);
    }
  };

  const onMove = e => {
    if (dead || activeId !== e.pointerId) return;
    const d = mapDelta(e.clientX - sx, e.clientY - sy, rotDeg);
    if (!dragging) {
      const th = isMouse ? 5 : 6;
      if (Math.max(Math.abs(d.dx), Math.abs(d.dy)) < th) return;
      if (!lockAxis) {
        if (Math.abs(d.dy) > Math.abs(d.dx) * 1.2) {
          lockAxis = 'y'; activeId = null; unbindWin(); return;
        }
        lockAxis = 'x';
      }
      measure();
      if (maxScroll <= 1) { activeId = null; lockAxis = null; unbindWin(); return; }
      dragging = true;
      el.classList.add('tt-dragging');
    }
    if (e.cancelable) e.preventDefault();
    let nx = startX + d.dx;
    if (nx > 0) nx = rubberBand(nx, 0.35, 96);
    else if (nx < -maxScroll) nx = -maxScroll - rubberBand(-maxScroll - nx, 0.35, 96);
    x = nx;
    const now = performance.now();
    samples.push({ t: now, x });
    while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const onTouchMove = e => {
    if (dead || activeId === null || lockAxis === 'y') return;
    if (e.touches && e.touches.length > 1) return;
    if (dragging || lockAxis === 'x') {
      if (e.cancelable) e.preventDefault();
      return;
    }
    const t = e.touches && e.touches[0];
    if (!t) return;
    const d = mapDelta(t.clientX - sx, t.clientY - sy, rotDeg);
    if (Math.abs(d.dx) >= 4 && Math.abs(d.dx) >= Math.abs(d.dy) * 0.8) {
      if (e.cancelable) e.preventDefault();
    }
  };

  const onUp = e => {
    if (e && activeId !== null && e.pointerId !== undefined && e.pointerId !== activeId) return;
    activeId = null;
    lockAxis = null;
    unbindWin();
    if (!dragging) return;
    dragging = false;
    el.classList.remove('tt-dragging');
    blockClickUntil = performance.now() + 260;
    const now = performance.now();
    const last = samples[samples.length - 1];
    if (last && now - last.t < 80 && samples.length >= 2) {
      const first = samples[0];
      const dt = Math.max(8, last.t - first.t);
      vx = clamp((last.x - first.x) / dt, -3.6, 3.6);
    } else { vx = 0; }
    if (x > 0) vx = Math.min(0, vx * 0.15);
    else if (x < -maxScroll) vx = Math.max(0, vx * 0.15);
    lastTick = 0;
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const onBlur = () => { onUp(null); };

  const onWheel = e => {
    if (dead) return;
    measure();
    if (maxScroll <= 1) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY * 1.15;
    if (!d) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    stopRaf();
    vx = 0;
    x = clamp(x - d, -maxScroll, 0);
    paint();
  };

  const onClickCap = e => {
    if (performance.now() < blockClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onDragStart = e => { e.preventDefault(); };

  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => measure());
    ro.observe(el);
    ro.observe(rail);
  }

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('touchmove', onTouchMove, { passive: false });
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('click', onClickCap, true);
  el.addEventListener('dragstart', onDragStart);

  const api = {
    el, rail,
    getMaxScroll: () => maxScroll,
    refresh: () => { measure(); },
    destroy
  };

  function destroy() {
    if (dead) return;
    dead = true;
    stopRaf();
    unbindWin();
    if (ro) { ro.disconnect(); ro = null; }
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('touchmove', onTouchMove, { passive: false });
    el.removeEventListener('wheel', onWheel, { passive: false });
    el.removeEventListener('click', onClickCap, true);
    el.removeEventListener('dragstart', onDragStart);
    el.classList.remove('tt-dragging');
    REGISTRY.delete(el);
    ACTIVE.delete(api);
  }

  REGISTRY.set(el, api);
  ACTIVE.add(api);
  measure();
  requestAnimationFrame(measure);
  return api;
}

export function destroyTouchTracks(container) {
  for (const api of [...ACTIVE]) {
    if (!api.el.isConnected || !container || container.contains(api.el)) {
      api.destroy();
    }
  }
}
