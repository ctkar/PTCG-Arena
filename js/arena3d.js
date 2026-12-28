/* Low-heat Hybrid 3D Arena Layer (Three.js r128, 0fps idle sleep, zero post-processing) */
export const Arena3D = {
  active: false,
  mode: 'battle',
  _host: null,
  _canvas: null,
  _renderer: null,
  _scene: null,
  _cam: null,
  _mat: null,
  _pts: null,
  _pPos: null,
  _pCol: null,
  _pData: [],
  _rings: [],
  _raf: 0,
  _lastTs: 0,
  _curPos: null,
  _tgtPos: null,
  _curLook: null,
  _tgtLook: null,
  _wave: 1,
  _isOpp: false,
  _retries: 0,
  _camTimer: null,
  _boundVis: false,
  _ro: null,
  _ray: null,
  _plane: null,

  PRESETS: {
    battle:   { pos: [0, 14.2, 11.2], look: [0, 0, 0.35] },
    overview: { pos: [0, 22.0, 2.2],  look: [0, 0, 0.0] },
    closeup:  { pos: [5.4, 8.6, 8.8], look: [-0.35, 0, -0.25] }
  },

  init(hostEl) {
    if (!hostEl) return;
    this._host = hostEl;
    if (!hostEl.dataset.cam) hostEl.dataset.cam = this.mode;
    if (!this._boundVis) {
      this._boundVis = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.sleep();
        else if (this.active && document.getElementById('v-battle')?.classList.contains('on')) this._wake();
      });
    }
    if (this._renderer) { this.resize(); this._renderOnce(); return; }
    let cv = hostEl.querySelector('#ar3d');
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'ar3d';
      hostEl.prepend(cv);
    }
    this._canvas = cv;
    const T = window.THREE;
    if (!T) {
      if (this._retries++ < 18) setTimeout(() => this.init(hostEl), 250);
      return;
    }
    try {
      const r = new T.WebGLRenderer({ canvas: cv, alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      r.setClearColor(0x0b1736, 1);
      cv.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        this.active = false;
        document.body.classList.remove('has-3d');
        this.sleep();
      });
      this._renderer = r;
      this._scene = new T.Scene();
      this._cam = new T.PerspectiveCamera(44, 16 / 9, 0.5, 90);
      this._curPos = new T.Vector3(...this.PRESETS[this.mode].pos);
      this._tgtPos = this._curPos.clone();
      this._curLook = new T.Vector3(...this.PRESETS[this.mode].look);
      this._tgtLook = this._curLook.clone();
      this._cam.position.copy(this._curPos);
      this._cam.lookAt(this._curLook);
      this._ray = new T.Raycaster();
      this._plane = new T.Plane(new T.Vector3(0, 1, 0), 0);

      this._mat = new T.ShaderMaterial({
        uniforms: {
          uFrom: { value: 0 },
          uTo: { value: 0 },
          uWave: { value: 1 },
          uR: { value: 10.6 }
        },
        vertexShader: `
          varying vec2 vW;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uFrom;
          uniform float uTo;
          uniform float uWave;
          uniform float uR;
          varying vec2 vW;
          void main() {
            float d = length(vW);
            float front = uWave * 24.0;
            float w = smoothstep(front + 0.9, front - 0.9, d);
            float mixV = mix(uFrom, uTo, w);
            float edge = (1.0 - smoothstep(0.0, 0.85, abs(d - front))) * step(uWave, 0.995) * step(0.005, uWave);
            vec3 bOut = vec3(0.035, 0.085, 0.22);
            vec3 bIn  = vec3(0.11, 0.30, 0.78);
            vec3 rOut = vec3(0.15, 0.025, 0.045);
            vec3 rIn  = vec3(0.62, 0.10, 0.13);
            float matMask = 1.0 - smoothstep(uR - 0.08, uR + 0.08, d);
            float grad = 1.0 - clamp(d / uR, 0.0, 1.0);
            vec3 colB = mix(bOut, mix(bIn * 0.65, bIn * 1.18, grad), matMask);
            vec3 colR = mix(rOut, mix(rIn * 0.68, rIn * 1.18, grad), matMask);
            vec3 col = mix(colB, colR, mixV);
            vec2 g = abs(fract(vW * 0.45 - 0.5) - 0.5);
            float gl = (1.0 - smoothstep(0.0, 0.035, min(g.x, g.y))) * matMask * 0.16;
            col += vec3(0.75, 0.88, 1.0) * gl;
            float lineM = (1.0 - smoothstep(0.04, 0.10, abs(vW.y))) * matMask;
            float ballOuter = 1.0 - smoothstep(1.92, 2.04, d);
            float ballInner = 1.0 - smoothstep(0.55, 0.64, d);
            float ballRing = smoothstep(1.80, 1.88, d) * (1.0 - smoothstep(1.96, 2.06, d));
            float ballCoreRing = smoothstep(0.50, 0.58, d) * (1.0 - smoothstep(0.66, 0.76, d));
            if (ballOuter > 0.01) {
              vec3 pb = vW.y < 0.0 ? mix(col, vec3(0.95, 0.25, 0.28), 0.26) : mix(col, vec3(0.92, 0.96, 1.0), 0.18);
              col = mix(col, pb, ballOuter * (1.0 - ballInner));
            }
            col = mix(col, mix(vec3(0.45, 0.78, 1.0), vec3(0.98, 0.42, 0.42), mixV), ballRing * 0.8);
            col = mix(col, vec3(0.98, 0.80, 0.08), ballCoreRing * 0.9);
            col = mix(col, vec3(0.96, 0.86, 0.40), lineM * (1.0 - ballInner) * 0.76);
            float rim = smoothstep(uR - 0.18, uR - 0.04, d) * (1.0 - smoothstep(uR + 0.04, uR + 0.22, d));
            col = mix(col, mix(vec3(0.22, 0.74, 0.98), vec3(0.97, 0.44, 0.44), mixV), rim * 0.95);
            col += mix(vec3(0.45, 0.85, 1.0), vec3(1.0, 0.72, 0.35), uTo) * edge * 0.8;
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const floor = new T.Mesh(new T.PlaneGeometry(56, 56), this._mat);
      floor.rotation.x = -Math.PI / 2;
      this._scene.add(floor);

      const gc = document.createElement('canvas');
      gc.width = 32; gc.height = 32;
      const gctx = gc.getContext('2d');
      const gr = gctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.68)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      gctx.fillStyle = gr; gctx.fillRect(0, 0, 32, 32);
      const glowTex = new T.CanvasTexture(gc);

      const N = 120;
      this._pPos = new Float32Array(N * 3);
      this._pCol = new Float32Array(N * 3);
      this._pData = Array.from({ length: N }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1 }));
      for (let i = 0; i < N; i++) this._pPos[i * 3 + 1] = -99;
      const pg = new T.BufferGeometry();
      pg.setAttribute('position', new T.BufferAttribute(this._pPos, 3));
      pg.setAttribute('color', new T.BufferAttribute(this._pCol, 3));
      this._pts = new T.Points(pg, new T.PointsMaterial({ size: 0.95, map: glowTex, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      this._scene.add(this._pts);

      for (let i = 0; i < 6; i++) {
        const rm = new T.Mesh(
          new T.RingGeometry(0.55, 0.85, 32),
          new T.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
        );
        rm.rotation.x = -Math.PI / 2;
        rm.position.y = 0.08;
        rm.visible = false;
        this._scene.add(rm);
        this._rings.push({ m: rm, life: 0, max: 0.55, s0: 0.35, s1: 3.2 });
      }

      if (window.ResizeObserver) {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(hostEl);
      } else {
        window.addEventListener('resize', () => this.resize());
      }
      this.active = true;
      document.body.classList.add('has-3d');
      this.resize();
      this._renderOnce();
      this._setFpsBadge('待機 0fps');
    } catch (_) {
      this.active = false;
      document.body.classList.remove('has-3d');
    }
  },

  sleep() {
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
    this._setFpsBadge('待機 0fps');
  },

  resize() {
    if (!this._renderer || !this._host || !this._cam) return;
    const w = Math.max(1, this._host.clientWidth);
    const h = Math.max(1, this._host.clientHeight);
    this._renderer.setSize(w, h, false);
    this._cam.aspect = w / h;
    this._cam.updateProjectionMatrix();
    this._renderOnce();
  },

  _setFpsBadge(txt) {
    const el = document.getElementById('ar-fps');
    if (el && el.textContent !== txt) el.textContent = txt;
  },

  setTurn(isOpp) {
    isOpp = Boolean(isOpp);
    if (this._isOpp === isOpp) return;
    this._isOpp = isOpp;
    if (this._mat) {
      const u = this._mat.uniforms;
      const front = u.uWave.value >= 1 ? u.uTo.value : u.uFrom.value + (u.uTo.value - u.uFrom.value) * u.uWave.value;
      u.uFrom.value = front;
      u.uTo.value = isOpp ? 1 : 0;
      u.uWave.value = 0.01;
      this._wave = 0.01;
      this._wake();
    }
    this.setCam(isOpp ? 'overview' : 'battle');
  },

  setCam(mode, holdMs = 0) {
    if (!this.PRESETS[mode]) return;
    clearTimeout(this._camTimer);
    this._camTimer = null;
    this.mode = mode;
    if (this._host) this._host.dataset.cam = mode;
    document.querySelectorAll('[data-cam-btn]').forEach(b => b.classList.toggle('on', b.dataset.camBtn === mode));
    if (this._tgtPos && this._tgtLook) {
      this._tgtPos.set(...this.PRESETS[mode].pos);
      this._tgtLook.set(...this.PRESETS[mode].look);
      this._wake();
    }
    if (holdMs > 0) {
      const ret = this._isOpp ? 'overview' : 'battle';
      this._camTimer = setTimeout(() => this.setCam(ret), holdMs);
    }
  },

  _toWorld(sx, sy) {
    if (!this._host || !this._cam || !this._ray || !this._plane || !window.THREE) return null;
    const r = this._host.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const nx = ((sx - r.left) / r.width) * 2 - 1;
    const ny = -((sy - r.top) / r.height) * 2 + 1;
    this._ray.setFromCamera(new window.THREE.Vector2(nx, ny), this._cam);
    const out = new window.THREE.Vector3();
    return this._ray.ray.intersectPlane(this._plane, out) ? out : null;
  },

  burst(sx, sy, hex = '#facc15', n = 18) {
    if (!this.active) return;
    const wp = this._toWorld(sx, sy); if (!wp) return;
    const col = new window.THREE.Color(hex);
    let spawned = 0;
    for (let i = 0; i < this._pData.length && spawned < n; i++) {
      const p = this._pData[i];
      if (p.life > 0) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.2;
      p.life = p.max = 0.42 + Math.random() * 0.34;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.2 + Math.random() * 3.0;
      p.vz = Math.sin(ang) * spd;
      p.r = col.r; p.g = col.g; p.b = col.b;
      this._pPos[i * 3] = wp.x;
      this._pPos[i * 3 + 1] = 0.25;
      this._pPos[i * 3 + 2] = wp.z;
      spawned++;
    }
    this.ring(sx, sy, hex, 2.8);
    this._wake();
  },

  beam(sx, sy, tx, ty, hex = '#38bdf8', n = 20) {
    if (!this.active) return;
    const a = this._toWorld(sx, sy), b = this._toWorld(tx, ty);
    if (!a || !b) return;
    const col = new window.THREE.Color(hex);
    let spawned = 0;
    for (let i = 0; i < this._pData.length && spawned < n; i++) {
      const p = this._pData[i];
      if (p.life > 0) continue;
      const u = spawned / Math.max(1, n - 1);
      p.life = p.max = 0.36 + u * 0.24;
      p.vx = (b.x - a.x) * (1.8 + Math.random() * 0.5) + (Math.random() - 0.5) * 1.4;
      p.vy = 1.6 + Math.random() * 1.8;
      p.vz = (b.z - a.z) * (1.8 + Math.random() * 0.5) + (Math.random() - 0.5) * 1.4;
      p.r = col.r; p.g = col.g; p.b = col.b;
      this._pPos[i * 3] = a.x + (b.x - a.x) * u * 0.25;
      this._pPos[i * 3 + 1] = 0.35 + Math.sin(u * Math.PI) * 1.2;
      this._pPos[i * 3 + 2] = a.z + (b.z - a.z) * u * 0.25;
      spawned++;
    }
    this._wake();
  },

  ring(sx, sy, hex = '#facc15', scaleEnd = 3.2) {
    if (!this.active) return;
    const wp = this._toWorld(sx, sy); if (!wp) return;
    const slot = this._rings.find(r => r.life <= 0);
    if (!slot) return;
    slot.m.position.set(wp.x, 0.08, wp.z);
    slot.m.material.color.set(hex);
    slot.m.material.opacity = 0.9;
    slot.m.scale.setScalar(0.35);
    slot.m.visible = true;
    slot.s0 = 0.35; slot.s1 = scaleEnd; slot.life = slot.max = 0.52;
    this._wake();
  },

  _wake() {
    if (!this.active || document.hidden || this._raf) return;
    this._lastTs = performance.now();
    this._setFpsBadge('動態 60fps');
    this._raf = requestAnimationFrame(ts => this._tick(ts));
  },

  _renderOnce() {
    if (this._renderer && this._scene && this._cam) {
      this._renderer.render(this._scene, this._cam);
    }
  },

  _tick(ts) {
    this._raf = 0;
    if (!this.active || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
    this._lastTs = ts;
    let dirty = false;

    if (this._wave < 1) {
      this._wave = Math.min(1, this._wave + dt * 1.45);
      this._mat.uniforms.uWave.value = this._wave;
      dirty = true;
    }
    const k = 1 - Math.exp(-dt * 8.5);
    if (this._curPos.distanceTo(this._tgtPos) > 0.015 || this._curLook.distanceTo(this._tgtLook) > 0.015) {
      this._curPos.lerp(this._tgtPos, k);
      this._curLook.lerp(this._tgtLook, k);
      this._cam.position.copy(this._curPos);
      this._cam.lookAt(this._curLook);
      dirty = true;
    }
    let pDirty = false, pLive = 0;
    for (let i = 0; i < this._pData.length; i++) {
      const p = this._pData[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      pDirty = true;
      if (p.life <= 0) {
        this._pPos[i * 3 + 1] = -99;
        this._pCol[i * 3] = this._pCol[i * 3 + 1] = this._pCol[i * 3 + 2] = 0;
        continue;
      }
      pLive++;
      this._pPos[i * 3] += p.vx * dt;
      this._pPos[i * 3 + 1] += p.vy * dt;
      this._pPos[i * 3 + 2] += p.vz * dt;
      p.vy -= 5.8 * dt;
      const a = Math.max(0, p.life / p.max);
      this._pCol[i * 3] = p.r * a;
      this._pCol[i * 3 + 1] = p.g * a;
      this._pCol[i * 3 + 2] = p.b * a;
    }
    if (pDirty) {
      this._pts.geometry.attributes.position.needsUpdate = true;
      this._pts.geometry.attributes.color.needsUpdate = true;
      if (pLive > 0) dirty = true;
    }
    for (const r of this._rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      dirty = true;
      if (r.life <= 0) { r.m.visible = false; r.m.material.opacity = 0; continue; }
      const u = 1 - r.life / r.max;
      const e = 1 - Math.pow(1 - u, 2.4);
      r.m.scale.setScalar(r.s0 + (r.s1 - r.s0) * e);
      r.m.material.opacity = (1 - u) * 0.85;
    }
    this._renderOnce();
    if (dirty) this._raf = requestAnimationFrame(t => this._tick(t));
    else this._setFpsBadge('待機 0fps');
  }
};