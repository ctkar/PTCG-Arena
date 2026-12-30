/* v123-hand-bridge: unified 2D #p-hand <-> 3D overlay slot geometry, fan layout & placeholder flight lock */

export function getViewport() {
  const rot = innerWidth < innerHeight && innerWidth <= 950;
  const vw = Math.max(1, rot ? innerHeight : innerWidth);
  const vh = Math.max(1, rot ? innerWidth : innerHeight);
  const toPt = (x, y) => rot ? { x: y, y: innerWidth - x } : { x, y };
  const rectInLocal = r => {
    const p1 = toPt(r.left, r.top), p2 = toPt(r.right, r.bottom);
    const left = Math.min(p1.x, p2.x), right = Math.max(p1.x, p2.x);
    const top = Math.min(p1.y, p2.y), bottom = Math.max(p1.y, p2.y);
    return { left, right, top, bottom, w: right - left, h: bottom - top, cx: (left + right) * 0.5, cy: (top + bottom) * 0.5 };
  };
  return { rot, vw, vh, toPt, rectInLocal };
}

/* Lay out ALL .hcard children including .is-flying placeholders so hand slots never shift when cards land */
export function layoutHandStrip(handEl) {
  if (!handEl) return;
  const cards = [...handEl.children].filter(el => el.classList?.contains('hcard'));
  const n = cards.length;
  if (!n) return;
  const vp = getViewport();
  const dockW = Math.max(240, (handEl.parentElement?.clientWidth || (vp.vw * 0.65)) - 36);
  const cardW = cards[0]?.offsetWidth || Math.min(98, Math.max(60, vp.vh * 0.115));
  const idealOv = n <= 5 ? -8 : n <= 8 ? -18 : -28;
  const fitOv = n > 1 ? Math.floor((dockW - cardW) / (n - 1) - cardW) : 0;
  const ov = n > 1 ? Math.max(-Math.floor(cardW * 0.72), Math.min(idealOv, fitOv)) : 0;
  const maxA = Math.min(11, Math.max(2.5, (n - 1) * 1.45)), mid = (n - 1) / 2;
  cards.forEach((el, i) => {
    const t = mid > 0 ? (i - mid) / mid : 0;
    el.style.setProperty('--fa', (t * maxA).toFixed(2) + 'deg');
    el.style.setProperty('--fy', (t * t * 10).toFixed(1) + 'px');
    el.style.setProperty('--fz', String(10 + i));
    el.style.setProperty('--f-ov', i === 0 ? '0px' : ov + 'px');
  });
}

export function markHandFlying(handEl, flyingSet, uids = []) {
  for (const u of uids) {
    if (u == null) continue;
    flyingSet?.add?.(u);
    const uEsc = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(String(u)) : String(u).replace(/"/g, '\\"');
    const el = handEl?.querySelector('[data-u="' + uEsc + '"]');
    if (el) el.classList.add('is-flying');
  }
  layoutHandStrip(handEl);
}

export function landHandCard(handEl, flyingSet, u) {
  if (u != null) flyingSet?.delete?.(u);
  const uEsc = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(String(u)) : String(u).replace(/"/g, '\\"');
  const live = handEl?.querySelector('[data-u="' + uEsc + '"]');
  if (live) {
    live.classList.remove('is-flying');
    live.style.visibility = '';
  }
  layoutHandStrip(handEl);
}

export function measureHandDock(handEl = null) {
  const vp = getViewport();
  let topSy = 0.82, leftSx = 0.24, rightSx = 0.76, cy = 0.92;
  try {
    const el = handEl || document.getElementById('p-hand') || document.getElementById('hand-dock');
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 4 && r.height > 4) {
        const b = vp.rectInLocal(r);
        topSy = Math.max(0.68, Math.min(0.95, b.top / vp.vh));
        leftSx = Math.max(0.06, Math.min(0.45, b.left / vp.vw));
        rightSx = Math.min(0.94, Math.max(0.55, b.right / vp.vw));
        cy = Math.max(0.76, Math.min(1.02, b.cy / vp.vh));
      }
    }
  } catch {}
  return { topSy, leftSx, rightSx, cy, vw: vp.vw, vh: vp.vh };
}

export function measureHandSlot(u, { idx = 0, total = 1, dock = null, fallbackHFrac = 0.16 } = {}) {
  const vp = getViewport();
  const d = dock || measureHandDock();
  let sx = d.leftSx + (d.rightSx - d.leftSx) * (total > 1 ? idx / (total - 1) : 0.5);
  let sy = d.cy;
  let hFrac = fallbackHFrac;
  let faDeg = 0;
  let matched = false;
  try {
    const uEsc = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(String(u)) : String(u).replace(/"/g, '\\"');
    const cardEl = document.querySelector('#p-hand [data-u="' + uEsc + '"]');
    if (cardEl) {
      const faceEl = cardEl.querySelector('.hcard-face') || cardEl;
      const fr = faceEl.getBoundingClientRect();
      const cr = cardEl.getBoundingClientRect();
      if (fr.width > 4 && fr.height > 4 && cr.height > 4) {
        const fb = vp.rectInLocal(fr);
        const cb = vp.rectInLocal(cr);
        const rawSx = fb.cx / vp.vw;
        const rawSy = fb.cy / vp.vh;
        if (rawSx > 0.01 && rawSx < 0.99 && rawSy > 0.62 && rawSy < 1.15) {
          sx = Math.max(0.04, Math.min(0.96, rawSx));
          sy = Math.max(0.68, Math.min(1.04, rawSy));
          hFrac = Math.max(0.08, Math.min(0.30, cb.h / vp.vh));
          const rawFa = parseFloat(cardEl.style.getPropertyValue('--fa'));
          if (Number.isFinite(rawFa)) faDeg = rawFa;
          matched = true;
        }
      }
    }
  } catch {}
  return {
    sx, sy,
    nx: sx * 2 - 1,
    ny: 1 - sy * 2,
    hFrac,
    faDeg,
    faRad: (-faDeg * Math.PI) / 180,
    matched
  };
}

export function projectCameraFrame(THREE, camera, camCur, dist = 5.35) {
  const posArr = camCur?.pos || [camera.position.x, camera.position.y, camera.position.z];
  const tgtArr = camCur?.tgt || [0, 0, 0];
  const fov = camCur?.fov || camera.fov || 43.5;
  const camP = new THREE.Vector3(posArr[0], posArr[1], posArr[2]);
  const camT = new THREE.Vector3(tgtArr[0], tgtArr[1], tgtArr[2]);
  const fwd = camT.sub(camP).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const vp = getViewport();
  const aspect = (camera && Number.isFinite(camera.aspect) && camera.aspect > 0) ? camera.aspect : (vp.vw / vp.vh);
  const tanHalf = Math.tan((fov * Math.PI) / 360);
  const halfH = tanHalf * dist;
  const halfW = halfH * aspect;
  const basis = new THREE.Matrix4().makeBasis(right, fwd.clone().negate(), up.clone().negate());
  const faceQuat = new THREE.Quaternion().setFromRotationMatrix(basis);
  const at = (nx, ny, zOff = 0) =>
    camP.clone().addScaledVector(fwd, dist - zOff).addScaledVector(right, nx * halfW).addScaledVector(up, ny * halfH);
  const worldToNdcY = wp => {
    const rel = wp.clone().sub(camP);
    const z = Math.max(0.5, rel.dot(fwd));
    return rel.dot(up) / (z * tanHalf);
  };
  return { camP, fwd, right, up, aspect, tanHalf, halfW, halfH, faceQuat, at, worldToNdcY };
}
