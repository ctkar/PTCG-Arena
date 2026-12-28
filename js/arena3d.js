/* PTCG Arena v35 — AAA 3D WebGL Stage (Three.js 0.170.0) + Web Audio + Curved Arc Drag */
const TYPE_HEX = { fire:'#ef4444', psychic:'#a855f7', lightning:'#eab308', grass:'#22c55e', water:'#0ea5e9', colorless:'#94a3b8', supporter:'#dc2626', item:'#2563eb', tool:'#7c3aed', stadium:'#059669' };
const TYPE_DEEP = { fire:'#7f1d1d', psychic:'#4c1d95', lightning:'#713f12', grass:'#14532d', water:'#0c4a6e', colorless:'#334155', supporter:'#450a0a', item:'#172554', tool:'#3b0764', stadium:'#064e3b' };
const TYPE_SYM = { fire:'火', psychic:'超', lightning:'雷', grass:'草', water:'水', colorless:'無' };
const SUB_LBL = { supporter:'支援者', item:'物品', tool:'道具', stadium:'競技場' };

const CW = 1.18, CH = 1.65, CT = 0.028, MAT_W = 13.6, MAT_D = 9.2, MAT_Y = 0.06;
const SLOT_POS = {
  'a-act':{x:0,z:-1.30,s:1.08}, 'a-ben-0':{x:-2.96,z:-3.38,s:.96}, 'a-ben-1':{x:-1.48,z:-3.38,s:.96}, 'a-ben-2':{x:0,z:-3.38,s:.96}, 'a-ben-3':{x:1.48,z:-3.38,s:.96}, 'a-ben-4':{x:2.96,z:-3.38,s:.96},
  'p-act':{x:0,z:1.30,s:1.08},  'p-ben-0':{x:-2.96,z:3.38,s:.96},  'p-ben-1':{x:-1.48,z:3.38,s:.96},  'p-ben-2':{x:0,z:3.38,s:.96},  'p-ben-3':{x:1.48,z:3.38,s:.96},  'p-ben-4':{x:2.96,z:3.38,s:.96}
};
const DECK_POS = { a:{x:4.55,z:-2.55}, p:{x:4.55,z:2.55} };
const DIS_POS  = { a:{x:5.88,z:-2.55}, p:{x:5.88,z:2.55} };
const STA_POS = { x:-3.72, z:0 }, COIN_POS = { x:4.55, z:-0.45 }, GEM_POS = { x:4.55, z:0.65 };
const CAMS = {
  battle:   { pos:[0, 10.7, 11.6], tgt:[0, -0.08, 0.92], fov:42 },
  overview: { pos:[0, 14.9, 3.5],  tgt:[0, 0, 0.45],     fov:42 },
  closeup:  { pos:[3.6, 4.3, 5.6], tgt:[-0.15, 0.25, 0.15], fov:38 }
};

const isPortRot = () => innerWidth < innerHeight && innerWidth <= 950;
const toPt = (x, y) => isPortRot() ? { x: y, y: innerWidth - x } : { x, y };
const safeImgUrl = u => {
  u = String(u || '').trim();
  if (/^https?:\/\//i.test(u) || /^assets\/arts\/[A-Za-z0-9_./-]+\.(webp|png|jpg|jpeg)$/i.test(u)) return u;
  return '';
};
function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

const SFX = {
  ctx: null, muted: (() => { try { return localStorage.getItem('ptcg_mute') === '1'; } catch { return false; } })(),
  unlock() { try { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); } catch {} },
  toggle() { this.muted = !this.muted; try { localStorage.setItem('ptcg_mute', this.muted ? '1' : '0'); } catch {} if (!this.muted) this.play('tap'); return this.muted; },
  tone(f, d, type = 'triangle', g = 0.08, to = null, dl = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const t = this.ctx.currentTime + dl, o = this.ctx.createOscillator(), gn = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + d);
      gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(g, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(gn); gn.connect(this.ctx.destination); o.start(t); o.stop(t + d + 0.02);
    } catch {}
  },
  noise(d, g = 0.06, hp = 900) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const sr = this.ctx.sampleRate, len = Math.floor(sr * d), buf = this.ctx.createBuffer(1, len, sr), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42));
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const fl = this.ctx.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = hp;
      const gn = this.ctx.createGain(); gn.gain.value = g;
      src.connect(fl); fl.connect(gn); gn.connect(this.ctx.destination); src.start(this.ctx.currentTime);
    } catch {}
  },
  play(k) {
    if (this.muted) return; this.unlock();
    if (k === 'tap')  this.tone(520, 0.06, 'sine', 0.05, 680);
    if (k === 'draw') { this.noise(0.11, 0.055, 1600); this.tone(420, 0.09, 'triangle', 0.045, 760); }
    if (k === 'slap') { this.noise(0.09, 0.1, 350); this.tone(175, 0.09, 'triangle', 0.1, 78); }
    if (k === 'en')   { this.tone(520, 0.15, 'sine', 0.08, 880); this.tone(780, 0.2, 'triangle', 0.06, 1170, 0.07); }
    if (k === 'evo')  [392, 523, 659, 784].forEach((n, i) => this.tone(n, 0.2, 'triangle', 0.07, null, i * 0.055));
    if (k === 'hit')  { this.noise(0.18, 0.15, 180); this.tone(140, 0.22, 'sawtooth', 0.11, 42); }
    if (k === 'weak') { this.noise(0.24, 0.18, 160); this.tone(220, 0.28, 'sawtooth', 0.13, 52); this.tone(660, 0.18, 'square', 0.05, 990, 0.04); }
    if (k === 'coin') { this.tone(1680, 0.25, 'sine', 0.08, 2240); this.tone(2520, 0.22, 'triangle', 0.04, 1980, 0.09); }
    if (k === 'turn') { this.tone(440, 0.22, 'triangle', 0.07, 660); this.tone(660, 0.28, 'sine', 0.06, 880, 0.12); }
    if (k === 'cast') { this.tone(480, 0.18, 'sine', 0.065, 960); this.noise(0.12, 0.045, 2200); }
  }
};

export const Arena3D = {
  THREE: null, ready: false, loading: false, active: false,
  enabled: (() => { try { return localStorage.getItem('ptcg_3d') !== '0'; } catch { return true; } })(),
  camKey: 'battle', V: null, E: null, DB: null, S: null,
  _texCache: new Map(), _backTex: null, _slotObjs: {}, _prizeMeshes: { a:[], p:[] },
  _oppHandGroup: null, _particles: [], _anims: [], _dropTgs: new Set(), _holoMats: [],
  _lastTurnFlag: null, _lastFrame: 0, _clock: 0, _raf: null, _shake: 0, _wipeProgress: 1, _wipeColor: '#38bdf8',
  _camCur: { pos:[...CAMS.battle.pos], tgt:[...CAMS.battle.tgt], fov:CAMS.battle.fov },
  _hoverKey: null, _hoverDropKey: null, _coinState: { spinning:false, t0:0, dur:950, heads:true },

  async mount(root, V, E, DB, S) {
    this.V = V; this.E = E; this.DB = DB; this.S = S; window.__A3D__ = this; this.active = true;
    this._ensureHud(root);
    if (!this.enabled) { document.body.classList.remove('ar3d-on'); this._syncHud(E.G); return; }
    if (this.ready) { document.body.classList.add('ar3d-on'); this._onResize(); this.sync(E.G, V, E, DB, S); if (!this._raf) { this._lastFrame = 0; this._loop(); } return; }
    if (this.loading) return;
    this.loading = true;
    try {
      try { this.THREE = await import('three'); } catch { this.THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'); }
      this._buildScene();
      this.ready = true; document.body.classList.add('ar3d-on'); this._onResize(); this.sync(E.G, V, E, DB, S); this._loop();
    } catch (err) {
      console.warn('Arena3D fallback 2D:', err);
      this.fallback2D('裝置暫不支援 3D WebGL，已切換 2D 模式');
    } finally { this.loading = false; }
  },

  fallback2D(msg) {
    this.active = false; document.body.classList.remove('ar3d-on', 'ar3d-drawer-open');
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
    if (msg && this.V?.toast) this.V.toast(msg);
  },
  toggle3D() {
    this.enabled = !this.enabled; try { localStorage.setItem('ptcg_3d', this.enabled ? '1' : '0'); } catch {}
    if (this.enabled) this.mount(document.getElementById('ar-root'), this.V, this.E, this.DB, this.S);
    else { this.fallback2D('已切換為 2D 模式'); this.V?.render?.(); }
  },
  setActive(on) {
    this.active = !!on;
    if (!on) { document.body.classList.remove('ar3d-on', 'ar3d-drawer-open'); this.clearDragArc(); this.hideLens(); if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; } }
    else if (this.enabled && this.ready) { document.body.classList.add('ar3d-on'); this._onResize(); if (!this._raf) { this._lastFrame = 0; this._loop(); } }
  },
  setCamera(k) {
    if (!CAMS[k]) return; this.camKey = k;
    document.querySelectorAll('[data-a3d-cam]').forEach(b => b.classList.toggle('on', b.dataset.a3dCam === k));
    SFX.play('tap');
  },
  setCam(k, autoMs = 0) {
    clearTimeout(this._camTimer); this._camTimer = null;
    this.setCamera(k);
    document.querySelectorAll('[data-cam-btn]').forEach(b => b.classList.toggle('on', b.dataset.camBtn === k));
    if (autoMs > 0 && k !== 'battle') this._camTimer = setTimeout(() => this.setCamera('battle'), autoMs);
  },
  sleep() { this.setActive(false); },
  wake() {},
  init() {},
  setTurn(isOpp) {
    if (!this.ready || !this._ledMat) return;
    const c = isOpp ? '#ef4444' : '#38bdf8';
    this._ledMat.color.set(c); this._ledMat.emissive.set(c);
    this._turnLights?.forEach(l => l.color.set(c));
  },
  burst(x, y, col = '#facc15', n = 14) {
    if (!this.ready || !this.active) return;
    this._setNdc(x, y); this._raycaster.setFromCamera(this._ndc, this.camera);
    const h = this._raycaster.intersectObject(this._matMesh, false)[0];
    const p = h ? h.point : { x: 0, y: 0.4, z: 0 };
    this._spawnParticles(p.x, Math.max(0.35, p.y + 0.25), p.z, col, Math.min(n, 24), 3.8);
  },
  beam(x1, y1, x2, y2, col = '#38bdf8', n = 16) {
    if (!this.ready || !this.active) return;
    this.burst(x2, y2, col, Math.min(n, 16));
  },

  _clearGrp(grp) {
    while (grp.children.length) {
      const ch = grp.children.pop();
      ch.traverse(o => {
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
          if (m.userData?.isHolo) this._holoMats = this._holoMats.filter(x => x !== m);
          if (m.userData?.ownMap && m.map) m.map.dispose();
          if (m.userData?.ownMat !== false) m.dispose();
        });
        if (o.geometry && o.userData?.ownGeo !== false) o.geometry.dispose();
      });
    }
  },

  _ensureHud(root) {
    if (!root) return;
    const _fp = document.getElementById('ar-fps')?.parentElement; if (_fp && _fp.id !== 'ar-root' && !_fp.classList.contains('arena-wrap')) _fp.classList.add('a3d-legacy-hide');
    const mk = (id, tag, cls, fn) => { if (!document.getElementById(id)) { const el = tag === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement(tag); el.id = id; if (cls) el.className = cls; fn?.(el); } };
    mk('ar-3d-host', 'div', '', el => root.prepend(el));
    mk('ar-drag-svg', 'svg', '', el => root.append(el));
    mk('a3d-drawer-mask', 'div', '', el => { el.onclick = () => document.body.classList.remove('ar3d-drawer-open'); root.append(el); });
    mk('a3d-lens', 'div', '', el => root.append(el));
    mk('a3d-hud', 'div', '', hud => {
      hud.innerHTML = `<div class="a3d-top-l"><span class="a3d-pill cyan mono" id="a3d-turn">T0</span><span class="a3d-pill gold mono"><span id="a3d-tm">60s</span><span class="a3d-tm-bar"><i id="a3d-tmb"></i></span></span><span class="a3d-pill mono" id="a3d-prz">獎 6:6</span><span class="a3d-pill mono" id="a3d-ah">敵手 0</span><span class="a3d-pill mono" id="a3d-dk">庫 60</span><button type="button" class="a3d-btn ico" id="a3d-dis-btn">棄牌 0</button></div><div class="a3d-top-r"><div class="a3d-seg"><button type="button" class="a3d-btn on" data-a3d-cam="battle">對戰</button><button type="button" class="a3d-btn" data-a3d-cam="overview">全景</button><button type="button" class="a3d-btn" data-a3d-cam="closeup">特寫</button></div><button type="button" class="a3d-btn ico" id="a3d-sfx">${SFX.muted ? '靜音' : '音效'}</button><button type="button" class="a3d-btn ico" data-a="fs">全屏</button><button type="button" class="a3d-btn ico" id="a3d-mode">2D</button><button type="button" class="a3d-btn ico" id="a3d-drawer-btn">戰術</button></div><div class="a3d-primary-wrap"><button type="button" class="a3d-end-btn" id="a3d-primary-btn">結束回合</button></div>`;
      root.append(hud);
      hud.querySelectorAll('[data-a3d-cam]').forEach(b => b.onclick = () => this.setCamera(b.dataset.a3dCam));
      document.getElementById('a3d-sfx').onclick = e => { e.currentTarget.textContent = SFX.toggle() ? '靜音' : '音效'; };
      document.getElementById('a3d-mode').onclick = () => this.toggle3D();
      document.getElementById('a3d-drawer-btn').onclick = () => { document.body.classList.toggle('ar3d-drawer-open'); SFX.play('tap'); };
      document.getElementById('a3d-dis-btn').onclick = () => document.querySelector('[data-a="disView"][data-v="p"]')?.click();
      document.getElementById('a3d-primary-btn').onclick = () => { const g = this.E?.G; if (!g) return; SFX.unlock(); if (g.ph === 'setup') this.E.confirmSetup(); else if (g.ph === 'main') document.getElementById('btn-end')?.click(); };
    });
    const hand = document.getElementById('p-hand');
    if (hand && !hand.dataset.a3dFx) {
      hand.dataset.a3dFx = '1';
      hand.addEventListener('pointermove', e => { const hc = e.target.closest('.hcard'); if (!hc) return; const r = hc.getBoundingClientRect(); if (r.width) { hc.style.setProperty('--mx', Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)) + '%'); hc.style.setProperty('--my', Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)) + '%'); } });
      hand.addEventListener('pointerover', e => { const hc = e.target.closest('.hcard'); if (hc && innerHeight > 520 && innerWidth >= 900) this.showLens(hc.dataset.cid); });
      hand.addEventListener('pointerout', e => { if (!e.relatedTarget?.closest?.('.hcard')) this.hideLens(); });
      hand.addEventListener('pointerdown', () => { SFX.unlock(); this.hideLens(); });
    }
  },
  showLens(cid) { const ln = document.getElementById('a3d-lens'); if (ln && cid && this.V && this.DB?.[cid]) { ln.innerHTML = this.V.cardDetail(cid, 0, ''); ln.classList.add('open'); } },
  hideLens() { document.getElementById('a3d-lens')?.classList.remove('open'); },
  layoutHand(handEl) {
    if (!handEl || !this.active) return;
    const cards = [...handEl.children], n = cards.length; if (!n) return;
    const ov = n <= 6 ? -8 : n <= 9 ? -22 : Math.max(-42, -(n - 4) * 5.6);
    const maxA = Math.min(15, Math.max(3, (n - 1) * 2.1)), mid = (n - 1) / 2;
    cards.forEach((el, i) => {
      const t = mid > 0 ? (i - mid) / mid : 0;
      el.style.setProperty('--fa', (t * maxA).toFixed(2) + 'deg');
      el.style.setProperty('--fy', (t * t * 15).toFixed(1) + 'px');
      el.style.setProperty('--fz', String(10 + i));
      el.style.setProperty('--f-ov', i === 0 ? '0px' : ov + 'px');
    });
  },
  _syncHud(g) {
    const tEl = document.getElementById('a3d-turn'); if (!tEl || !g) return;
    const isOpp = g.ph === 'opp' || g.ph === 'ai', isMyPromo = (g.mode === 'pvp' && g.pendingPromote === this.E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
    const lbl = g.ph === 'setup' ? '擺陣' : isMyPromo ? '補位' : isOpp ? (g.mode === 'pvp' ? '對手' : '電腦') : g.ph === 'over' ? '結束' : '我方';
    tEl.textContent = `第${g.t}回 · ${lbl}`; tEl.className = 'a3d-pill mono ' + (isOpp && !isMyPromo ? 'red' : g.ph === 'setup' ? 'ok' : 'cyan');
    const tm = document.getElementById('a3d-tm'), tmb = document.getElementById('a3d-tmb');
    if (tm) tm.textContent = (g.tm ?? 60) + 's';
    if (tmb) { tmb.style.transform = `scaleX(${Math.max(0, Math.min(1, (g.tm ?? 60) / 60))})`; tmb.classList.toggle('low', (g.tm ?? 60) <= 12); }
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('a3d-prz', `獎 ${g.p.prz.length}:${g.a.prz.length}`); setT('a3d-ah', `敵手 ${g.a.hand.length}`);
    setT('a3d-dk', `庫 ${g.p.dk.length}`); setT('a3d-dis-btn', `棄牌 ${g.p.dis.length}`);
    const pb = document.getElementById('a3d-primary-btn');
    if (pb) {
      if (g.ph === 'setup') { const mr = g.mode === 'pvp' && g.p.prz.length > 0; pb.textContent = mr ? '已準備・等對手' : '準備完成'; pb.className = 'a3d-end-btn ok'; pb.disabled = !g.p.act || mr; }
      else { pb.textContent = '結束回合'; pb.className = 'a3d-end-btn'; pb.disabled = g.ph !== 'main' || this.E.busy || isMyPromo; }
    }
  },

  _buildScene() {
    const THREE = this.THREE, host = document.getElementById('ar-3d-host'); host.innerHTML = '';
    const rdr = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default', alpha: false });
    rdr.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth <= 900 ? 1.5 : 2));
    rdr.outputColorSpace = THREE.SRGBColorSpace; rdr.toneMapping = THREE.ACESFilmicToneMapping; rdr.toneMappingExposure = 1.15;
    rdr.shadowMap.enabled = true; rdr.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(rdr.domElement); this.renderer = rdr;

    const scene = new THREE.Scene(); scene.background = new THREE.Color('#040917'); scene.fog = new THREE.FogExp2('#050b1d', 0.022); this.scene = scene;
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 85); cam.position.set(...CAMS.battle.pos); cam.lookAt(...CAMS.battle.tgt); this.camera = cam;
    this._pGeo = new THREE.SphereGeometry(0.065, 6, 6);

    scene.add(new THREE.HemisphereLight('#93c5fd', '#0f172a', 1.05));
    const key = new THREE.DirectionalLight('#fff8eb', 1.85); key.position.set(4.5, 16.5, 8.5);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left:-9.5, right:9.5, top:7.5, bottom:-7.5, near:4, far:32 }); key.shadow.bias = -0.0005; scene.add(key);
    const rim = new THREE.DirectionalLight('#60a5fa', 0.85); rim.position.set(-7, 6.5, -10); scene.add(rim);
    const tlL = new THREE.PointLight('#38bdf8', 3.4, 22, 1.4); tlL.position.set(-7.6, 1.8, 0);
    const tlR = new THREE.PointLight('#38bdf8', 3.4, 22, 1.4); tlR.position.set(7.6, 1.8, 0);
    scene.add(tlL, tlR); this._turnLights = [tlL, tlR];

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color:'#060e20', roughness:0.9, metalness:0.15 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.95; scene.add(floor);
    const mp = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) { mp[i * 3] = (Math.random() - .5) * 20; mp[i * 3 + 1] = Math.random() * 5 + .35; mp[i * 3 + 2] = (Math.random() - .5) * 14; }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    this._motes = new THREE.Points(mg, new THREE.PointsMaterial({ color:'#7dd3fc', size:0.08, transparent:true, opacity:0.42, blending:THREE.AdditiveBlending, depthWrite:false }));
    scene.add(this._motes);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(MAT_W + 1.8, 0.92, MAT_D + 1.8), new THREE.MeshStandardMaterial({ color:'#0b1426', roughness:0.52, metalness:0.58 }));
    plinth.position.y = -0.49; plinth.receiveShadow = true; scene.add(plinth);
    const bezelMat = new THREE.MeshStandardMaterial({ color:'#263449', roughness:0.32, metalness:0.84 });
    [[MAT_W + 1, .28, .46, 0, .11, -(MAT_D / 2 + .23)], [MAT_W + 1, .28, .46, 0, .11, MAT_D / 2 + .23], [.46, .28, MAT_D, -(MAT_W / 2 + .23), .11, 0], [.46, .28, MAT_D, MAT_W / 2 + .23, .11, 0]]
      .forEach(([w, h, d, x, y, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bezelMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); });
    const brassMat = new THREE.MeshStandardMaterial({ color:'#d4a33b', roughness:0.26, metalness:0.9 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const c = new THREE.Mesh(new THREE.BoxGeometry(.68, .34, .68), brassMat); c.position.set(sx * (MAT_W / 2 + .24), .14, sz * (MAT_D / 2 + .24)); c.castShadow = true; scene.add(c); });

    this._ledMat = new THREE.MeshStandardMaterial({ color:'#38bdf8', emissive:'#38bdf8', emissiveIntensity:2.2, roughness:0.2 });
    [[MAT_W - .1, .045, .09, 0, .26, -(MAT_D / 2 + .06)], [MAT_W - .1, .045, .09, 0, .26, MAT_D / 2 + .06], [.09, .045, MAT_D - .1, -(MAT_W / 2 + .06), .26, 0], [.09, .045, MAT_D - .1, MAT_W / 2 + .06, .26, 0]]
      .forEach(([w, h, d, x, y, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this._ledMat); l.position.set(x, y, z); scene.add(l); });

    const { map, bump } = this._makePlaymatTextures();
    this._matMesh = new THREE.Mesh(new THREE.PlaneGeometry(MAT_W, MAT_D), new THREE.MeshStandardMaterial({ map, bumpMap:bump, bumpScale:0.018, roughness:0.78, metalness:0.12 }));
    this._matMesh.rotation.x = -Math.PI / 2; this._matMesh.position.y = MAT_Y; this._matMesh.receiveShadow = true; this._matMesh.userData = { role:'mat' }; scene.add(this._matMesh);
    this._wipePlane = new THREE.Mesh(new THREE.PlaneGeometry(MAT_W, 1.35), new THREE.MeshBasicMaterial({ color:'#38bdf8', transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
    this._wipePlane.rotation.x = -Math.PI / 2; this._wipePlane.position.y = MAT_Y + 0.012; scene.add(this._wipePlane);
    this._backTex = this._makeCardBackTex();

    Object.entries(SLOT_POS).forEach(([k, p]) => {
      const w = CW * p.s, h = CH * p.s, fg = new THREE.Group(); fg.position.set(p.x, MAT_Y + 0.012, p.z);
      const gm = new THREE.MeshBasicMaterial({ color:'#facc15', transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }), t = 0.065;
      [[w + t * 2, t, 0, -(h / 2 + t / 2)], [w + t * 2, t, 0, h / 2 + t / 2], [t, h, -(w / 2 + t / 2), 0], [t, h, w / 2 + t / 2, 0]]
        .forEach(([bw, bd, ox, oz]) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), gm); s.rotation.x = -Math.PI / 2; s.position.set(ox, 0, oz); fg.add(s); });
      scene.add(fg);
      const hp = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.22, h + 0.26), new THREE.MeshBasicMaterial({ transparent:true, opacity:0, depthWrite:false }));
      hp.rotation.x = -Math.PI / 2; hp.position.set(p.x, MAT_Y + 0.04, p.z); hp.userData = { slotKey:k, role:'slot' }; scene.add(hp);
      const ug = new THREE.Group(); ug.position.set(p.x, MAT_Y + 0.03, p.z); scene.add(ug);
      this._slotObjs[k] = { key:k, pos:p, w, h, glowMat:gm, hitPlane:hp, unitGrp:ug, uid:null, cid:null, enSig:'', toolId:'', cond:null, abUsed:false, topGrp:null, enGrp:null, hpSprite:null, condGrp:null, spreadSprite:null };
    });

    this._decks = {}; this._discards = {}; this._prizes = {};
    ['a', 'p'].forEach(sd => {
      const dp = DECK_POS[sd], dg = new THREE.Group(); dg.position.set(dp.x, MAT_Y, dp.z);
      const cr = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, 1.3), brassMat); cr.position.y = 0.02; dg.add(cr);
      const sideM = new THREE.MeshStandardMaterial({ color:'#e2e8f0', roughness:0.72 });
      const stack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 1.2), [sideM, sideM, new THREE.MeshStandardMaterial({ map:this._backTex, roughness:0.42, metalness:0.15 }), new THREE.MeshStandardMaterial({ color:'#1e3a8a', roughness:0.6 }), sideM, sideM]);
      stack.position.y = 0.23; stack.castShadow = stack.receiveShadow = true; stack.userData = { role:'deck', side:sd }; dg.add(stack);
      const dLbl = this._makeBadgeSprite('60', '#091326', '#facc15', 0.46); dLbl.position.set(0, 0.62, 0.35); dg.add(dLbl);
      scene.add(dg); this._decks[sd] = { stack, lbl:dLbl };

      const wp = DIS_POS[sd], wg = new THREE.Group(); wg.position.set(wp.x, MAT_Y, wp.z);
      const rimB = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 1.32), new THREE.MeshStandardMaterial({ color:'#1e293b', roughness:0.4, metalness:0.7 })); rimB.position.y = 0.015; wg.add(rimB);
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.18), new THREE.MeshStandardMaterial({ color:'#050914', roughness:0.92 })); wf.rotation.x = -Math.PI / 2; wf.position.y = 0.048; wf.userData = { role:'discard', side:sd }; wg.add(wf);
      const tc = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.18), new THREE.MeshStandardMaterial({ color:'#0f172a', roughness:0.4 })); tc.rotation.x = -Math.PI / 2; tc.position.y = 0.056; tc.visible = false; tc.userData = { role:'discard', side:sd }; wg.add(tc);
      const wl = this._makeBadgeSprite('棄 0', '#091326', '#cbd5e1', 0.56); wl.position.set(0, 0.46, 0.38); wg.add(wl);
      scene.add(wg); this._discards[sd] = { topCard:tc, lbl:wl, topId:'' };

      this._prizeMeshes[sd] = []; const baseZ = sd === 'a' ? -2.45 : 2.45;
      const tray = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.03, 3.16), new THREE.MeshStandardMaterial({ color:'#091326', roughness:0.5, metalness:0.45 }));
      tray.position.set(-5.55, MAT_Y + 0.005, baseZ); scene.add(tray);
      const pGeo = new THREE.BoxGeometry(0.66, 0.024, 0.92), pMats = [sideM, sideM, new THREE.MeshStandardMaterial({ map:this._backTex, roughness:0.38, metalness:0.2 }), sideM, sideM, sideM];
      for (let i = 0; i < 6; i++) {
        const pm = new THREE.Mesh(pGeo, pMats); pm.position.set(-5.55 + ((i % 2) ? 0.4 : -0.4), MAT_Y + 0.035, baseZ + (Math.floor(i / 2) - 1) * 1.01);
        pm.castShadow = pm.receiveShadow = true; scene.add(pm); this._prizeMeshes[sd].push(pm);
      }
      const pl = this._makeBadgeSprite('獎 6', '#091326', '#facc15', 0.48); pl.position.set(-5.55, MAT_Y + 0.45, sd === 'a' ? -0.78 : 4.22);
      scene.add(pl); this._prizes[sd] = pl;
    });

    const sg = new THREE.Group(); sg.position.set(STA_POS.x, MAT_Y, STA_POS.z);
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 0.14, 8), new THREE.MeshStandardMaterial({ color:'#13283d', roughness:0.34, metalness:0.78 })); dais.position.y = 0.07; dais.castShadow = dais.receiveShadow = true; dais.userData = { role:'stadium' }; sg.add(dais);
    const hrm = new THREE.MeshBasicMaterial({ color:'#10b981', transparent:true, opacity:0.55, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, depthWrite:false });
    const hr = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.88, 32), hrm); hr.rotation.x = -Math.PI / 2; hr.position.y = 0.16; sg.add(hr);
    const sh = new THREE.Group(); sh.position.y = 0.16; sg.add(sh);
    const sl = this._makeBadgeSprite('競技場', '#064e3b', '#6ee7b7', 0.56); sl.position.set(0, 0.95, 0.45); sg.add(sl);
    scene.add(sg); this._stadium = { grp:sg, ring:hr, ringMat:hrm, holder:sh, lbl:sl, name:'' };

    const cg = new THREE.Group(); cg.position.set(COIN_POS.x, MAT_Y, COIN_POS.z);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.08, 28), brassMat); dish.position.y = 0.04; dish.userData = { role:'coin' }; cg.add(dish);
    const din = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.09, 28), new THREE.MeshStandardMaterial({ color:'#0b1426', roughness:0.82 })); din.position.y = 0.042; cg.add(din);
    const cm = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.06, 32), [brassMat, new THREE.MeshStandardMaterial({ map:this._makeCoinTex(true), roughness:0.24, metalness:0.86 }), new THREE.MeshStandardMaterial({ map:this._makeCoinTex(false), roughness:0.34, metalness:0.8 })]);
    cm.position.y = 0.12; cm.castShadow = true; cm.userData = { role:'coin' }; cg.add(cm); scene.add(cg); this._coinMesh = cm;

    const gg = new THREE.Group(); gg.position.set(GEM_POS.x, MAT_Y, GEM_POS.z);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.1, 6), brassMat); sock.position.y = 0.05; gg.add(sock);
    const gMat = new THREE.MeshStandardMaterial({ color:'#38bdf8', emissive:'#0284c7', emissiveIntensity:1.4, roughness:0.16, metalness:0.4 });
    const gem = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.14, 6), gMat); gem.position.y = 0.14; gem.castShadow = true; gem.userData = { role:'gem' }; gg.add(gem);
    const gl = this._makeBadgeSprite('結束', '#091326', '#fde047', 0.44); gl.position.set(0, 0.46, 0.12); gg.add(gl);
    scene.add(gg); this._gem = { mat:gMat, lbl:gl };

    this._oppHandGroup = new THREE.Group(); this._oppHandGroup.position.set(0, 0.65, -5.05); scene.add(this._oppHandGroup);
    this._raycaster = new THREE.Raycaster(); this._ndc = new THREE.Vector2();
    this._bindCanvasEvents(rdr.domElement);
    addEventListener('resize', () => this._onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
      else if (!document.hidden && this.active && this.enabled && this.ready && !this._raf) { this._lastFrame = 0; this._loop(); }
    });
  },
  _onResize() {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(320, isPortRot() ? innerHeight : innerWidth), h = Math.max(200, isPortRot() ? innerWidth : innerHeight);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    document.getElementById('ar-drag-svg')?.setAttribute('viewBox', `0 0 ${w} ${h}`);
  },

  _makePlaymatTextures() {
    const THREE = this.THREE, W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.58);
    g.addColorStop(0, '#1e4ea8'); g.addColorStop(0.45, '#133273'); g.addColorStop(0.8, '#0b1e4a'); g.addColorStop(1, '#07132f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(147,197,253,0.055)'; ctx.lineWidth = 1.5;
    for (let y = 0; y < H; y += 36) for (let x = 0; x < W; x += 48) ctx.strokeRect(x + ((y / 36) % 2) * 24, y, 22, 16);
    const lg = ctx.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(250,204,21,0)'); lg.addColorStop(0.5, 'rgba(254,240,138,0.95)'); lg.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, H / 2 - 4, W, 8);
    ctx.save(); ctx.translate(W / 2, H / 2);
    ctx.strokeStyle = 'rgba(250,204,21,0.45)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 155, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(239,68,68,0.16)'; ctx.beginPath(); ctx.arc(0, 0, 145, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(248,250,252,0.12)'; ctx.beginPath(); ctx.arc(0, 0, 145, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(250,204,21,0.22)'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(254,240,138,0.7)'; ctx.lineWidth = 7; ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(250,204,21,0.65)'; ctx.lineWidth = 6; rrect(ctx, 26, 24, W - 52, H - 48, 28); ctx.stroke();
    const wx = x => ((x + MAT_W / 2) / MAT_W) * W, wz = z => ((z + MAT_D / 2) / MAT_D) * H;
    Object.entries(SLOT_POS).forEach(([k, p]) => {
      const act = k.endsWith('-act'), pw = (CW * p.s + 0.08) / MAT_W * W, pd = (CH * p.s + 0.08) / MAT_D * H;
      ctx.fillStyle = 'rgba(6,15,38,0.48)'; rrect(ctx, wx(p.x) - pw / 2, wz(p.z) - pd / 2, pw, pd, 14); ctx.fill();
      ctx.strokeStyle = act ? 'rgba(250,204,21,0.75)' : 'rgba(96,165,250,0.45)'; ctx.lineWidth = 4; rrect(ctx, wx(p.x) - pw / 2, wz(p.z) - pd / 2, pw, pd, 14); ctx.stroke();
      ctx.fillStyle = 'rgba(226,232,240,0.42)'; ctx.font = 'bold 26px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(act ? '戰鬥場' : '備戰', wx(p.x), wz(p.z));
    });
    const bc = document.createElement('canvas'); bc.width = 512; bc.height = 256; const bctx = bc.getContext('2d');
    bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 4500; i++) { const v = 112 + Math.floor(Math.random() * 34); bctx.fillStyle = `rgb(${v},${v},${v})`; bctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const bump = new THREE.CanvasTexture(bc); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(6, 4);
    return { map, bump };
  },
  _makeCardBackTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 358; const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 179, 20, 128, 179, 210); g.addColorStop(0, '#3b82f6'); g.addColorStop(0.55, '#1d4ed8'); g.addColorStop(1, '#102454');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 358);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 10; rrect(ctx, 10, 10, 236, 338, 18); ctx.stroke();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 6; rrect(ctx, 20, 20, 216, 318, 14); ctx.stroke();
    ctx.save(); ctx.translate(128, 179); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.fillRect(-62, -7, 124, 14); ctx.lineWidth = 8; ctx.strokeStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    const t = new this.THREE.CanvasTexture(c); t.colorSpace = this.THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  },
  _makeCoinTex(heads) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(90, 80, 15, 128, 128, 128);
    if (heads) { g.addColorStop(0, '#fef08a'); g.addColorStop(0.55, '#eab308'); g.addColorStop(1, '#92400e'); }
    else       { g.addColorStop(0, '#475569'); g.addColorStop(0.55, '#1e293b'); g.addColorStop(1, '#090d16'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256); ctx.strokeStyle = heads ? '#fef9c3' : '#94a3b8'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(128, 128, 108, 0, Math.PI * 2); ctx.stroke();
    if (heads) {
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(128, 128, 72, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(128, 128, 72, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(56, 120, 144, 16); ctx.beginPath(); ctx.arc(128, 128, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(128, 128, 13, 0, Math.PI * 2); ctx.fill();
    } else { ctx.fillStyle = '#cbd5e1'; ctx.font = '900 44px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('反面', 128, 128); }
    const t = new this.THREE.CanvasTexture(c); t.colorSpace = this.THREE.SRGBColorSpace; return t;
  },
  _drawCardCanvas(ctx, c, img = null, full = false) {
    const W = 512, H = 716; ctx.clearRect(0, 0, W, H); ctx.save(); rrect(ctx, 0, 0, W, H, 28); ctx.clip();
    if (img && full) { ctx.drawImage(img, 0, 0, W, H); ctx.strokeStyle = c.ex ? '#fde047' : 'rgba(255,255,255,0.65)'; ctx.lineWidth = c.ex ? 14 : 8; rrect(ctx, 5, 5, W - 10, H - 10, 24); ctx.stroke(); ctx.restore(); return; }
    const tk = c.cat === 'trainer' ? c.sub : (c.type || 'colorless'), c1 = TYPE_HEX[tk] || '#64748b', c2 = TYPE_DEEP[tk] || '#1e293b';
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, c1); bg.addColorStop(0.55, c2); bg.addColorStop(1, '#091124'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = c.ex ? '#fde047' : '#e2e8f0'; ctx.lineWidth = 18; rrect(ctx, 9, 9, W - 18, H - 18, 22); ctx.stroke();
    ctx.fillStyle = 'rgba(7,16,36,0.72)'; rrect(ctx, 26, 26, W - 52, 66, 12); ctx.fill();
    ctx.fillStyle = c.ex ? '#fef08a' : '#fff'; ctx.font = '900 32px "Noto Sans TC",sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(String(c.n || c.id || '').slice(0, 9), 42, 60);
    if (c.hp) { ctx.fillStyle = '#fde047'; ctx.font = '900 30px "JetBrains Mono",monospace'; ctx.textAlign = 'right'; ctx.fillText(`HP ${c.hp}`, W - 40, 60); }
    ctx.save(); rrect(ctx, 30, 104, W - 60, 330, 16); ctx.clip();
    const ag = ctx.createRadialGradient(W / 2, 250, 20, W / 2, 250, 240); ag.addColorStop(0, 'rgba(255,255,255,0.42)'); ag.addColorStop(0.55, c1); ag.addColorStop(1, c2); ctx.fillStyle = ag; ctx.fillRect(30, 104, W - 60, 330);
    if (img) { const sc = Math.min((W - 60) / img.width, 330 / img.height) * 0.96, dw = img.width * sc, dh = img.height * sc; ctx.drawImage(img, 30 + (W - 60 - dw) / 2, 104 + (330 - dh) / 2, dw, dh); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(W / 2, 269, 92, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '900 72px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(c.cat === 'trainer' ? (SUB_LBL[c.sub] || '訓') : (TYPE_SYM[c.type] || '★'), W / 2, 269); }
    ctx.restore(); ctx.strokeStyle = c.ex ? 'rgba(250,204,21,0.85)' : 'rgba(255,255,255,0.5)'; ctx.lineWidth = 5; rrect(ctx, 30, 104, W - 60, 330, 16); ctx.stroke();
    ctx.fillStyle = 'rgba(7,16,36,0.78)'; rrect(ctx, 28, 452, W - 56, 232, 16); ctx.fill(); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    if (c.atks?.length) {
      let y = 472;
      c.atks.slice(0, 3).forEach(a => {
        ctx.fillStyle = '#fff'; ctx.font = '900 28px "Noto Sans TC",sans-serif'; ctx.fillText(a.n, 48, y);
        ctx.fillStyle = '#fde047'; ctx.textAlign = 'right'; ctx.font = '900 30px "JetBrains Mono",monospace'; ctx.fillText(a.perE && !a.d ? `${a.perE}×` : `${a.d}${a.spread ? '+' + a.spread : ''}`, W - 48, y);
        ctx.textAlign = 'left'; ctx.fillStyle = '#cbd5e1'; ctx.font = '600 18px "Noto Sans TC",sans-serif'; ctx.fillText(String(a.desc || '').slice(0, 22), 48, y + 36); y += 72;
      });
    } else if (c.desc) {
      ctx.fillStyle = '#e2e8f0'; ctx.font = '700 23px "Noto Sans TC",sans-serif';
      for (let i = 0; i < 4; i++) ctx.fillText(String(c.desc).slice(i * 17, (i + 1) * 17), 46, 478 + i * 38);
    }
    ctx.restore();
  },
  _getCardTex(c) {
    if (!c) return this._backTex;
    const cu = this.S?.d?.art?.[c.id], primary = safeImgUrl(cu?.url) || safeImgUrl(c.artUrl), dex = Number(c.dex) > 0 ? Math.floor(Number(c.dex)) : 0;
    const pokeApi = dex ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png` : '';
    const key = `${c.id}|${primary}|${cu?.crop ? 1 : 0}`; if (this._texCache.has(key)) return this._texCache.get(key);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 716; const ctx = cv.getContext('2d');
    this._drawCardCanvas(ctx, c); const tex = new this.THREE.CanvasTexture(cv); tex.colorSpace = this.THREE.SRGBColorSpace; tex.anisotropy = 8; this._texCache.set(key, tex);
    const load = (u, full, fb) => {
      if (!u) return; const img = new Image(); if (/^https?:\/\//i.test(u)) img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
      img.onload = () => { try { this._drawCardCanvas(ctx, c, img, full); tex.needsUpdate = true; } catch { if (fb && fb !== u) load(fb, false, ''); } };
      img.onerror = () => { if (fb && fb !== u) load(fb, false, ''); }; img.src = u;
    };
    const isScan = Boolean(primary && !cu?.crop && (primary.startsWith('assets/') || /pokemon-card|pokemontcg|tcgdex/i.test(primary)));
    if (primary) load(primary, isScan, pokeApi); else if (pokeApi) load(pokeApi, false, '');
    return tex;
  },
  _makeHoloOverlay(w, h) {
    const mat = new this.THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: this.THREE.AdditiveBlending, uniforms: { uTime:{ value:0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float b = sin((vUv.x*7.0+vUv.y*5.0)-uTime*2.1); float s = smoothstep(0.35,0.98,b); vec3 r = 0.5+0.5*cos(6.2831*(vUv.x*1.4+vUv.y*0.9+uTime*0.14+vec3(0.0,0.33,0.67))); gl_FragColor = vec4(r*s*0.52, s*0.30); }'
    });
    mat.userData = { isHolo: true }; this._holoMats.push(mat);
    const m = new this.THREE.Mesh(new this.THREE.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; return m;
  },
  _makeBadgeSprite(text, bg = '#091326', fg = '#facc15', scaleW = 0.9) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 72;
    const mat = new this.THREE.SpriteMaterial({ map: new this.THREE.CanvasTexture(c), transparent: true, depthTest: false });
    mat.userData = { ownMap: true };
    const sp = new this.THREE.Sprite(mat); sp.renderOrder = 20; sp.userData = { c, txt:'', bg:'', fg:'', scaleW };
    this._updateBadgeSprite(sp, text, bg, fg); return sp;
  },
  _updateBadgeSprite(sp, text, bg, fg) {
    if (!sp?.userData || (sp.userData.txt === text && sp.userData.bg === bg && sp.userData.fg === fg)) return;
    sp.userData.txt = text; sp.userData.bg = bg; sp.userData.fg = fg;
    const c = sp.userData.c, ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = bg; rrect(ctx, 10, 8, c.width - 20, c.height - 16, 26); ctx.fill();
    ctx.strokeStyle = fg; ctx.lineWidth = 5; rrect(ctx, 10, 8, c.width - 20, c.height - 16, 26); ctx.stroke();
    ctx.fillStyle = fg; ctx.font = '900 32px "JetBrains Mono","Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, c.width / 2, c.height / 2 + 1);
    sp.material.map.colorSpace = this.THREE.SRGBColorSpace; sp.material.map.needsUpdate = true;
    sp.scale.set(sp.userData.scaleW, sp.userData.scaleW * (72 / 256), 1);
  },
  _makeCardSlab(c, w = CW, h = CH) {
    const THREE = this.THREE, grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, CT, h), new THREE.MeshStandardMaterial({ color: c?.ex ? '#eab308' : '#e2e8f0', roughness: c?.ex ? 0.25 : 0.55, metalness: c?.ex ? 0.85 : 0.3 }));
    body.castShadow = body.receiveShadow = true; grp.add(body);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), new THREE.MeshStandardMaterial({ map: this._getCardTex(c), roughness: c?.ex ? 0.28 : 0.44, metalness: c?.ex ? 0.22 : 0.05 }));
    face.rotation.x = -Math.PI / 2; face.position.y = CT / 2 + 0.002; grp.add(face);
    if (c?.ex) { const holo = this._makeHoloOverlay(w - 0.03, h - 0.03); holo.position.y = CT / 2 + 0.005; grp.add(holo); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), new THREE.MeshStandardMaterial({ map: this._backTex, roughness: 0.46 }));
    back.rotation.x = Math.PI / 2; back.position.y = -CT / 2 - 0.002; grp.add(back);
    return grp;
  },

  sync(g, V, E, DB, S) {
    if (!g) return; this.V = V; this.E = E; this.DB = DB; this.S = S; this._syncHud(g);
    if (!this.ready || !this.active) return;
    const isOpp = g.ph === 'opp' || g.ph === 'ai', isMyPromo = (g.mode === 'pvp' && g.pendingPromote === E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
    const st = g.ph === 'setup' ? 'setup' : (isOpp && !isMyPromo ? 'opp' : 'mine');
    if (this._lastTurnFlag !== null && this._lastTurnFlag !== st) { this._wipeProgress = 0; this._wipeColor = st === 'opp' ? '#ef4444' : st === 'setup' ? '#10b981' : '#38bdf8'; SFX.play('turn'); }
    this._lastTurnFlag = st;
    const colHex = st === 'opp' ? '#ef4444' : st === 'setup' ? '#10b981' : '#38bdf8';
    this._ledMat.color.set(colHex); this._ledMat.emissive.set(colHex);
    this._turnLights.forEach(l => l.color.set(colHex)); this._gem.mat.color.set(colHex); this._gem.mat.emissive.set(colHex);
    this._updateBadgeSprite(this._gem.lbl, g.ph === 'setup' ? '開局' : st === 'opp' ? '對手' : '結束', '#091326', st === 'opp' ? '#fca5a5' : '#fde047');

    ['a', 'p'].forEach(sd => {
      const dk = g[sd].dk.length, dO = this._decks[sd]; dO.stack.visible = dk > 0;
      const th = Math.max(0.03, Math.min(0.46, dk * 0.009 + 0.02)); dO.stack.scale.y = th / 0.42; dO.stack.position.y = 0.02 + th / 2; dO.lbl.position.y = th + 0.25;
      this._updateBadgeSprite(dO.lbl, String(dk), '#091326', '#facc15');
      const dis = g[sd].dis, wO = this._discards[sd]; this._updateBadgeSprite(wO.lbl, `棄 ${dis.length}`, '#091326', dis.length ? '#f8fafc' : '#94a3b8');
      const top = dis[dis.length - 1];
      if (top) { wO.topCard.visible = true; if (wO.topId !== top.id) { wO.topId = top.id; wO.topCard.material.map = this._getCardTex(DB[top.id]); wO.topCard.material.color.set('#fff'); wO.topCard.material.needsUpdate = true; } }
      else { wO.topCard.visible = false; wO.topId = ''; }
      const pLen = g[sd].prz.length; this._prizeMeshes[sd].forEach((pm, i) => { pm.visible = i < pLen; });
      this._updateBadgeSprite(this._prizes[sd], `獎 ${pLen}`, '#091326', '#facc15');
    });

    const sta = this._stadium;
    if (g.sta) {
      if (sta.name !== g.sta) {
        sta.name = g.sta; this._clearGrp(sta.holder);
        const slab = this._makeCardSlab(Object.values(DB).find(x => x.n === g.sta) || { id:'mesagoza', n:g.sta, cat:'trainer', sub:'stadium' }, 0.88, 1.24);
        slab.rotation.x = 0.55; slab.position.set(0, 0.52, -0.06); slab.traverse(o => { o.userData = { ...(o.userData || {}), role:'stadium' }; }); sta.holder.add(slab);
      }
      sta.holder.visible = true; sta.ringMat.color.set(g.q.staU ? '#eab308' : '#10b981'); sta.holder.rotation.y = g.q.staU ? 0.55 : 0;
      this._updateBadgeSprite(sta.lbl, g.sta + (g.q.staU ? ' 已用' : ' 0/1'), g.q.staU ? '#1e293b' : '#064e3b', g.q.staU ? '#facc15' : '#6ee7b7');
    } else { sta.name = ''; sta.holder.visible = false; sta.ringMat.color.set('#475569'); this._updateBadgeSprite(sta.lbl, '競技場', '#091326', '#94a3b8'); }

    const oh = this._oppHandGroup, cnt = g.a.hand.length;
    if (oh.userData.cnt !== cnt) {
      oh.userData.cnt = cnt; this._clearGrp(oh);
      const show = Math.min(cnt, 10);
      for (let i = 0; i < show; i++) {
        const t = show > 1 ? (i - (show - 1) / 2) / ((show - 1) / 2) : 0;
        const m = new this.THREE.Mesh(new this.THREE.BoxGeometry(0.56, 0.78, 0.015), new this.THREE.MeshStandardMaterial({ map:this._backTex, roughness:0.45 }));
        m.position.set(t * Math.min(2.6, show * 0.28), -Math.abs(t) * 0.12, Math.abs(t) * 0.14); m.rotation.set(-0.42, 0, -t * 0.26); oh.add(m);
      }
    }
    Object.keys(SLOT_POS).forEach(k => this._syncSlot(this._slotObjs[k], E.byKey(k), g, V, E, DB));
  },

  _syncSlot(so, m, g, V, E, DB) {
    const THREE = this.THREE;
    if (!m) {
      if (so.uid) { this._clearGrp(so.unitGrp); so.uid = so.cid = null; so.topGrp = so.enGrp = so.hpSprite = so.condGrp = so.spreadSprite = null; so.enSig = so.toolId = ''; so.cond = null; }
      return;
    }
    const c = DB[m.id];
    if (so.uid !== m.u || so.cid !== m.id) {
      this._clearGrp(so.unitGrp); so.uid = m.u; so.cid = m.id;
      so.enGrp = new THREE.Group(); so.unitGrp.add(so.enGrp);
      so.topGrp = this._makeCardSlab(c, so.w, so.h); so.topGrp.userData = { slotKey:so.key, role:'card' }; so.unitGrp.add(so.topGrp);
      so.hpSprite = this._makeBadgeSprite('', '#091326', '#4ade80', so.w * 0.86); so.hpSprite.position.set(0, 0.34, -(so.h / 2) + 0.08); so.unitGrp.add(so.hpSprite);
      so.condGrp = new THREE.Group(); so.unitGrp.add(so.condGrp);
      so.enSig = so.toolId = ''; so.cond = null;
    }
    const enSig = m.en.map(e => e.id).join(','), toolId = m.tool?.id || '';
    if (enSig !== so.enSig || toolId !== so.toolId) {
      so.enSig = enSig; so.toolId = toolId; this._clearGrp(so.enGrp);
      const n = m.en.length, ls = 0.028;
      m.en.forEach((eo, i) => {
        const col = TYPE_HEX[(DB[eo.id] || {}).type || 'colorless'] || '#cbd5e1';
        const slab = new THREE.Mesh(new THREE.BoxGeometry(so.w * 0.94, 0.02, so.h * 0.94), new THREE.MeshStandardMaterial({ color:col, emissive:col, emissiveIntensity:0.22, roughness:0.34, metalness:0.38 }));
        const fanX = n <= 3 ? 0 : (i - (n - 1) / 2) * Math.min(0.24, 0.72 / n);
        slab.position.set(fanX, (n - i - 1) * ls, -0.20 - i * 0.095); slab.castShadow = true; so.enGrp.add(slab);
      });
      if (toolId && DB[toolId]) {
        const ts = new THREE.Mesh(new THREE.BoxGeometry(so.w * 0.96, 0.022, so.h * 0.30), new THREE.MeshStandardMaterial({ color:'#7c3aed', emissive:'#6d28d9', emissiveIntensity:0.35, roughness:0.3, metalness:0.55 }));
        ts.position.set(0, Math.max(0, n) * ls - 0.015, so.h * 0.42); so.enGrp.add(ts);
        const tb = this._makeBadgeSprite(DB[toolId].n.slice(0, 6), '#4c1d95', '#f3e8ff', so.w * 0.72); tb.position.set(0, Math.max(0, n) * ls + 0.09, so.h * 0.54); so.enGrp.add(tb);
      }
      const ly = Math.max(0, n) * ls + (toolId ? 0.02 : 0); so.topGrp.position.y = ly + CT / 2; so.hpSprite.position.y = ly + 0.24;
    }
    const mx = E.mHp(m), rem = Math.max(0, mx - m.dmg), pct = rem / Math.max(1, mx), canAb = so.key.startsWith('p-') && E.canUseAbility(so.key);
    this._updateBadgeSprite(so.hpSprite, `${canAb ? '★' : ''}${rem}/${mx}${m.en.length ? ' ⚡' + m.en.length : ''}`, canAb ? '#4c1d95' : '#091326', pct <= 0.25 ? '#fda4af' : pct <= 0.55 ? '#fde047' : '#6ee7b7');
    if (so.cond !== m.cond) {
      so.cond = m.cond; this._clearGrp(so.condGrp);
      if (m.cond === 'paralyzed') { const r = new THREE.Mesh(new THREE.TorusGeometry(so.w * 0.58, 0.032, 8, 24), new THREE.MeshBasicMaterial({ color:'#facc15', transparent:true, opacity:0.9 })); r.rotation.x = Math.PI / 2; r.position.y = 0.24; so.condGrp.add(r); }
      else if (m.cond === 'poisoned') for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(this._pGeo, new THREE.MeshStandardMaterial({ color:'#a855f7', emissive:'#9333ea', emissiveIntensity:0.9 })); b.userData = { ownGeo:false, phase:i * 1.1, rx:(Math.random() - .5) * .7, rz:(Math.random() - .5) * .9 }; so.condGrp.add(b); }
      else if (m.cond === 'burned') { const b = this._makeBadgeSprite('🔥 灼傷', '#7c2d12', '#fed7aa', 0.68); b.position.set(0, 0.56, 0); so.condGrp.add(b); }
      else if (m.cond === 'asleep') { const b = this._makeBadgeSprite('Zzz 睡眠', '#1e3a8a', '#bae6fd', 0.74); b.position.set(0, 0.58, 0); so.condGrp.add(b); }
    }
    const bs = V.boardSel;
    if (bs?.kind === 'spread' && so.key.startsWith('a-ben-')) {
      const bi = +so.key.split('-')[2], val = bs.al[bi] || 0;
      if (val > 0) {
        if (!so.spreadSprite) { so.spreadSprite = this._makeBadgeSprite('', '#be123c', '#fff', 0.66); so.spreadSprite.position.set(0, 0.62, 0.08); so.unitGrp.add(so.spreadSprite); }
        this._updateBadgeSprite(so.spreadSprite, `-${val}`, val >= bs.caps[bi] ? '#ca8a04' : '#be123c', '#fff'); so.spreadSprite.visible = true;
      } else if (so.spreadSprite) so.spreadSprite.visible = false;
    } else if (so.spreadSprite) so.spreadSprite.visible = false;
    so.abUsed = Boolean(m.abUsed);
  },

  _setNdc(cx, cy) {
    const pt = toPt(cx, cy), w = isPortRot() ? innerHeight : innerWidth, h = isPortRot() ? innerWidth : innerHeight;
    this._ndc.set((pt.x / w) * 2 - 1, -(pt.y / h) * 2 + 1);
  },
  _pick(cx, cy) {
    if (!this.ready) return []; this._setNdc(cx, cy); this._raycaster.setFromCamera(this._ndc, this.camera);
    return this._raycaster.intersectObjects([...Object.values(this._slotObjs).map(s => s.hitPlane), this._stadium.grp, this._coinMesh, this._decks.a.stack, this._decks.p.stack, this._discards.a.topCard, this._discards.p.topCard, ...this._stadium.grp.children, this._matMesh], true);
  },
  _bindCanvasEvents(cv) {
    let downPt = null, downSlot = null, dragging = false;
    cv.addEventListener('pointerdown', ev => {
      if (!this.active || ev.button > 0) return; SFX.unlock();
      const hits = this._raycastAll(ev.clientX, ev.clientY); downPt = toPt(ev.clientX, ev.clientY); downSlot = null; dragging = false;
      const sk = hits[0]?.object?.userData?.slotKey; if (sk && this.E?.byKey(sk)) downSlot = sk;
    });
    cv.addEventListener('pointermove', ev => {
      if (!this.active) return; const pt = toPt(ev.clientX, ev.clientY);
      if (downSlot && downPt) {
        const g = this.E?.G, isMyPromo = g && ((g.mode === 'pvp' && g.pendingPromote === this.E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p'));
        const inSet = g && g.ph === 'setup' && !(g.mode === 'pvp' && g.p.prz.length > 0);
        const canD = downSlot.startsWith('p-') && !this.V?.boardSel && (inSet || (downSlot.startsWith('p-ben-') && (isMyPromo || Boolean(this.V?.swapMode) || this.E.canRetreatNow())));
        if (!dragging && canD && Math.hypot(pt.x - downPt.x, pt.y - downPt.y) > 10) {
          dragging = true; this.setDropTargets(inSet ? ['p-act','p-ben-0','p-ben-1','p-ben-2','p-ben-3','p-ben-4'].filter(k => k !== downSlot) : ['p-act']);
        }
        if (dragging) { this.drawDragArc(downPt.x, downPt.y, pt.x, pt.y, this.hitDrop(ev.clientX, ev.clientY, [...this._dropTgs])); return; }
      }
      const ud = this._raycastAll(ev.clientX, ev.clientY)[0]?.object?.userData;
      this._hoverKey = ud?.slotKey || null;
      cv.style.cursor = (this._hoverKey || ['stadium','coin','gem','discard'].includes(ud?.role)) ? 'pointer' : 'default';
    });
    const end = ev => {
      if (dragging && downSlot) {
        const from = downSlot, hk = this.hitDrop(ev.clientX, ev.clientY, [...this._dropTgs]);
        this.clearDragArc(); this.setDropTargets([]); dragging = false; downSlot = null; downPt = null;
        if (hk) {
          const g = this.E.G, inSet = g.ph === 'setup' && !(g.mode === 'pvp' && g.p.prz.length > 0);
          if (inSet) this.E.moveSetupSlot(from, hk); else if (from.startsWith('p-ben-') && hk === 'p-act') this.E.swapBenchToActive(+from.split('-')[2]);
          SFX.play('slap');
        }
        return;
      }
      if (!downPt) return; const pt = toPt(ev.clientX, ev.clientY), mv = Math.hypot(pt.x - downPt.x, pt.y - downPt.y); downPt = null; downSlot = null;
      if (mv > 10) return;
      const ud = this._raycastAll(ev.clientX, ev.clientY)[0]?.object?.userData; if (!ud) return;
      if (ud.role === 'stadium') document.querySelector('[data-a="sta"]')?.click();
      else if (ud.role === 'coin') this.fxCoin(Math.random() < 0.5);
      else if (ud.role === 'gem') document.getElementById('a3d-primary-btn')?.click();
      else if (ud.role === 'discard') document.querySelector(`[data-a="disView"][data-v="${ud.side}"]`)?.click();
      else if (ud.role === 'deck') this.V?.toast?.(`${ud.side === 'p' ? '我方' : '對手'}牌庫剩餘 ${this.E?.G?.[ud.side]?.dk?.length ?? 0} 張`);
      else if (ud.slotKey) { this.V?.slotEl(ud.slotKey)?.click(); SFX.play('tap'); }
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  },
  _raycastAll(cx, cy) {
    if (!this.ready) return []; this._setNdc(cx, cy); this._raycaster.setFromCamera(this._ndc, this.camera);
    const list = [...Object.values(this._slotObjs).map(s => s.hitPlane), this._stadium.grp, this._coinMesh, this._decks.a.stack, this._decks.p.stack, this._discards.a.topCard, this._discards.p.topCard, this._matMesh];
    this.scene.traverse(o => { if (o.userData?.role === 'gem') list.push(o); });
    return this._raycaster.intersectObjects(list, true);
  },
  setDropTargets(tgs) { this._dropTgs = new Set(tgs || []); },
  hitDrop(cx, cy, tgs) {
    if (!this.ready || !tgs?.length) return null; this._setNdc(cx, cy); this._raycaster.setFromCamera(this._ndc, this.camera);
    const slots = Object.values(this._slotObjs).filter(s => tgs.includes(s.key)).map(s => s.hitPlane);
    if (slots.length) { const sh = this._raycaster.intersectObjects(slots, false); if (sh.length) return sh[0].object.userData.slotKey; }
    if (tgs.includes('CAST') && this._raycaster.intersectObject(this._matMesh, false).length) return 'CAST';
    return null;
  },
  drawDragArc(sx, sy, tx, ty, hitKey) {
    const svg = document.getElementById('ar-drag-svg'); if (!svg) return;
    const isHit = Boolean(hitKey), col = isHit ? '#fde047' : '#38bdf8', mx = (sx + tx) / 2, my = Math.min(sy, ty) - Math.max(60, Math.abs(tx - sx) * 0.22);
    svg.innerHTML = `<path d="M${sx},${sy} Q${mx},${my} ${tx},${ty}" fill="none" stroke="${col}" stroke-width="${isHit ? 6 : 4}" stroke-dasharray="12 8" stroke-linecap="round"/><circle cx="${tx}" cy="${ty}" r="${isHit ? 20 : 12}" fill="none" stroke="${col}" stroke-width="${isHit ? 4 : 2.5}"/><circle cx="${tx}" cy="${ty}" r="${isHit ? 7 : 4}" fill="${col}"/>`;
    this._hoverDropKey = hitKey;
  },
  clearDragArc() { const svg = document.getElementById('ar-drag-svg'); if (svg) svg.innerHTML = ''; this._hoverDropKey = null; },

  _spawnParticles(x, y, z, col = '#facc15', n = 20, sp = 4.2) {
    if (!this.ready) return;
    for (let i = 0; i < n; i++) {
      const m = new this.THREE.Mesh(this._pGeo, new this.THREE.MeshBasicMaterial({ color:col, transparent:true, blending:this.THREE.AdditiveBlending, depthWrite:false }));
      m.position.set(x, y, z); const a = Math.random() * Math.PI * 2, el = Math.random() * 0.8 + 0.25, v = sp * (0.4 + Math.random() * 0.8);
      this.scene.add(m); this._particles.push({ m, vx:Math.cos(a)*Math.cos(el)*v, vy:Math.sin(el)*v+1.2, vz:Math.sin(a)*Math.cos(el)*v, life:0, max:0.45+Math.random()*0.32 });
    }
  },
  _spawnRing(x, y, z, col = '#facc15', maxS = 2.6) {
    if (!this.ready) return;
    const r = new this.THREE.Mesh(new this.THREE.RingGeometry(0.24, 0.36, 32), new this.THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:0.95, blending:this.THREE.AdditiveBlending, side:this.THREE.DoubleSide, depthWrite:false }));
    r.rotation.x = -Math.PI / 2; r.position.set(x, y, z); this.scene.add(r);
    this._anims.push({ t:0, dur:0.46, update:u => { r.scale.setScalar(1 + u * maxS); r.material.opacity = (1 - u) * 0.9; }, done:() => { this.scene.remove(r); r.geometry.dispose(); r.material.dispose(); } });
  },
  fxPop(k, txt, col = '#fda4af') {
    const p = SLOT_POS[k]; if (!this.ready || !p) return;
    const sp = this._makeBadgeSprite(txt, '#091326', col, 0.92); sp.position.set(p.x, MAT_Y + 0.85, p.z); this.scene.add(sp);
    this._anims.push({ t:0, dur:0.95, update:u => { sp.position.y = MAT_Y + 0.85 + u * 1.15; sp.material.opacity = u < 0.7 ? 1 : (1 - (u - 0.7) / 0.3); }, done:() => { this.scene.remove(sp); sp.material.map.dispose(); sp.material.dispose(); } });
  },
  fxAttack(aK, dK, txt, wk = 0) {
    const ao = this._slotObjs[aK], doO = this._slotObjs[dK]; if (!this.ready || !ao || !doO) return Promise.resolve();
    const dz = doO.pos.z - ao.pos.z; SFX.play(wk ? 'weak' : 'hit');
    return new Promise(res => {
      let struck = false;
      this._anims.push({ t:0, dur:0.52, update:u => {
        if (u < 0.38) { const p = u / 0.38; ao.unitGrp.position.set(ao.pos.x, MAT_Y + 0.03 + Math.sin(p * Math.PI) * 0.78, ao.pos.z + p * dz * 0.55); ao.unitGrp.rotation.x = -Math.sign(dz) * p * 0.25; }
        else {
          if (!struck) { struck = true; this._shake = wk ? 0.34 : 0.22; this._spawnParticles(doO.pos.x, 0.45, doO.pos.z, wk ? '#facc15' : '#fb923c', wk ? 30 : 20, 5); this._spawnRing(doO.pos.x, MAT_Y + 0.14, doO.pos.z, wk ? '#fde047' : '#f97316', 3.4); this.fxPop(dK, txt, wk ? '#fde047' : '#fda4af'); }
          const r = (u - 0.38) / 0.62; ao.unitGrp.position.set(ao.pos.x, MAT_Y + 0.03, ao.pos.z + (1 - r) * dz * 0.55); ao.unitGrp.rotation.x = -Math.sign(dz) * (1 - r) * 0.25; doO.unitGrp.position.x = doO.pos.x + Math.sin(r * 36) * (1 - r) * 0.24;
        }
      }, done:() => { ao.unitGrp.position.set(ao.pos.x, MAT_Y + 0.03, ao.pos.z); ao.unitGrp.rotation.x = 0; doO.unitGrp.position.x = doO.pos.x; res(); } });
    });
  },
  fxEnergy(pt, k, type) {
    const so = this._slotObjs[k]; if (!this.ready || !so) return Promise.resolve();
    const col = TYPE_HEX[type] || '#38bdf8'; SFX.play('en');
    const orb = new this.THREE.Mesh(new this.THREE.SphereGeometry(0.18, 16, 16), new this.THREE.MeshBasicMaterial({ color:col }));
    const sx = so.pos.x * 0.35, sy = 1.9, sz = k.startsWith('p-') ? 4.9 : -4.9; this.scene.add(orb);
    return new Promise(res => {
      this._anims.push({ t:0, dur:0.44, update:u => { const e = 1 - Math.pow(1 - u, 2.2); orb.position.set(sx + (so.pos.x - sx) * e + Math.sin(u * Math.PI * 2) * 0.35 * (1 - u), sy + (0.45 - sy) * e + Math.sin(u * Math.PI) * 1.15, sz + (so.pos.z - sz) * e); orb.scale.setScalar(1.2 - e * 0.45); },
        done:() => { this.scene.remove(orb); orb.geometry.dispose(); orb.material.dispose(); this._spawnParticles(so.pos.x, 0.35, so.pos.z, col, 16, 3.4); this._spawnRing(so.pos.x, MAT_Y + 0.12, so.pos.z, col, 2.2); res(); } });
    });
  },
  fxCast(c) {
    if (!this.ready) return; SFX.play('cast');
    const slab = this._makeCardSlab(c, 1.32, 1.85); slab.position.set(0, 1.85, 0.6); slab.rotation.x = 0.65; this.scene.add(slab);
    this._spawnRing(0, MAT_Y + 0.12, 0.2, '#fde047', 4);
    this._anims.push({ t:0, dur:0.72, update:u => { slab.position.y = 1.85 + Math.sin(u * Math.PI) * 0.75; slab.rotation.y = u * 0.35; slab.scale.setScalar(u < 0.7 ? 1 + u * 0.22 : 1.15 * (1 - (u - 0.7) / 0.3)); }, done:() => { this.scene.remove(slab); this._spawnParticles(0, 2, 0.4, '#fde047', 14, 3.6); } });
  },
  fxEvo(k, evoCard, candyCard = null) {
    const so = this._slotObjs[k]; if (!this.ready || !so) return Promise.resolve();
    SFX.play('evo'); this._spawnRing(so.pos.x, MAT_Y + 0.14, so.pos.z, candyCard ? '#c084fc' : '#fde047', 3);
    this._spawnParticles(so.pos.x, 0.5, so.pos.z, candyCard ? '#c084fc' : '#fde047', 22, 4.4);
    const slab = this._makeCardSlab(evoCard, so.w, so.h); this.scene.add(slab);
    return new Promise(res => { this._anims.push({ t:0, dur:candyCard ? 0.36 : 0.28, update:u => { slab.position.set(so.pos.x, 2.1 * (1 - u) + MAT_Y + 0.14, so.pos.z); slab.rotation.z = (1 - u) * 0.15; }, done:() => { this.scene.remove(slab); res(); } }); });
  },
  fxDraw(count = 1, side = 'p') {
    if (!this.ready) return; const dp = DECK_POS[side];
    for (let i = 0; i < Math.min(count, 7); i++) setTimeout(() => {
      SFX.play('draw'); const m = new this.THREE.Mesh(new this.THREE.BoxGeometry(0.76, 0.02, 1.06), new this.THREE.MeshStandardMaterial({ map:this._backTex }));
      m.position.set(dp.x, MAT_Y + 0.45, dp.z); this.scene.add(m);
      this._anims.push({ t:0, dur:0.48, update:u => { const e = 1 - Math.pow(1 - u, 2.2); m.position.set(dp.x + (0 - dp.x) * e, MAT_Y + 0.45 + Math.sin(u * Math.PI) * 1.9, dp.z + ((side === 'p' ? 5.2 : -5.2) - dp.z) * e); m.rotation.set(e * 0.7, 0, Math.sin(u * Math.PI) * 0.35); }, done:() => { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } });
    }, i * 85);
  },
  fxPrize(idxs = [], side = 'p') {
    if (!this.ready) return;
    idxs.forEach((idx, i) => setTimeout(() => {
      SFX.play('en'); const pm = this._prizeMeshes[side]?.[idx], sx = pm ? pm.position.x : -5.55, sz = pm ? pm.position.z : 2.45;
      this._spawnParticles(sx, 0.35, sz, '#fde047', 14, 3.6);
      const m = new this.THREE.Mesh(new this.THREE.BoxGeometry(0.76, 0.02, 1.06), new this.THREE.MeshStandardMaterial({ map:this._backTex })); m.position.set(sx, 0.3, sz); this.scene.add(m);
      this._anims.push({ t:0, dur:0.65, update:u => { m.position.set(sx + (0 - sx) * u, 0.3 + Math.sin(u * Math.PI) * 2.2, sz + (5.2 - sz) * u); m.rotation.y = u * Math.PI * 2; }, done:() => { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } });
    }, i * 110));
  },
  fxCoin(heads = true) {
    if (!this.ready || !this._coinMesh) return; SFX.play('coin');
    this._coinState = { spinning:true, t0:performance.now(), dur:960, heads }; this._spawnRing(COIN_POS.x, MAT_Y + 0.14, COIN_POS.z, '#fde047', 1.8);
  },

  _loop() {
    if (!this.active || !this.ready) return;
    const now = performance.now(), dt = Math.min(0.05, this._lastFrame ? (now - this._lastFrame) / 1000 : 0.016);
    this._lastFrame = now; this._clock += dt;
    this._holoMats.forEach(m => { m.uniforms.uTime.value = this._clock; });
    if (this._stadium?.ring) this._stadium.ring.rotation.z = this._clock * 0.7;
    if (this._motes) this._motes.rotation.y = this._clock * 0.03;
    if (this._wipeProgress < 1) { this._wipeProgress = Math.min(1, this._wipeProgress + dt * 1.45); this._wipePlane.material.color.set(this._wipeColor); this._wipePlane.material.opacity = Math.sin(this._wipeProgress * Math.PI) * 0.48; this._wipePlane.position.z = MAT_D / 2 - this._wipeProgress * MAT_D; }
    else this._wipePlane.material.opacity = 0;
    if (this._coinState.spinning) {
      const u = Math.min(1, (now - this._coinState.t0) / this._coinState.dur);
      this._coinMesh.position.y = 0.12 + Math.sin(u * Math.PI) * 2.35; this._coinMesh.rotation.x = (this._coinState.heads ? 6 : 7) * Math.PI * (1 - Math.pow(1 - u, 2.2));
      if (u >= 1) { this._coinState.spinning = false; this._coinMesh.position.y = 0.12; this._coinMesh.rotation.x = this._coinState.heads ? 0 : Math.PI; }
    }
    const pulse = 0.55 + Math.sin(this._clock * 5.2) * 0.35, bs = this.V?.boardSel;
    Object.values(this._slotObjs).forEach(so => {
      if (this._hoverDropKey === so.key) { so.glowMat.color.set('#fff'); so.glowMat.opacity = 0.96; }
      else if (this._dropTgs.has(so.key)) { so.glowMat.color.set('#facc15'); so.glowMat.opacity = pulse; }
      else if ((bs?.kind === 'pick' && bs.keys?.has?.(so.key)) || (bs?.kind === 'spread' && so.key.startsWith('a-ben-') && this.E?.byKey(so.key))) { so.glowMat.color.set('#38bdf8'); so.glowMat.opacity = pulse; }
      else if (this._hoverKey === so.key && so.uid) { so.glowMat.color.set('#fde047'); so.glowMat.opacity = 0.55; }
      else so.glowMat.opacity = 0;
      if (so.topGrp) so.topGrp.rotation.y += ((so.abUsed ? -0.45 : 0) - so.topGrp.rotation.y) * Math.min(1, dt * 8);
      if (so.cond === 'poisoned' && so.condGrp) so.condGrp.children.forEach(b => { const p = (this._clock * 0.9 + b.userData.phase) % 1; b.position.set(b.userData.rx, 0.14 + p * 0.92, b.userData.rz); b.scale.setScalar(0.5 + Math.sin(p * Math.PI) * 0.7); });
    });
    for (let i = this._anims.length - 1; i >= 0; i--) { const a = this._anims[i]; a.t += dt; a.update(Math.min(1, a.t / a.dur)); if (a.t >= a.dur) { a.done?.(); this._anims.splice(i, 1); } }
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i]; p.life += dt; p.vy -= 8.8 * dt;
      p.m.position.set(p.m.position.x + p.vx * dt, p.m.position.y + p.vy * dt, p.m.position.z + p.vz * dt);
      const u = p.life / p.max; p.m.material.opacity = Math.max(0, 1 - u); p.m.scale.setScalar(Math.max(0.05, 1 - u * 0.75));
      if (u >= 1) { this.scene.remove(p.m); p.m.material.dispose(); this._particles.splice(i, 1); }
    }
    const tg = CAMS[this.camKey] || CAMS.battle, lr = Math.min(1, dt * 6.5);
    for (let i = 0; i < 3; i++) { this._camCur.pos[i] += (tg.pos[i] - this._camCur.pos[i]) * lr; this._camCur.tgt[i] += (tg.tgt[i] - this._camCur.tgt[i]) * lr; }
    this._camCur.fov += (tg.fov - this._camCur.fov) * lr;
    const sx = this._shake > 0.005 ? (Math.random() - 0.5) * this._shake : 0, sy = this._shake > 0.005 ? (Math.random() - 0.5) * this._shake : 0; this._shake *= Math.pow(0.04, dt);
    this.camera.position.set(this._camCur.pos[0] + Math.sin(this._clock * 0.55) * 0.08 + sx, this._camCur.pos[1] + sy, this._camCur.pos[2]);
    this.camera.lookAt(this._camCur.tgt[0], this._camCur.tgt[1], this._camCur.tgt[2]);
    if (Math.abs(this.camera.fov - this._camCur.fov) > 0.05) { this.camera.fov = this._camCur.fov; this.camera.updateProjectionMatrix(); }
    this.renderer.render(this.scene, this.camera);
    this._raf = requestAnimationFrame(() => this._loop());
  }
};