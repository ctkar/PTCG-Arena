import { Bus } from './bus.js?v=144';
import { isOppPhase } from './fsm.js?v=144';
import { BOARD_THEMES, createBoardThemeController } from './board-theme.js?v=144';
import { layoutHandStrip, measureHandDock, measureHandSlot, projectCameraFrame } from './hand-bridge.js?v=144';
// #5 Lightweight Shared Event Bus (Local & PvP)
/* PTCG Arena v37 — Strict Physical 3D Stage (Real Energy Scans, 图一/图二, Slide+Slam Swap, Center Reveal, Dissolve Cast, Red Opp Turn) */
const TYPE_HEX = { fire:'#ef4444', psychic:'#a855f7', lightning:'#eab308', grass:'#22c55e', water:'#0ea5e9', fighting:'#ea580c', dark:'#475569', darkness:'#475569', metal:'#94a3b8', dragon:'#d97706', colorless:'#cbd5e1', supporter:'#dc2626', item:'#2563eb', tool:'#7c3aed', stadium:'#059669' };
const TYPE_DEEP = { fire:'#7f1d1d', psychic:'#4c1d95', lightning:'#713f12', grass:'#14532d', water:'#0c4a6e', fighting:'#7c2d12', dark:'#0f172a', darkness:'#0f172a', metal:'#334155', dragon:'#78350f', colorless:'#334155', supporter:'#450a0a', item:'#172554', tool:'#3b0764', stadium:'#064e3b' };
const CW = 1.14, CH = 1.60, CT = 0.026, LAYER_STEP = 0.028, MAT_W = 13.8, MAT_D = 9.4, MAT_Y = 0.06;

const SLOT_POS = {
  'a-act':{x:0,z:-1.26,s:1.04}, 'a-ben-0':{x:-2.88,z:-3.44,s:1.04}, 'a-ben-1':{x:-1.44,z:-3.44,s:1.04}, 'a-ben-2':{x:0,z:-3.44,s:1.04}, 'a-ben-3':{x:1.44,z:-3.44,s:1.04}, 'a-ben-4':{x:2.88,z:-3.44,s:1.04},
  'a-ben-5':{x:-3.04,z:-3.66,s:.84}, 'a-ben-6':{x:1.82,z:-3.66,s:.84}, 'a-ben-7':{x:3.04,z:-3.66,s:.84},
  'p-act':{x:0,z:1.26,s:1.04},  'p-ben-0':{x:-2.88,z:3.44,s:1.04},  'p-ben-1':{x:-1.44,z:3.44,s:1.04},  'p-ben-2':{x:0,z:3.44,s:1.04},  'p-ben-3':{x:1.44,z:3.44,s:1.04},  'p-ben-4':{x:2.88,z:3.44,s:1.04},
  'p-ben-5':{x:-3.04,z:3.66,s:.84},  'p-ben-6':{x:1.82,z:3.66,s:.84},  'p-ben-7':{x:3.04,z:3.66,s:.84}
};
const SLOT_POS_8 = {
  'a-act':{x:0,z:-1.26,s:1.04},
  'a-ben-0':{x:-3.04,z:-2.06,s:.84}, 'a-ben-1':{x:-1.82,z:-2.06,s:.84}, 'a-ben-2':{x:-1.82,z:-3.66,s:.84}, 'a-ben-5':{x:-3.04,z:-3.66,s:.84},
  'a-ben-3':{x:1.82,z:-2.06,s:.84},  'a-ben-4':{x:3.04,z:-2.06,s:.84},  'a-ben-6':{x:1.82,z:-3.66,s:.84},  'a-ben-7':{x:3.04,z:-3.66,s:.84},
  'p-act':{x:0,z:1.26,s:1.04},
  'p-ben-0':{x:-3.04,z:2.06,s:.84},  'p-ben-1':{x:-1.82,z:2.06,s:.84},  'p-ben-2':{x:-1.82,z:3.66,s:.84},  'p-ben-5':{x:-3.04,z:3.66,s:.84},
  'p-ben-3':{x:1.82,z:2.06,s:.84},   'p-ben-4':{x:3.04,z:2.06,s:.84},   'p-ben-6':{x:1.82,z:3.66,s:.84},   'p-ben-7':{x:3.04,z:3.66,s:.84}
};
const DECK_POS = { a:{x:-4.65,z:-2.45}, p:{x:4.65,z:2.45} };
const DIS_POS  = { a:{x:-5.78,z:-2.45}, p:{x:5.78,z:2.45} };
const STA_POS  = { x:-3.55, z:0.00 };
const GX_POS   = { a:{x:3.42,z:-1.42}, p:{x:3.42,z:1.42} };
const CAST_POS = { x:2.65,  z:0.00, w:2.35, h:1.85 };

const CAMS = {
  battle:   { pos:[0, 11.15, 11.85], tgt:[0, -0.04, 0.92], fov:43.5 },
  overview: { pos:[0, 15.6, 3.5],  tgt:[0,  0.00, 0.40], fov:43 },
  closeup:  { pos:[3.5, 4.3, 5.5], tgt:[-0.15, 0.25, 0.15], fov:38 },
  pFocus:   { pos:[0, 9.10, 4.65], tgt:[0,  0.00, 2.85], fov:43 },
  aFocus:   { pos:[0, 9.10, -0.40], tgt:[0, 0.00, -2.20], fov:43 }
};

const isPortRot = () => innerWidth < innerHeight && innerWidth <= 950;
const toPt = (x, y) => isPortRot() ? { x: y, y: innerWidth - x } : { x, y };
const safeImgUrl = u => {
  u = String(u || '').trim();
  return (/^https?:\/\//i.test(u) || /^assets\/arts\/[A-Za-z0-9_./-]+\.(webp|png|jpg|jpeg)$/i.test(u)) ? u : '';
};
function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/* Draw Original PTCG Circular Elemental Energy Orb on 2D Canvas */
function drawEnergyOrb(ctx, type, cx, cy, r) {
  const cols = {
    fire:['#fca5a5','#ef4444','#991b1b'], psychic:['#e9d5ff','#a855f7','#581c87'],
    lightning:['#fef08a','#eab308','#854d0e'], grass:['#86efac','#22c55e','#14532d'],
    water:['#7dd3fc','#0ea5e9','#0c4a6e'], colorless:['#ffffff','#cbd5e1','#64748b']
  }[type] || ['#ffffff','#cbd5e1','#64748b'];
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[2]);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1.8, r * 0.14); ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.translate(cx, cy);
  const s = r * 0.62;
  ctx.fillStyle = (type === 'lightning' || type === 'colorless') ? '#0f172a' : '#ffffff';
  ctx.strokeStyle = '#ffffff';
  if (type === 'fire') {
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * 0.9, -s * 0.2, s * 0.85, s * 0.9, 0, s);
    ctx.bezierCurveTo(-s * 0.85, s * 0.9, -s * 0.9, -s * 0.2, 0, -s); ctx.fill();
  } else if (type === 'psychic') {
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.02, s * 0.56, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'lightning') {
    ctx.beginPath(); ctx.moveTo(s * 0.22, -s); ctx.lineTo(-s * 0.55, s * 0.08); ctx.lineTo(s * 0.04, s * 0.08);
    ctx.lineTo(-s * 0.22, s); ctx.lineTo(s * 0.58, -s * 0.12); ctx.lineTo(0, -s * 0.12); ctx.closePath(); ctx.fill();
  } else if (type === 'grass') {
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s, -s * 0.1, 0, s); ctx.quadraticCurveTo(-s, -s * 0.1, 0, -s); ctx.fill();
  } else if (type === 'water') {
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * 0.9, s * 0.15, s * 0.8, s, 0, s); ctx.bezierCurveTo(-s * 0.8, s, -s * 0.9, s * 0.15, 0, -s); ctx.fill();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2, rad = i % 2 ? s * 0.42 : s;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

const SFX_VER = '?sfx=1';
const SFX_BASE = './assets/sfx/';
const SFX_FILES = {
  // Core UI & Match flow
  lobbyLogin: 'lobby_login.mp3',
  uiTap: 'ui_tap.mp3', uiConfirm: 'ui_tap.mp3', tap: 'ui_tap.mp3', uiCancel: 'ui_tap.mp3',
  matchStart: 'match_start.mp3',
  battleLoaded: 'battle_loaded.mp3',
  setupReady: 'setup_ready.mp3',
  battleBegin: 'battle_begin.mp3',
  victory: 'victory.mp3',
  defeat: 'defeat.mp3',
  // Turns & Coin
  turn: 'turn_me.mp3', turnMe: 'turn_me.mp3',
  turnOpp: 'turn_opp.mp3',
  coinLaunch: 'coin_toss.mp3', coinToss: 'coin_toss.mp3',
  coinLand: 'coin_result.mp3', coinResult: 'coin_result.mp3',
  // Cards, Deck & Placement
  deal: 'deal_card.mp3', dealCard: 'deal_card.mp3',
  draw: 'draw_me.mp3', drawMe: 'draw_me.mp3',
  drawOpp: 'draw_opp.mp3',
  deckOpen: 'deck_open.mp3',
  deckShuffle: 'deck_shuffle.mp3',
  revealToHand: 'reveal_to_hand.mp3',
  oppSearchHand: 'opp_search_hand.mp3',
  selectHand: 'select_hand.mp3',
  pickup: 'drag_me.mp3', dragMe: 'drag_me.mp3',
  dragOpp: 'drag_opp.mp3',
  place: 'place_me.mp3', slap: 'place_me.mp3', placeMe: 'place_me.mp3',
  placeOpp: 'place_opp.mp3',
  exEnter: 'ex_enter.mp3',
  // Trainers, Energy, Evo, Heal, Retreat, KO
  cast: 'trainer_me.mp3', trainerMe: 'trainer_me.mp3',
  itemMe: 'item_me.mp3',
  castOpp: 'cast_opp.mp3',
  en: 'energy_attach.mp3', energyAttach: 'energy_attach.mp3',
  evo: 'evolve.mp3', evolve: 'evolve.mp3',
  heal: 'heal.mp3',
  retreatEnergy: 'retreat_energy.mp3',
  retreatBack: 'retreat_back.mp3', slide: 'retreat_back.mp3',
  retreatFlip: 'retreat_flip.mp3', flip: 'retreat_flip.mp3',
  benchLand: 'bench_land.mp3',
  ko: 'ko.mp3',
  // 2-part Attack (pre + elemental post; future types drop right in here)
  atkPre: 'atk_pre.mp3',
  atkNormal: 'atk_normal.mp3', hit: 'atk_normal.mp3', weak: 'atk_normal.mp3',
  atkFire: 'atk_fire.mp3'
};
const SFX_ELEM_MAP = {
  r: 'atkFire', fire: 'atkFire', '火': 'atkFire', '炎': 'atkFire',
  w: 'atkWater', water: 'atkWater', '水': 'atkWater',
  g: 'atkGrass', grass: 'atkGrass', '草': 'atkGrass',
  l: 'atkLightning', lightning: 'atkLightning', electric: 'atkLightning', '雷': 'atkLightning', '電': 'atkLightning',
  p: 'atkPsychic', psychic: 'atkPsychic', '超': 'atkPsychic',
  f: 'atkFighting', fighting: 'atkFighting', '鬥': 'atkFighting',
  d: 'atkDark', dark: 'atkDark', darkness: 'atkDark', '惡': 'atkDark',
  m: 'atkMetal', metal: 'atkMetal', '鋼': 'atkMetal',
  n: 'atkDragon', dragon: 'atkDragon', '龍': 'atkDragon',
  c: 'atkNormal', colorless: 'atkNormal', '無': 'atkNormal'
};
const SFX_PRIORITY_FILES = [
  'ui_tap.mp3', 'draw_me.mp3', 'deal_card.mp3', 'place_me.mp3', 'drag_me.mp3', 'select_hand.mp3',
  'turn_me.mp3', 'turn_opp.mp3', 'coin_toss.mp3', 'coin_result.mp3', 'energy_attach.mp3',
  'trainer_me.mp3', 'item_me.mp3', 'atk_pre.mp3', 'atk_normal.mp3', 'atk_fire.mp3', 'evolve.mp3', 'ko.mp3'
];

const SFX = {
  ctx: null,
  _noiseBuf: null,
  _lastHoverAt: 0,
  _lastPlayAt: 0,
  _lastKey: '',
  _keyCooldown: new Map(),
  _rawCache: new Map(),
  _bufCache: new Map(),
  _inflight: new Map(),
  _armed: new Map(),
  _armedAtkType: null,
  _armedAtkAt: 0,
  _atkHitFired: false,
  _preloadStarted: false,
  _lobbyPlayed: false,
  muted: (() => { try { return localStorage.getItem('ptcg_mute') === '1'; } catch { return false; } })(),
  unlock() {
    try {
      if (typeof window === 'undefined') return;
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (!this._preloadStarted) {
        this._preloadStarted = true;
        this.preloadAll();
      }
    } catch {}
  },
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem('ptcg_mute', this.muted ? '1' : '0'); } catch {}
    if (!this.muted) this.play('uiTap');
    return this.muted;
  },
  arm(fromKey, toKey, ttlMs = 900) {
    this._armed.set(fromKey, { toKey, exp: performance.now() + ttlMs });
  },
  _consumeArmed(k) {
    const a = this._armed.get(k);
    if (!a) return k;
    this._armed.delete(k);
    return performance.now() <= a.exp ? a.toKey : k;
  },
  resolveAtkKey(elemType) {
    const t = String(elemType || '').trim().toLowerCase();
    const mapped = SFX_ELEM_MAP[t];
    if (mapped && SFX_FILES[mapped]) return mapped;
    return 'atkNormal';
  },
  playAttackPre(elemType) {
    this._armedAtkType = elemType || 'C';
    this._armedAtkAt = performance.now();
    this._atkHitFired = false;
    this.play('atkPre');
  },
  playAttackHit(elemType, wk = false, onlyIfNotFired = false) {
    if (onlyIfNotFired && this._atkHitFired) return;
    this._atkHitFired = true;
    const t = elemType || this._armedAtkType || 'C';
    this._armedAtkType = null;
    const key = this.resolveAtkKey(t);
    this.play(key, { gain: wk ? 1.0 : 0.9 });
  },
  _detectTrimOffset(buf) {
    try {
      const sr = buf.sampleRate || 44100;
      const nCh = buf.numberOfChannels || 1;
      const len = buf.length || 0;
      if (len < 64) return 0;
      let peak = 0;
      const chs = [];
      for (let c = 0; c < nCh; c++) {
        const d = buf.getChannelData(c);
        chs.push(d);
        for (let i = 0; i < len; i += 2) {
          const a = Math.abs(d[i]);
          if (a > peak) peak = a;
        }
      }
      if (peak < 0.002) return 0;
      const thr = Math.max(0.012, peak * 0.045);
      let hit = -1, consec = 0;
      for (let i = 0; i < len; i++) {
        let m = 0;
        for (let c = 0; c < nCh; c++) {
          const a = Math.abs(chs[c][i]);
          if (a > m) m = a;
        }
        if (m >= thr) {
          if (++consec >= 3) { hit = i - 2; break; }
        } else consec = 0;
      }
      if (hit <= 0) return 0;
      const pre = Math.floor(sr * 0.004);
      const off = Math.max(0, (hit - pre) / sr);
      return Math.min(off, Math.max(0, buf.duration - 0.04));
    } catch { return 0; }
  },
  async _loadFile(file) {
    if (!file || typeof fetch !== 'function') return null;
    if (this._bufCache.has(file)) return this._bufCache.get(file);
    if (this._inflight.has(file)) return this._inflight.get(file);
    const p = (async () => {
      try {
        let raw = this._rawCache.get(file);
        if (!raw) {
          const res = await fetch(SFX_BASE + file + SFX_VER);
          if (!res.ok) return null;
          raw = await res.arrayBuffer();
          this._rawCache.set(file, raw);
        }
        if (!this.ctx) return null;
        const decoded = await this.ctx.decodeAudioData(raw.slice(0));
        const trimOffset = this._detectTrimOffset(decoded);
        const entry = { buf: decoded, trimOffset, dur: decoded.duration };
        this._bufCache.set(file, entry);
        this._rawCache.delete(file);
        return entry;
      } catch {
        return null;
      } finally {
        this._inflight.delete(file);
      }
    })();
    this._inflight.set(file, p);
    return p;
  },
  preloadAll() {
    if (typeof fetch !== 'function') return;
    const pri = [...new Set(SFX_PRIORITY_FILES)];
    const rest = [...new Set(Object.values(SFX_FILES))].filter(f => !pri.includes(f));
    const drain = (arr, conc) => {
      const q = arr.slice();
      const run = async () => { while (q.length) { const f = q.shift(); if (f) await this._loadFile(f); } };
      return Promise.all(Array.from({ length: conc }, run));
    };
    drain(pri, 2).then(() => { setTimeout(() => { drain(rest, 2); }, 1200); });
  },
  _playEntry(entry, opts = {}) {
    if (this.muted || !this.ctx || !entry?.buf) return false;
    const fire = () => {
      try {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t0 = this.ctx.currentTime + Math.max(0, opts.delay || 0);
        const src = this.ctx.createBufferSource();
        src.buffer = entry.buf;
        if (opts.rate) src.playbackRate.setValueAtTime(opts.rate, t0);
        const gn = this.ctx.createGain();
        const vol = Math.min(1.15, Math.max(0.05, opts.gain ?? 0.9));
        gn.gain.setValueAtTime(0.001, t0);
        gn.gain.linearRampToValueAtTime(vol, t0 + 0.003);
        src.connect(gn);
        gn.connect(this.ctx.destination);
        src.start(t0, entry.trimOffset || 0);
      } catch {}
    };
    if (this.ctx.state === 'running') {
      fire();
      return true;
    }
    if (this.ctx.state === 'suspended') {
      const ts = performance.now();
      this.ctx.resume().then(() => { if (performance.now() - ts < 320) fire(); }).catch(() => {});
      return true;
    }
    return false;
  },
  _jitter(pct = 0.06) { return 1 + (Math.random() * 2 - 1) * pct; },
  _getNoiseBuf(dur) {
    if (!this.ctx) return null;
    const sr = this.ctx.sampleRate, len = Math.max(128, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    return buf;
  },
  noise(d, g = 0.06, freq = 1800, fType = 'bandpass', Q = 1.4, dl = 0, atk = 0.005) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const t = this.ctx.currentTime + dl;
      const src = this.ctx.createBufferSource();
      src.buffer = this._getNoiseBuf(d + 0.02);
      const fl = this.ctx.createBiquadFilter();
      fl.type = fType;
      fl.frequency.setValueAtTime(Math.max(80, freq), t);
      if (fType === 'bandpass' || fType === 'peaking') fl.Q.setValueAtTime(Q, t);
      const gn = this.ctx.createGain();
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.linearRampToValueAtTime(g, t + Math.min(atk, d * 0.35));
      gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
      src.connect(fl); fl.connect(gn); gn.connect(this.ctx.destination);
      src.start(t); src.stop(t + d + 0.03);
    } catch {}
  },
  tone(f, d, type = 'sine', g = 0.06, dl = 0, atk = 0.006, dropTo = null) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const t = this.ctx.currentTime + dl;
      const o = this.ctx.createOscillator(), gn = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (dropTo && dropTo < f) o.frequency.exponentialRampToValueAtTime(Math.max(36, dropTo), t + d);
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.linearRampToValueAtTime(g, t + Math.min(atk, d * 0.35));
      gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(gn); gn.connect(this.ctx.destination);
      o.start(t); o.stop(t + d + 0.025);
    } catch {}
  },
  play(k, opts = {}) {
    if (this.muted) return;
    this.unlock();
    const now = performance.now();
    if (k === 'hoverSlot') {
      if (now - this._lastHoverAt < 65) return;
      this._lastHoverAt = now;
      return this._playSynth('hoverSlot');
    }
    k = this._consumeArmed(k);
    let isWeakLayer = (k === 'weak');
    if (k === 'uiCancel') opts = { rate: 0.76, gain: 0.72, ...opts };
    if ((k === 'hit' || k === 'weak') && this._armedAtkType && now - this._armedAtkAt < 5000) {
      this._atkHitFired = true;
      const ek = this.resolveAtkKey(this._armedAtkType);
      this._armedAtkType = null;
      k = ek;
    }
    if (isWeakLayer) {
      opts = { gain: 1.04, ...opts };
      this.tone(880, 0.16, 'sine', 0.055, 0.015, 0.004);
      this.tone(1320, 0.16, 'triangle', 0.036, 0.035, 0.004);
    }
    const cdMs = (k === 'heal' || k === 'ko' || k === 'deckShuffle') ? 140 : 28;
    const prevT = this._keyCooldown.get(k) || 0;
    if (!opts.delay && now - prevT < cdMs) return;
    this._keyCooldown.set(k, now);
    this._lastPlayAt = now;
    this._lastKey = k;

    const file = SFX_FILES[k];
    if (file) {
      const cached = this._bufCache.get(file);
      if (cached && this._playEntry(cached, opts)) return;
      const reqAt = now;
      this._loadFile(file).then(entry => {
        if (entry && performance.now() - reqAt < 260) this._playEntry(entry, opts);
      });
      if (!cached && !opts.noFallback) this._playSynth(k);
      return;
    }
    this._playSynth(k);
  },
  _playSynth(k) {
    const j = (p = 0.06) => this._jitter(p);
    switch (k) {
      case 'pickup': case 'dragMe': case 'dragOpp': case 'selectHand':
        this.noise(0.028, 0.055, 2600 * j(0.05), 'highpass', 1.0, 0, 0.004);
        this.tone(190 * j(0.04), 0.026, 'sine', 0.042, 0, 0.004);
        break;
      case 'hoverSlot':
        this.noise(0.018, 0.018, 3100 * j(0.06), 'bandpass', 2.2, 0, 0.003);
        this.tone(740 * j(0.03), 0.022, 'sine', 0.016, 0, 0.003);
        break;
      case 'draw': case 'drawMe': case 'drawOpp': case 'deal': case 'dealCard': case 'revealToHand': case 'oppSearchHand':
        this.noise(0.075, 0.075, 1750 * j(0.06), 'bandpass', 1.4, 0, 0.006);
        this.noise(0.068, 0.032, 3200 * j(0.06), 'highpass', 0.9, 0.012, 0.005);
        break;
      case 'place': case 'slap': case 'placeMe': case 'placeOpp': case 'benchLand':
        this.tone(145 * j(0.04), 0.085, 'sine', 0.14, 0, 0.004, 58);
        this.noise(0.032, 0.09, 2100 * j(0.05), 'bandpass', 1.3, 0.002, 0.004);
        this.noise(0.048, 0.04, 520, 'lowpass', 0.8, 0.004, 0.005);
        break;
      case 'flip': case 'retreatFlip':
        this.noise(0.042, 0.065, 2850 * j(0.05), 'highpass', 1.0, 0, 0.004);
        this.noise(0.085, 0.045, 1550 * j(0.06), 'bandpass', 1.5, 0.02, 0.008);
        this.tone(132 * j(0.04), 0.05, 'sine', 0.055, 0.068, 0.005, 64);
        break;
      case 'slide': case 'retreatBack': case 'deckOpen': case 'deckShuffle':
        this.noise(0.11, 0.055, 980 * j(0.06), 'bandpass', 1.2, 0, 0.008);
        this.noise(0.09, 0.028, 2200 * j(0.05), 'highpass', 0.8, 0.015, 0.008);
        break;
      case 'tap': case 'uiTap': case 'uiConfirm': case 'lobbyLogin': case 'matchStart': case 'battleLoaded': case 'setupReady': case 'battleBegin':
        this.tone(1046.5, 0.14, 'sine', 0.048, 0, 0.006);
        this.tone(1568.0, 0.135, 'triangle', 0.022, 0.004, 0.006);
        break;
      case 'uiCancel':
        this.tone(280 * j(0.03), 0.058, 'triangle', 0.052, 0, 0.004);
        this.tone(420 * j(0.03), 0.04, 'sine', 0.024, 0, 0.004);
        this.noise(0.018, 0.028, 1250, 'bandpass', 1.6, 0, 0.003);
        break;
      case 'coinLaunch': case 'coinToss':
        this.noise(0.022, 0.055, 3900, 'highpass', 1.0, 0, 0.002);
        this.tone(2780 * j(0.01), 0.42, 'sine', 0.062, 0.002, 0.002);
        this.tone(4190 * j(0.01), 0.34, 'sine', 0.038, 0.002, 0.002);
        this.tone(5950 * j(0.01), 0.24, 'sine', 0.02, 0.002, 0.002);
        break;
      case 'coinLand': case 'coinResult':
        this.tone(160, 0.075, 'sine', 0.095, 0, 0.004, 62);
        this.tone(2960, 0.16, 'sine', 0.048, 0.002, 0.002);
        this.tone(4480, 0.11, 'sine', 0.024, 0.002, 0.002);
        this.tone(152, 0.055, 'sine', 0.05, 0.105, 0.004, 66);
        this.tone(3120, 0.11, 'sine', 0.028, 0.105, 0.002);
        break;
      case 'turn': case 'turnMe': case 'victory':
        this.noise(0.09, 0.035, 1650, 'bandpass', 1.2, 0, 0.01);
        this.tone(392.0, 0.24, 'triangle', 0.052, 0, 0.008);
        this.tone(587.33, 0.26, 'sine', 0.046, 0.008, 0.008);
        this.tone(493.88, 0.34, 'triangle', 0.05, 0.13, 0.008);
        this.tone(783.99, 0.36, 'sine', 0.048, 0.138, 0.008);
        break;
      case 'turnOpp': case 'defeat':
        this.noise(0.09, 0.032, 1200, 'bandpass', 1.2, 0, 0.01);
        this.tone(293.66, 0.24, 'triangle', 0.05, 0, 0.008);
        this.tone(440.0, 0.26, 'sine', 0.042, 0.008, 0.008);
        this.tone(349.23, 0.34, 'triangle', 0.048, 0.13, 0.008);
        this.tone(523.25, 0.36, 'sine', 0.044, 0.138, 0.008);
        break;
      case 'en': case 'energyAttach': case 'retreatEnergy': case 'heal':
        this.noise(0.04, 0.038, 2200 * j(0.05), 'bandpass', 1.4, 0, 0.004);
        this.tone(659.25, 0.18, 'sine', 0.05, 0, 0.005);
        this.tone(987.77, 0.24, 'triangle', 0.032, 0.045, 0.005);
        break;
      case 'evo': case 'evolve': case 'exEnter':
        [392.0, 493.88, 587.33, 783.99].forEach((n, i) => this.tone(n, 0.26, 'triangle', 0.055, i * 0.055, 0.006));
        break;
      case 'atkPre':
        this.noise(0.09, 0.07, 1400, 'bandpass', 1.1, 0, 0.005);
        this.tone(320, 0.12, 'triangle', 0.06, 0, 0.005);
        break;
      case 'hit': case 'atkNormal': case 'atkFire': case 'ko':
        this.noise(0.14, 0.14, 340, 'lowpass', 0.9, 0, 0.004);
        this.noise(0.06, 0.09, 1800, 'bandpass', 1.2, 0, 0.004);
        this.tone(140, 0.18, 'triangle', 0.12, 0, 0.004, 45);
        this.tone(86, 0.15, 'sine', 0.1, 0, 0.004, 38);
        break;
      case 'weak':
        this.noise(0.19, 0.17, 290, 'lowpass', 0.9, 0, 0.004);
        this.noise(0.09, 0.11, 2200, 'bandpass', 1.4, 0, 0.004);
        this.tone(175, 0.22, 'triangle', 0.13, 0, 0.004, 48);
        this.tone(880, 0.18, 'sine', 0.045, 0.025, 0.004);
        break;
      case 'cast': case 'trainerMe': case 'itemMe': case 'castOpp':
        this.noise(0.1, 0.048, 2000 * j(0.05), 'bandpass', 1.3, 0, 0.006);
        this.tone(523.25, 0.22, 'sine', 0.046, 0.01, 0.006);
        this.tone(783.99, 0.26, 'triangle', 0.032, 0.04, 0.006);
        break;
      default:
        this.tone(1046.5, 0.12, 'sine', 0.042, 0, 0.006);
        break;
    }
  }
};
if (typeof window !== 'undefined') {
  window.__SFX__ = SFX;
  window.addEventListener('pointerdown', (ev) => {
    SFX.unlock();
    if (!SFX._lobbyPlayed && document.getElementById('v-lobby')?.classList.contains('on')) {
      SFX._lobbyPlayed = true;
      if (!ev.target?.closest?.('[data-a="start"],[data-a="friend"]')) SFX.play('lobbyLogin', { noFallback: true });
    }
  }, { passive: true, capture: true });
  document.addEventListener('click', (ev) => {
    if (ev.target?.closest?.('#p-hand .card, #hand-dock .card')) SFX.play('selectHand');
  }, { passive: true, capture: true });
}

export const Arena3D = {
  _timers: new Set(),
  _sched(fn, ms) {
    const id = setTimeout(() => { this._timers.delete(id); try { fn(); } catch {} }, ms);
    this._timers.add(id);
    return id;
  },
  _clearTimers() {
    this._timers.forEach(id => clearTimeout(id));
    this._timers.clear();
  },
  THREE: null, ready: false, loading: false, active: false,
  enabled: (() => { try { localStorage.removeItem('ptcg_3d'); } catch {} return true; })(),
  camKey: 'battle', V: null, E: null, DB: null, S: null,
  _texCache: new Map(), _backTex: null, _slotObjs: {}, _prizeMeshes: { a:[], p:[] },
  _prizeDealLock: { a:false, p:false },
  _oppHandGroup: null, _oppHandLbl: null, _oppHandCnt: 0, _oppFlyingCount: 0, _oppReserved: 0, _particles: [], _anims: [], _dropTgs: new Set(), _holoMats: [],
  _lastTurnFlag: null, _lastFrame: 0, _clock: 0, _raf: null, _shake: 0, _wipeProgress: 1, _wipeColor: '#38bdf8',
  _camCur: { pos:[...CAMS.battle.pos], tgt:[...CAMS.battle.tgt], fov:CAMS.battle.fov },
  _hoverKey: null, _hoverDropKey: null, _last3dTap: { k:'', at:0 }, _dragSlotObj: null, _dragTarget: null, _lastDropRelease: null, _dragCamSaved: null, _boardCamSaved: null, _staAnimLock: false, _gxMarkers: {},
  _slotPlaceLock: {}, _coinState: { grp: null, shadow: null, spinning: false, holding: false, token: 0 }, _shadowTex: null,

  sfx(k, opts) { SFX.play(k, opts); }, sfxAttackPre(type) { SFX.playAttackPre(type); }, sfxAttackHit(type, wk, onlyIfNotFired) { SFX.playAttackHit(type, wk, onlyIfNotFired); },
  unlockSfx() { SFX.unlock(); },

  async mount(root, V, E, DB, S) {
    this.V = V; this.E = E; this.DB = DB; this.S = S; window.__A3D__ = this; this.active = true;
    document.body.classList.add('ar3d-on');
    this._ensureHud(root);
    if (this.ready) { document.body.classList.add('ar3d-on'); this._onResize(); this.sync(E.G, V, E, DB, S); if (!this._raf) { this._lastFrame = 0; this._loop(); } return; }
    if (this.loading) return;
    this.loading = true;
    try {
      try { this.THREE = await import('three'); } catch { this.THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'); }
      this._buildScene();
      this.ready = true; SFX.play('battleLoaded', { noFallback: true }); document.body.classList.add('ar3d-on'); this._onResize(); this.sync(E.G, V, E, DB, S); this._loop();
    } catch (err) {
      console.warn('Arena3D fallback 2D:', err);
      this.fallback2D('裝置暫不支援 3D WebGL，已切換 2D 模式');
    } finally { this.loading = false; }
  },

  fallback2D(msg) {
    this.active = false; document.body.classList.remove('ar3d-on', 'ar3d-drawer-open');
    if (this._idleTm) { clearTimeout(this._idleTm); this._idleTm = 0; } if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
    if (msg && this.V?.toast) this.V.toast(msg);
  },
  toggle3D() {
    this.enabled = !this.enabled; try { localStorage.setItem('ptcg_3d', this.enabled ? '1' : '0'); } catch {}
    if (this.enabled) this.mount(document.getElementById('ar-root'), this.V, this.E, this.DB, this.S);
    else { this.fallback2D('已切換為 2D 模式'); this.V?.render?.(); }
  },
  setActive(on) {
    this.active = !!on;
    if (!on) { this._clearTimers(); this._hitStop = 0; this._shake = 0; this._oppFlyingCount = 0; this._oppReserved = 0; document.getElementById('a3d-cutin')?.remove(); this.clearCoin(0); document.body.classList.remove('ar3d-on', 'ar3d-drawer-open'); this.clearDragArc(); this.hideLens(); if (this._idleTm) { clearTimeout(this._idleTm); this._idleTm = 0; } if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; } }
    else if (this.enabled && this.ready) { document.body.classList.add('ar3d-on'); this._onResize(); this.wake(900); }
  },
  _unitYawForSlot(k) {
    if (!this._specMode) return 0;
    if (this._specPov === 'host') return 0;
    if (this._specPov === 'guest') return Math.PI;
    return String(k || '').startsWith('a-') ? Math.PI : 0;
  },
  _resolveCamTarget(k) {
    if (this._specMode) {
      const _mob = Math.min(window.innerWidth, window.innerHeight) <= 520;
      if (this._specPov === 'host') return { pos: [0, _mob ? 11.65 : 11.15, _mob ? 12.45 : 11.85], tgt: [0, -0.04, _mob ? 1.45 : 0.92], fov: 43.5 };
      if (this._specPov === 'guest') return { pos: [0, _mob ? 11.65 : 11.15, _mob ? -12.45 : -11.85], tgt: [0, -0.04, _mob ? -1.45 : -0.92], fov: 43.5 };
      const _r = _mob ? 12.8 : 11.9, _y = _mob ? 11.4 : 10.6, _th = this._specTheta || 0;
      return { pos: [Math.sin(_th) * _r, _y, Math.cos(_th) * _r], tgt: [0, -0.02, 0.2], fov: 44 };
    }
    const _baseTg = CAMS[k] || CAMS.battle;
    const _mobCam = k === 'battle' && Math.min(window.innerWidth, window.innerHeight) <= 520;
    return _mobCam
      ? { pos: [_baseTg.pos[0], _baseTg.pos[1] + 0.5, _baseTg.pos[2] + 0.6], tgt: [_baseTg.tgt[0], _baseTg.tgt[1], _baseTg.tgt[2] + 0.58], fov: _baseTg.fov }
      : _baseTg;
  },
  setCamera(k, priority = 1, silent = false) {
    if (this._camLock && priority < (this._camLock.p || 0) && Date.now() < this._camLock.until) return;
    if (priority >= 2) this._camLock = { p: priority, until: Date.now() + 900 };
    if (!CAMS[k]) return;
    const changed = this.camKey !== k;
    const tg = this._resolveCamTarget(k);
    const distRem = this._camCur ? Math.hypot(tg.pos[0] - this._camCur.pos[0], tg.pos[1] - this._camCur.pos[1], tg.pos[2] - this._camCur.pos[2]) : 0;
    if (this.ready && this._camCur && (changed || distRem > 0.02)) {
      this._camTween = {
        fromPos: [...this._camCur.pos],
        fromTgt: [...this._camCur.tgt],
        fromFov: this._camCur.fov,
        toPos: [...tg.pos],
        toTgt: [...tg.tgt],
        toFov: tg.fov,
        key: k,
        t: 0,
        dur: (k === 'closeup' || this.camKey === 'closeup') ? 0.48 : 0.62
      };
    }
    this.camKey = k;
    document.querySelectorAll('[data-a3d-cam]').forEach(b => b.classList.toggle('on', b.dataset.a3dCam === k));
    this.wake?.(950);
    if (this.active && this.ready && !this._raf && !document.hidden) {
      this._lastFrame = 0;
      this._raf = requestAnimationFrame(() => this._loop());
    }
    if (!silent && changed) SFX.play('tap');
  },
  setCam(k, autoMs = 0) {
    clearTimeout(this._camTimer); this._camTimer = null;
    this.setCamera(k);
    if (autoMs > 0 && k !== 'battle') this._camTimer = setTimeout(() => this.setCamera('battle'), autoMs);
  },
  returnToBattleCam() {
    clearTimeout(this._camTimer); this._camTimer = null;
    this._shake = 0;
    const needWait = this.camKey !== 'battle';
    if (needWait) this.setCamera('battle');
    return needWait;
  },
  setSpectateMode(on, pov = 'orbit') {
    this._specMode = Boolean(on);
    this._specPov = ['orbit', 'host', 'guest'].includes(pov) ? pov : 'orbit';
    this._specPaused = false;
    this._specOrbitDrag = false;
    this._camTween = null;
    if (this._specMode) {
      const _mob = Math.min(window.innerWidth, window.innerHeight) <= 520;
      this._specTheta = 0;
      this._camTheta = 0;
      this._camRad = _mob ? 12.8 : 11.9;
      this._camH = _mob ? 11.4 : 10.6;
      document.querySelectorAll('#a3d-spec-bar [data-spec-pov]').forEach(b => b.classList.toggle('on', b.dataset.specPov === this._specPov));
      const _pb = document.getElementById('a3d-spec-pause');
      if (_pb) { _pb.textContent = '暫停'; _pb.classList.remove('on'); }
      this._bindSpecOrbitDrag();
      this.wake(900);
    } else {
      this._camTheta = NaN;
      Object.values(this._slotObjs || {}).forEach(so => { if (so?.unitGrp) so.unitGrp.rotation.y = 0; });
      this.setCamera('battle', 2, true);
    }
  },
  setSpectatePov(pov) {
    if (!this._specMode || !['orbit', 'host', 'guest'].includes(pov)) return;
    if (pov === 'orbit' && this._specPov !== 'orbit' && Number.isFinite(this._camTheta)) {
      this._specTheta = this._camTheta;
    }
    this._specPov = pov;
    this._camTween = null;
    this.wake(950);
  },
  setSpectatePaused(p) {
    this._specPaused = Boolean(p);
    const _pb = document.getElementById('a3d-spec-pause');
    if (_pb) { _pb.textContent = this._specPaused ? '繼續' : '暫停'; _pb.classList.toggle('on', this._specPaused); }
    if (!this._specPaused && this._specMode) this.wake(900);
  },
  _bindSpecOrbitDrag() {
    const host = document.getElementById('ar-3d-host');
    if (!host || host.dataset.specDrag) return;
    host.dataset.specDrag = '1';
    let down = false, lx = 0, ly = 0, sx = 0, sy = 0;
    host.addEventListener('pointerdown', ev => {
      if (!this._specMode || this._specPov !== 'orbit' || ev.button > 0) return;
      if (ev.target.closest('button, #a3d-hud, #spec-hands, #pop')) return;
      down = true; sx = lx = ev.clientX; sy = ly = ev.clientY;
    });
    addEventListener('pointermove', ev => {
      if (!down || !this._specMode) return;
      const dx = ev.clientX - lx;
      lx = ev.clientX; ly = ev.clientY;
      if (!this._specOrbitDrag && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) this._specOrbitDrag = true;
      if (this._specOrbitDrag) { this._specTheta = (this._specTheta || 0) - dx * 0.008; this.wake(500); }
    }, { passive: true });
    const end = () => { if (down) { down = false; this._specOrbitDrag = false; } };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  },
  sleep() { this.setActive(false); },
  wake(ms = 1400) { /* ptcg-v68-wake */ this._wakeUntil = Math.max(this._wakeUntil || 0, performance.now() + ms); if (this._idleTm) { clearTimeout(this._idleTm); this._idleTm = 0; } if (this.active && this.enabled && this.ready && !this._raf && !document.hidden) { this._lastFrame = 0; this._raf = requestAnimationFrame(() => this._loop()); } },
  init() {},
  setTurn(isOpp) { this._applyMood(isOpp ? 'opp' : 'mine', false); this.wake(1150); },
  burst(x, y, col = '#facc15', n = 14) {
    if (!this.ready || !this.active) return;
    this._setNdc(x, y); this._raycaster.setFromCamera(this._ndc, this.camera);
    const h = this._raycaster.intersectObject(this._matMesh, false)[0];
    const p = h ? h.point : { x:0, y:0.4, z:0 };
    this._spawnParticles(p.x, Math.max(0.35, p.y + 0.25), p.z, col, Math.min(n, 20), 3.8);
  },
  beam(x1, y1, x2, y2, col = '#38bdf8', n = 14) { this.burst(x2, y2, col, n); },
  fxCoin(heads = true, opts = {}) { return this.fxCoinToss(Boolean(heads), opts); },

  _getContactShadowTex() {
    if (this._shadowTex) return this._shadowTex;
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(2,6,23,0.62)');
    g.addColorStop(0.55, 'rgba(2,6,23,0.28)');
    g.addColorStop(1, 'rgba(2,6,23,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    const tex = new this.THREE.CanvasTexture(c);
    tex.generateMipmaps = false; tex.minFilter = this.THREE.LinearFilter;
    this._shadowTex = tex;
    return tex;
  },

  _makeCoinFaceTex(isHeads) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d'), cx = 256, cy = 256, r = 248;
    if (isHeads) {
      // Gold embossed Pokéball crest
      const bg = ctx.createRadialGradient(180, 150, 24, cx, cy, r);
      bg.addColorStop(0, '#fef9c3');
      bg.addColorStop(0.32, '#facc15');
      bg.addColorStop(0.76, '#ca8a04');
      bg.addColorStop(1, '#713f12');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      // Outer milled ring
      ctx.lineWidth = 18; ctx.strokeStyle = '#fef08a'; ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = '#854d0e'; ctx.beginPath(); ctx.arc(cx, cy, 206, 0, Math.PI * 2); ctx.stroke();
      // Radial sheen ticks
      ctx.save(); ctx.translate(cx, cy);
      for (let i = 0; i < 36; i++) {
        ctx.rotate(Math.PI * 2 / 36);
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(113,63,18,0.25)';
        ctx.fillRect(-3, -214, 6, 16);
      }
      // Subtle sunburst rays
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI * 2 / 12);
        ctx.fillStyle = 'rgba(254,249,195,0.16)';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-18, -196); ctx.lineTo(18, -196); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // Crisp Pokéball emblem
      const pr = 128;
      ctx.save(); ctx.translate(cx, cy);
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.fillStyle = '#fef3c7'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, pr, Math.PI, 0); ctx.closePath();
      const topG = ctx.createLinearGradient(0, -pr, 0, 0);
      topG.addColorStop(0, '#ef4444'); topG.addColorStop(1, '#991b1b');
      ctx.fillStyle = topG; ctx.fill();
      ctx.lineWidth = 22; ctx.strokeStyle = '#451a03'; ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#451a03'; ctx.fillRect(-pr, -13, pr * 2, 26);
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fillStyle = '#451a03'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fillStyle = '#fef9c3'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#ca8a04'; ctx.stroke();
      ctx.restore();
    } else {
      // Dark-platinum / silver embossed emblem (clean Pokéball silhouette + 8-point star)
      const bg = ctx.createRadialGradient(184, 156, 20, cx, cy, r);
      bg.addColorStop(0, '#e2e8f0');
      bg.addColorStop(0.28, '#94a3b8');
      bg.addColorStop(0.72, '#334155');
      bg.addColorStop(1, '#0f172a');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 18; ctx.strokeStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = '#0f172a'; ctx.beginPath(); ctx.arc(cx, cy, 206, 0, Math.PI * 2); ctx.stroke();
      // Milled notches
      ctx.save(); ctx.translate(cx, cy);
      for (let i = 0; i < 36; i++) {
        ctx.rotate(Math.PI * 2 / 36);
        ctx.fillStyle = i % 2 ? 'rgba(241,245,249,0.28)' : 'rgba(15,23,42,0.45)';
        ctx.fillRect(-3, -214, 6, 16);
      }
      // Subtle geometric ring + 8-point platinum star
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(226,232,240,0.45)';
      ctx.beginPath(); ctx.arc(0, 0, 156, 0, Math.PI * 2); ctx.stroke();
      const drawStar = (pts, outer, inner, fill) => {
        ctx.beginPath();
        for (let i = 0; i < pts * 2; i++) {
          const a = (i * Math.PI) / pts - Math.PI / 2, rad = i % 2 ? inner : outer;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      };
      drawStar(8, 146, 56, 'rgba(203,213,225,0.22)');
      // Clean embossed Pokéball silhouette inside
      ctx.lineWidth = 14; ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-96, 0); ctx.lineTo(-28, 0); ctx.moveTo(28, 0); ctx.lineTo(96, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fillStyle = '#0f172a'; ctx.fill(); ctx.stroke();
      drawStar(4, 18, 6, '#e2e8f0');
      ctx.restore();
    }
    return this._makeCrispTex(c);
  },

  _makeCoinRimTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64;
    const ctx = c.getContext('2d');
    for (let x = 0; x < 512; x += 4) {
      ctx.fillStyle = (x / 4) % 2 === 0 ? '#fef08a' : '#a16207';
      ctx.fillRect(x, 0, 4, 64);
    }
    const tex = new this.THREE.CanvasTexture(c);
    tex.colorSpace = this.THREE.SRGBColorSpace;
    tex.wrapS = this.THREE.RepeatWrapping; tex.wrapT = this.THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false; tex.minFilter = this.THREE.LinearFilter;
    return tex;
  },

  _ensureCoinMesh() {
    const THREE = this.THREE;
    if (this._coinState.grp) return this._coinState;
    const rimTex = this._makeCoinRimTex();
    const headsTex = this._makeCoinFaceTex(true);
    const tailsTex = this._makeCoinFaceTex(false);
    const sideRimMat = new THREE.MeshStandardMaterial({
      color: '#facc15', map: rimTex, bumpMap: rimTex, bumpScale: 0.04,
      metalness: 0.85, roughness: 0.22
    });
    const headsFaceMat = new THREE.MeshStandardMaterial({
      map: headsTex, metalness: 0.68, roughness: 0.22
    });
    const tailsFaceMat = new THREE.MeshStandardMaterial({
      map: tailsTex, metalness: 0.78, roughness: 0.26
    });
    [sideRimMat, headsFaceMat, tailsFaceMat].forEach(m => { m.transparent = true; m.opacity = 1; });
    const geo = new THREE.CylinderGeometry(0.68, 0.68, 0.095, 48);
    const mesh = new THREE.Mesh(geo, [sideRimMat, headsFaceMat, tailsFaceMat]);
    const grp = new THREE.Group(); grp.add(mesh); grp.visible = false;
    this.overlayScene.add(grp);

    const shGeo = new THREE.PlaneGeometry(1.72, 1.72);
    const shMat = new THREE.MeshBasicMaterial({ map: this._getContactShadowTex(), transparent: true, opacity: 0.55, depthWrite: false });
    const shadow = new THREE.Mesh(shGeo, shMat);
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, MAT_Y + 0.014, 0.35); shadow.visible = false;
    this.scene.add(shadow);

    this._coinState = { grp, mesh, shadow, spinning: false, holding: false, token: 0 };
    return this._coinState;
  },

  clearCoin(fadeMs = 200) {
    const cs = this._coinState;
    if (!cs) return;
    cs.token++;
    cs.spinning = false;
    cs.holding = false;
    if (typeof cs.resolve === 'function') { const fn = cs.resolve; cs.resolve = null; fn(); }
    if (!cs.grp) return;
    const grp = cs.grp, mesh = cs.mesh, sh = cs.shadow;
    if (fadeMs <= 0) {
      grp.visible = false;
      if (sh) sh.visible = false;
      grp.scale.setScalar(1);
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => { m.opacity = 1; });
      this.wake?.(120);
      return;
    }
    if (!grp.visible) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const tok = cs.token;
    this.wake(fadeMs + 120);
    this._anims.push({
      t: 0, dur: Math.max(0.08, fadeMs / 1000),
      update: u => {
        if (cs.token !== tok) return;
        const a = 1 - u;
        mats.forEach(m => { m.opacity = a; });
        grp.scale.setScalar(1 - u * 0.16);
        if (sh) sh.material.opacity = 0.5 * a;
      },
      done: () => {
        if (cs.token !== tok) return;
        grp.visible = false;
        if (sh) sh.visible = false;
        grp.scale.setScalar(1);
        mats.forEach(m => { m.opacity = 1; });
      }
    });
  },

  fxCoinToss(heads = true, opts = {}) {
    if (!this.ready || !this.active) return Promise.resolve(heads);
    const side = opts?.side === 'a' ? 'a' : 'p';
    const cs = this._ensureCoinMesh();
    const prevResolve = cs.resolve;
    cs.resolve = null;
    if (typeof prevResolve === 'function') prevResolve();
    const tok = ++cs.token;
    cs.spinning = true; cs.holding = false;
    const { grp, mesh, shadow } = cs;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(m => { m.opacity = 1; });
    grp.visible = true; grp.scale.setScalar(1);
    if (shadow) { shadow.visible = true; shadow.material.opacity = 0.25; }

    const startY = MAT_Y + 0.26;
    const startZ = side === 'a' ? -3.85 : 3.85;
    const midZ   = side === 'a' ? -0.95 : 0.95;
    const apexY  = 3.28, landY = MAT_Y + 0.06, landZ = 0.0;
    const spinSign = side === 'a' ? 1 : -1;
    const targetRotX = spinSign * (heads ? Math.PI * 12 : Math.PI * 13);
    const totalDur = 1.56; // 0.40 launch + 0.30 fall + 0.24 bounce + 0.36 hold + 0.26 auto-fade vanish
    let landed = false, resolved = false, fbTimer = 0;

    this.wake(2200);
    SFX.play('coinLaunch');
    return new Promise(res => {
      const settle = () => {
        if (resolved) return;
        resolved = true;
        if (fbTimer) { clearTimeout(fbTimer); fbTimer = 0; }
        if (cs.resolve === settle) cs.resolve = null;
        res(heads);
      };
      cs.resolve = settle;
      fbTimer = setTimeout(() => {
        if (cs.token === tok) {
          cs.spinning = false; cs.holding = false;
          grp.visible = false;
          if (shadow) shadow.visible = false;
          grp.scale.setScalar(1);
          mats.forEach(m => { m.opacity = 1; });
        }
        settle();
      }, Math.ceil(totalDur * 1000) + 450);
      this._anims.push({
        t: 0, dur: totalDur,
        update: u => {
          if (cs.token !== tok) { settle(); return; }
          const t = u * totalDur;
          let y = landY, z = landZ, rotX = targetRotX, rotZ = 0, alpha = 1, sc = 1;

          if (t < 0.40) {
            const p = t / 0.40, ep = 1 - Math.pow(1 - p, 2.15);
            y = startY + (apexY - startY) * ep;
            z = startZ + (midZ - startZ) * p;
            rotX = targetRotX * (p * 0.62);
            rotZ = Math.sin(p * Math.PI * 3) * 0.14;
          } else if (t < 0.70) {
            const p = (t - 0.40) / 0.30;
            y = apexY + (landY - apexY) * (p * p);
            z = midZ + (landZ - midZ) * (1 - Math.pow(1 - p, 1.6));
            rotX = targetRotX * (0.62 + p * 0.38);
            rotZ = Math.sin((1 - p) * Math.PI * 2) * 0.11 * (1 - p);
          } else if (t < 0.94) {
            if (!landed) {
              landed = true;
              SFX.play('coinLand');
              this._spawnRing(0, MAT_Y + 0.08, landZ, '#fde047', 2.6);
              this._spawnParticles(0, MAT_Y + 0.14, landZ, heads ? '#facc15' : '#cbd5e1', 14, 3.0);
            }
            const p = (t - 0.70) / 0.24;
            if (p < 0.56) {
              const bp = p / 0.56;
              y = landY + Math.sin(bp * Math.PI) * 0.32;
              rotX = targetRotX + Math.sin(bp * Math.PI) * 0.15 * spinSign;
              rotZ = Math.sin(bp * Math.PI) * 0.07;
            } else {
              const bp = (p - 0.56) / 0.44;
              y = landY + Math.sin(bp * Math.PI) * 0.09;
              rotX = targetRotX + Math.sin(bp * Math.PI) * 0.05 * spinSign;
              rotZ = Math.sin(bp * Math.PI) * -0.035;
            }
          } else if (t < 1.30) {
            y = landY; z = landZ; rotX = targetRotX; rotZ = 0;
            if (!resolved && t >= 1.22) settle();
          } else {
            settle();
            const fp = Math.min(1, (t - 1.30) / 0.26);
            alpha = 1 - fp;
            sc = 1 - fp * 0.18;
            y = landY + fp * 0.12;
          }

          grp.position.set(0, y, z);
          grp.rotation.set(rotX, 0, rotZ);
          grp.scale.setScalar(sc);
          mats.forEach(m => { m.opacity = alpha; });

          if (shadow) {
            const hNorm = Math.max(0, Math.min(1, (y - landY) / (apexY - landY)));
            shadow.position.set(0, MAT_Y + 0.014, z);
            shadow.scale.setScalar((0.95 - hNorm * 0.45) * sc);
            shadow.material.opacity = (0.56 - hNorm * 0.38) * alpha;
          }
        },
        done: () => {
          settle();
          if (cs.token !== tok) return;
          cs.spinning = false; cs.holding = false;
          grp.visible = false;
          if (shadow) shadow.visible = false;
          grp.scale.setScalar(1);
          mats.forEach(m => { m.opacity = 1; });
        }
      });
    });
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
    const _fp = document.getElementById('ar-fps')?.parentElement;
    if (_fp && _fp.id !== 'ar-root' && !_fp.classList.contains('arena-wrap')) _fp.classList.add('a3d-legacy-hide');
    const mk = (id, tag, fn) => { if (!document.getElementById(id)) { const el = document.createElement(tag); el.id = id; fn?.(el); } };
    mk('ar-3d-host', 'div', el => root.prepend(el));
    mk('a3d-drawer-mask', 'div', el => { el.onclick = () => document.body.classList.remove('ar3d-drawer-open'); root.append(el); });
    mk('a3d-lens', 'div', el => root.append(el));
    mk('a3d-hud', 'div', hud => {
      hud.innerHTML = `<div class="a3d-top-l"><span class="a3d-pill cyan mono" id="a3d-turn">T0</span><span class="a3d-pill gold mono"><span id="a3d-tm">60s</span><span class="a3d-tm-bar"><i id="a3d-tmb"></i></span></span></div><div id="a3d-spec-bar"><button type="button" class="a3d-btn on" data-spec-pov="orbit">環繞</button><button type="button" class="a3d-btn" data-spec-pov="host">房主</button><button type="button" class="a3d-btn" data-spec-pov="guest">客方</button><button type="button" class="a3d-btn" id="a3d-spec-pause">暫停</button></div><div class="a3d-top-r"><button type="button" class="a3d-btn ico" id="a3d-sfx">${SFX.muted ? '靜音' : '音效'}</button><button type="button" class="a3d-btn ico" id="a3d-exit-btn" data-a="toLobby">退出</button></div><div class="a3d-primary-wrap"><button type="button" class="a3d-end-btn" id="a3d-primary-btn">結束回合</button></div>`;
      root.append(hud);
      hud.querySelectorAll('[data-a3d-cam]').forEach(b => b.onclick = () => this.setCamera(b.dataset.a3dCam));
      hud.querySelectorAll('[data-spec-pov]').forEach(b => b.onclick = () => this.E?.setSpectatePov?.(b.dataset.specPov));
      document.getElementById('a3d-spec-pause')?.addEventListener?.('click', () => this.setSpectatePaused(!this._specPaused));
      document.getElementById('a3d-sfx').onclick = e => { e.currentTarget.textContent = SFX.toggle() ? '靜音' : '音效'; };
      document.getElementById('a3d-drawer-btn')?.addEventListener?.('click', () => { const open = document.body.classList.toggle('ar3d-drawer-open'); SFX.play(open ? 'uiTap' : 'uiCancel'); });
      document.getElementById('a3d-dis-btn')?.addEventListener?.('click', () => document.querySelector('[data-a="disView"][data-v="p"]')?.click());
      document.getElementById('a3d-primary-btn').onclick = () => { const g = this.E?.G; if (!g) return; SFX.unlock(); SFX.play('uiConfirm'); if (g.ph === 'setup') this.E.confirmSetup(); else if (g.ph === 'main' && !g.pendingPromote) document.getElementById('btn-end')?.click(); };
    });
    if (!document.body.dataset.a3dSfxDeleg) {
      document.body.dataset.a3dSfxDeleg = '1';
      document.addEventListener('click', e => {
        const el = e.target?.closest?.('button, [data-a], [data-a3d-cam], .a3d-btn, .a3d-end-btn, .btn, .m-close, .close');
        if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('disabled')) return;
        if (el.id === 'a3d-sfx') return;
        if (performance.now() - SFX._lastPlayAt < 55) return;
        const a = el.dataset?.a || '';
        const isCancel = el.classList.contains('btn-err') || el.classList.contains('btn-cancel') || ['closePop', 'bsCancel', 'cancelSwap', 'toLobby', 'closeM'].includes(a) || el.matches('.m-close, .close');
        SFX.play(isCancel ? 'uiCancel' : (el.classList.contains('btn-p') || el.classList.contains('a3d-end-btn') || a === 'atk' || a === 'confirm') ? 'uiConfirm' : 'uiTap');
      }, true);
    }
    const hand = document.getElementById('p-hand');
    if (hand && !hand.dataset.a3dFx) {
      hand.dataset.a3dFx = '1';
      hand.addEventListener('pointermove', e => { const hc = e.target.closest('.hcard'); if (!hc) return; const r = hc.getBoundingClientRect(); if (r.width) { hc.style.setProperty('--mx', Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)) + '%'); hc.style.setProperty('--my', Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)) + '%'); } });
      hand.addEventListener('pointerover', e => {
        const hc = e.target.closest('.hcard');
        if (hc) {
          if (hc.classList.contains('can') || this.E?.canPlay?.(+hc.dataset.hi)) SFX.play('hoverSlot');
          if (innerHeight > 520 && innerWidth >= 900) this.showLens(hc.dataset.cid);
        }
      });
      hand.addEventListener('pointerout', e => { if (!e.relatedTarget?.closest?.('.hcard')) this.hideLens(); });
      hand.addEventListener('pointerdown', e => { SFX.unlock(); if (e.target.closest('.hcard')) SFX.play('pickup'); this.hideLens(); });
    }
  },
  showLens(cid) { const ln = document.getElementById('a3d-lens'); if (ln && cid && this.V && this.DB?.[cid]) { ln.innerHTML = this.V.cardDetail(cid, 0, ''); ln.classList.add('open'); } },
  hideLens() { document.getElementById('a3d-lens')?.classList.remove('open'); },
  layoutHand(handEl) {
    if (!handEl || !this.active) return;
    layoutHandStrip(handEl);
  },
  _syncHud(g) {
    const tEl = document.getElementById('a3d-turn'); if (!tEl || !g) return;
    const isOpp = isOppPhase(g);
    const isMyPromo = (g.mode === 'pvp' && g.pendingPromote === this.E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
    const isOppPromo = Boolean(g.pendingPromote && !isMyPromo);
    const lbl = g.ph === 'setup' ? '擺陣' : isMyPromo ? '補位' : isOppPromo ? '對手補位' : isOpp ? (g.mode === 'pvp' ? '對手' : '電腦') : g.ph === 'over' ? '結束' : '我方';
    tEl.textContent = `第${g.t}回 · ${lbl}`;
    tEl.className = 'a3d-pill mono ' + ((isOpp || isOppPromo) && !isMyPromo ? 'red' : g.ph === 'setup' ? 'ok' : 'cyan');
    const tm = document.getElementById('a3d-tm'), tmb = document.getElementById('a3d-tmb');
    if (tm) tm.textContent = Math.min(60, Math.max(0, g.tm ?? 60)) + 's';
    if (tmb) { tmb.style.transform = `scaleX(${Math.max(0, Math.min(1, (g.tm ?? 60) / 60))})`; tmb.classList.toggle('low', (g.tm ?? 60) <= 12); }
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const _pre = Boolean(g.mode === 'pvp' && g.ph === 'setup' && !g.firstChosen);
    
    const pb = document.getElementById('a3d-primary-btn');
    if (pb) {
      if (g.ph === 'setup') {
        const mr = g.mode === 'pvp' && g.p.prz.length > 0;
        pb.textContent = mr ? '已準備' : '準備完成'; pb.className = 'a3d-end-btn ok'; pb.disabled = !g.p.act || mr;
      } else {
        pb.textContent = isOppPromo ? '等待對手補位' : '結束回合';
        pb.className = 'a3d-end-btn';
        pb.disabled = g.ph !== 'main' || this.E.busy || isMyPromo || isOppPromo;
      }
    }
    this._syncGuide(g);
  },
  _syncGuide(g) {
    let el = document.getElementById('a3d-guide');
    if (!el) {
      el = document.createElement('div');
      el.id = 'a3d-guide';
      const hud = document.getElementById('a3d-hud') || document.body;
      hud.appendChild(el);
    }
    if (!g || !this.active || g.ph === 'over') { el.classList.remove('on'); return; }
    const E = this.E, V = this.V;
    const isMyPromo = (g.mode === 'pvp' && g.pendingPromote === E?._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
    const inSetupEdit = Boolean(g.ph === 'setup' && !(g.mode === 'pvp' && g.p?.prz?.length > 0));
    const preCoin = Boolean(g.mode === 'pvp' && g.ph === 'setup' && !g.firstChosen);
    let msg = '', tone = 'gold';
    if (this._dropTgs.size) {
      if (this._dropTgs.has('CAST')) { msg = '✨ 拖到中央發光區放開即可發動卡牌'; tone = 'gold'; }
      else if ([...this._dropTgs].some(k => k.startsWith('a-'))) { msg = '🎯 拖到發光的對手寶可夢放開即可指定'; tone = 'cyan'; }
      else { msg = '👇 拖到發光的我方格子放開即可放置 / 附著'; tone = 'gold'; }
    } else if (V?.boardSel) {
      if (V.boardSel.kind === 'spread') { msg = `🎯 點擊對手備戰寶可夢分配傷害（剩餘 ${V.boardSel.rem?.() ?? 0}）`; tone = 'cyan'; }
      else { msg = `🎯 ${V.boardSel.title || '請點擊場上發光的目標寶可夢'}`; tone = 'cyan'; }
    } else if (isMyPromo) {
      msg = '⚡ 戰鬥寶可夢已氣絕！請點擊或拖拉 1 隻【備戰寶可夢】上場'; tone = 'warn';
    } else if (V?.swapMode) {
      msg = '🔄 撤退中：請點擊或拖拉 1 隻【備戰寶可夢】替換上場'; tone = 'cyan';
    } else if (g.candy) {
      msg = '🍬 神奇糖果就緒：請拖拉對應【2 階進化卡】到基礎寶可夢身上'; tone = 'gold';
    } else if (inSetupEdit && !preCoin) {
      msg = g.p?.act
        ? (((typeof g !== 'undefined' && (g?.mode !== 'pvp' || g?.firstChosen) && g?.mullNote) ? g.mullNote + ' ｜ ' : '') + '可擺備戰 · 按準備')
        : (((typeof g !== 'undefined' && (g?.mode !== 'pvp' || g?.firstChosen) && g?.mullNote) ? g.mullNote + ' ｜ ' : '') + '拖基礎怪到戰鬥場');
      tone = g.p?.act ? 'ok' : 'gold';
    }
    if (msg) { el.textContent = msg; el.dataset.tone = tone; el.classList.add('on'); }
    else { el.classList.remove('on'); }
  },

  _buildScene() {
    const THREE = this.THREE, host = document.getElementById('ar-3d-host'); host.innerHTML = '';
    const rdr = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power', alpha: false, stencil: false});
    rdr.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    rdr.outputColorSpace = THREE.SRGBColorSpace; rdr.toneMapping = THREE.ACESFilmicToneMapping; rdr.toneMappingExposure = 1.22;
    rdr.shadowMap.enabled = false; rdr.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(rdr.domElement); this.renderer = rdr;

    const scene = new THREE.Scene(); scene.background = new THREE.Color(BOARD_THEMES.blue.bg); scene.fog = new THREE.FogExp2(BOARD_THEMES.blue.fog, 0.014); this.scene = scene;
    const overlayScene = new THREE.Scene(); this.overlayScene = overlayScene;
    overlayScene.add(new THREE.AmbientLight('#dbeafe', 0.9));
    overlayScene.add(new THREE.HemisphereLight('#93c5fd', '#0f172a', 0.9));
    const ovKey = new THREE.DirectionalLight('#fff8eb', 1.85); ovKey.position.set(4.5, 16.5, 8.5); overlayScene.add(ovKey);
    const ovRim = new THREE.DirectionalLight('#60a5fa', 0.85); ovRim.position.set(-7, 6.5, -10); overlayScene.add(ovRim);
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 85); cam.position.set(...CAMS.battle.pos); cam.lookAt(...CAMS.battle.tgt); this.camera = cam;
    this._pGeo = new THREE.SphereGeometry(0.065, 6, 6);

    this._hemi = new THREE.HemisphereLight(BOARD_THEMES.blue.hemiSky, BOARD_THEMES.blue.hemiGnd, 1.45); scene.add(this._hemi);
    const key = new THREE.DirectionalLight('#ffffff', 1.95); key.position.set(4.5, 16.5, 8.5);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left:-9.5, right:9.5, top:7.5, bottom:-7.5, near:4, far:32 }); key.shadow.bias = -0.0005; scene.add(key);
    const rim = new THREE.DirectionalLight('#bae6fd', 1.0); rim.position.set(-7, 6.5, -10); scene.add(rim);
    const tlL = new THREE.PointLight('#38bdf8', 3.4, 24, 1.4); tlL.position.set(-7.6, 1.9, 0);
    const tlR = new THREE.PointLight('#38bdf8', 3.4, 24, 1.4); tlR.position.set(7.6, 1.9, 0);
    scene.add(tlL, tlR); this._turnLights = [tlL, tlR];

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), new THREE.MeshBasicMaterial({ color: BOARD_THEMES.blue.floorMid })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.95; scene.add(floor); this._floorMesh = floor;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(MAT_W + 1.6, 0.92, MAT_D + 1.6), new THREE.MeshStandardMaterial({ color:'#cbd5e1', roughness:0.38, metalness:0.25 }));
    plinth.position.y = -0.49; plinth.receiveShadow = true; scene.add(plinth);
    const bezelMat = new THREE.MeshStandardMaterial({ color:'#f1f5f9', roughness:0.28, metalness:0.18 });
    [[MAT_W + .9, .26, .44, 0, .10, -(MAT_D / 2 + .22)], [MAT_W + .9, .26, .44, 0, .10, MAT_D / 2 + .22], [.44, .26, MAT_D, -(MAT_W / 2 + .22), .10, 0], [.44, .26, MAT_D, MAT_W / 2 + .22, .10, 0]]
      .forEach(([w, h, d, x, y, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bezelMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); });
    const brassMat = new THREE.MeshStandardMaterial({ color:'#facc15', roughness:0.25, metalness:0.55 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const c = new THREE.Mesh(new THREE.BoxGeometry(.64, .32, .64), brassMat); c.position.set(sx * (MAT_W / 2 + .22), .13, sz * (MAT_D / 2 + .22)); c.castShadow = true; scene.add(c); });

    this._ledMat = new THREE.MeshStandardMaterial({ color:'#38bdf8', emissive:'#38bdf8', emissiveIntensity:2.3, roughness:0.2 });
    [[MAT_W - .1, .045, .09, 0, .25, -(MAT_D / 2 + .06)], [MAT_W - .1, .045, .09, 0, .25, MAT_D / 2 + .06], [.09, .045, MAT_D - .1, -(MAT_W / 2 + .06), .25, 0], [.09, .045, MAT_D - .1, MAT_W / 2 + .06, .25, 0]]
      .forEach(([w, h, d, x, y, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this._ledMat); l.position.set(x, y, z); scene.add(l); });

    /* Pre-render BOTH Tournament Blue AND Crimson Opponent-Turn Playmat Textures */
    this._matTexBlue = this._makePlaymatTexture('blue');
    this._matTexRed  = this._makePlaymatTexture('red');
    this._matBump    = this._makeBumpTexture();
    this._boardTheme = createBoardThemeController({
      THREE, scene, hemi: this._hemi, ledMat: this._ledMat, turnLights: this._turnLights,
      texBlue: this._matTexBlue, texRed: this._matTexRed, matD: MAT_D, matY: MAT_Y
    });
    this._floorMat = this._boardTheme.floorMaterial;
    if (this._floorMesh) this._floorMesh.material = this._floorMat;
    this._matMat = this._boardTheme.matMaterial;
    this._matMesh = new THREE.Mesh(new THREE.PlaneGeometry(MAT_W, MAT_D), this._matMat);
this._matMesh.rotation.x = -Math.PI / 2; this._matMesh.position.y = MAT_Y; this._matMesh.receiveShadow = true; this._matMesh.userData = { role:'mat' };
    scene.add(this._matMesh);

    this._wipePlane = new THREE.Mesh(new THREE.PlaneGeometry(MAT_W, 1.4), new THREE.MeshBasicMaterial({ color:'#38bdf8', transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
    this._wipePlane.rotation.x = -Math.PI / 2; this._wipePlane.position.y = MAT_Y + 0.012; this._wipePlane.visible = false; scene.add(this._wipePlane);
    this._backTex = this._makeCardBackTex();

    /* Full-Playmat Perimeter Glow for Global CAST / Stadium Cards (Drop Anywhere on Tabletop!) */
    const castGrp = new THREE.Group(); castGrp.position.set(0, MAT_Y + 0.018, 0);
    const castEdgeMat = new THREE.MeshBasicMaterial({ color:'#fde047', transparent:true, opacity:0.85, blending:THREE.AdditiveBlending, depthWrite:false });
    const tM = 0.14, mw = MAT_W - 0.34, md = MAT_D - 0.34;
    [[mw, tM, 0, -md / 2], [mw, tM, 0, md / 2], [tM, md, -mw / 2, 0], [tM, md, mw / 2, 0]]
      .forEach(([bw, bd, ox, oz]) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), castEdgeMat); s.rotation.x = -Math.PI / 2; s.position.set(ox, 0.002, oz); castGrp.add(s); });
    castGrp.visible = false; scene.add(castGrp);
    this._matCastGlow = castGrp; this._matCastGlowMat = castEdgeMat;

    /* Build 12 Field Slots (Glowing Highlight Borders Only — Zero Dashed Lines!) */
    Object.entries(SLOT_POS).forEach(([k, p]) => {
      const w = CW * p.s, h = CH * p.s, fg = new THREE.Group(); fg.position.set(p.x, MAT_Y + 0.015, p.z);
      const gm = new THREE.MeshBasicMaterial({ color:'#facc15', transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }), t = 0.075;
      [[w + t * 2, t, 0, -(h / 2 + t / 2)], [w + t * 2, t, 0, h / 2 + t / 2], [t, h, -(w / 2 + t / 2), 0], [t, h, w / 2 + t / 2, 0]]
        .forEach(([bw, bd, ox, oz]) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), gm); s.rotation.x = -Math.PI / 2; s.position.set(ox, 0, oz); fg.add(s); });
      const fillG = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color:'#facc15', transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
      fillG.rotation.x = -Math.PI / 2; fg.add(fillG);
      scene.add(fg);
      const hp = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.22, h + 0.26), new THREE.MeshBasicMaterial({ transparent:true, opacity:0, depthWrite:false }));
      hp.rotation.x = -Math.PI / 2; hp.position.set(p.x, MAT_Y + 0.04, p.z); hp.userData = { slotKey:k, role:'slot' }; scene.add(hp);
      const ug = new THREE.Group(); ug.position.set(p.x, MAT_Y + 0.03, p.z); scene.add(ug);
      const isExtra = /^[pa]-ben-[567]$/.test(k);
      const padKind = k.endsWith('-act') ? 'act' : 'ben';
      const basePad = new THREE.Mesh(
        new THREE.PlaneGeometry(w + 0.08, h + 0.08),
        new THREE.MeshBasicMaterial({ map: this._getSlotPadTex(padKind), transparent: true, depthWrite: false })
      );
      basePad.rotation.x = -Math.PI / 2;
      basePad.position.set(p.x, MAT_Y + 0.009, p.z);
      basePad.visible = !isExtra;
      scene.add(basePad);
      this._slotObjs[k] = { key:k, pos:{ ...p }, baseS:p.s, curX:p.x, curZ:p.z, curScale:1, tgtX:p.x, tgtZ:p.z, tgtScale:1, w, h, basePad, extraPad:isExtra ? basePad : null, frameGrp:fg, glowMat:gm, fillMat:fillG.material, hitPlane:hp, unitGrp:ug, uid:null, cid:null, enSig:'', toolId:'', cond:null, abUsed:false, topGrp:null, enGrp:null, hudSprite:null, condGrp:null, spreadSprite:null, swapAnim:null };
    });

    /* Decks, Discard Wells, 2x3 Physical Prize Cards (Zero Extra Prize Text Label!) */
    this._decks = {}; this._discards = {};
    ['a', 'p'].forEach(sd => {
      const dp = DECK_POS[sd], dg = new THREE.Group(); dg.position.set(dp.x, MAT_Y, dp.z);
      const sideM = new THREE.MeshStandardMaterial({ color:'#e2e8f0', roughness:0.72 });
      const stack = this._makeRoundedBackCard(0.86, 1.20, 0.42, sd === 'a');
      stack.position.y = 0.21; stack.traverse(o => { o.userData = { ...(o.userData || {}), role:'deck', side:sd }; }); dg.add(stack);
      const dLbl = this._makeBadgeSprite('牌庫 60', '#091326', '#facc15', 0.78); dLbl.position.set(0, 0.22, 0.96); dg.add(dLbl);
      scene.add(dg); this._decks[sd] = { stack, lbl:dLbl };

      const wp = DIS_POS[sd], wg = new THREE.Group(); wg.position.set(wp.x, MAT_Y, wp.z);
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.26), new THREE.MeshBasicMaterial({ map:this._getDiscardWellTex(), transparent:true, depthWrite:false })); wf.rotation.x = -Math.PI / 2; if (sd === 'a') wf.rotation.z = Math.PI; wf.position.y = 0.014; wf.userData = { role:'discard', side:sd }; wg.add(wf);
      const tc = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.20), new THREE.MeshStandardMaterial({ color:'#0f172a', roughness:0.4, transparent:true, alphaTest:0.35, opacity:1 })); tc.rotation.x = -Math.PI / 2; if (sd === 'a') tc.rotation.z = Math.PI; tc.position.y = 0.024; tc.visible = false; tc.userData = { role:'discard', side:sd }; wg.add(tc);
      const wl = this._makeBadgeSprite('棄牌 0', '#091326', '#cbd5e1', 0.78); wl.position.set(0, 0.22, 0.96); wg.add(wl);
      scene.add(wg); this._discards[sd] = { topCard:tc, lbl:wl, topId:'' };

      this._prizeMeshes[sd] = []; const baseZ = sd === 'a' ? -2.48 : 2.48;
      for (let i = 0; i < 6; i++) {
        const pBaseX = sd === 'a' ? 5.65 : -5.65; const pxOff = sd === 'a' ? ((i % 2) ? -0.42 : 0.42) : ((i % 2) ? 0.42 : -0.42); const pzOff = sd === 'a' ? (1 - Math.floor(i / 2)) * 1.03 : (Math.floor(i / 2) - 1) * 1.03;
        const pm = this._makeRoundedBackCard(0.68, 0.94, 0.024, sd === 'a');
        pm.position.set(pBaseX + pxOff, MAT_Y + 0.016, baseZ + pzOff);
        pm.visible = false; scene.add(pm); this._prizeMeshes[sd].push(pm);
      }
    });

    /* Flat Tabletop Stadium Slot (ZERO Pedestal, ZERO Tilted Floating Card!) */
    const sg = new THREE.Group(); sg.position.set(STA_POS.x, MAT_Y + 0.015, STA_POS.z);
    const sHit = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.56), new THREE.MeshBasicMaterial({ transparent:true, opacity:0, depthWrite:false }));
    sHit.rotation.x = -Math.PI / 2; sHit.position.y = 0.03; sHit.userData = { role:'stadium' }; sg.add(sHit);
    const sh = new THREE.Group(); sg.add(sh);
    const sl = this._makeBadgeSprite('', '#064e3b', '#6ee7b7', 0.72); sl.position.set(0, 0.22, 0.92); sl.visible = false; sg.add(sl);
    scene.add(sg); this._stadium = { grp:sg, holder:sh, lbl:sl, name:'', used:false };
    this._gxMarkers = {};
    ['a', 'p'].forEach(sd => {
      const gxG = new THREE.Group(); gxG.position.set(GX_POS[sd].x, MAT_Y + 0.02, GX_POS[sd].z); gxG.visible = false;
      const pivot = new THREE.Group(); gxG.add(pivot);
      scene.add(gxG);
      this._gxMarkers[sd] = { grp:gxG, pivot, kind:'', used:false, flipping:false };
    });

    /* Flat Semi-Stacked Opponent Hand Strip + Dedicated Count Badge Right Beside It */
    this._oppHandGroup = new THREE.Group(); this._oppHandGroup.position.set(0, 0.72, -5.66); scene.add(this._oppHandGroup);
    this._oppHandLbl = this._makeBadgeSprite('對手手牌 0', '#091326', '#facc15', 0.82);
    this._oppHandLbl.position.set(2.2, 0.74, -5.58); scene.add(this._oppHandLbl);

    this._raycaster = new THREE.Raycaster(); this._ndc = new THREE.Vector2();
    this._dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(MAT_Y + 1.15)); this._dragHit = new THREE.Vector3();
    this._bindCanvasEvents(rdr.domElement);
    addEventListener('resize', () => this._onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (this._idleTm) { clearTimeout(this._idleTm); this._idleTm = 0; } if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; } }
      else if (!document.hidden && this.active && this.enabled && this.ready) { this.wake(600); }
    });
  },
  _onResize() {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(320, isPortRot() ? innerHeight : innerWidth), h = Math.max(200, isPortRot() ? innerWidth : innerHeight);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },

  _applyMood(st, instant = false) {
    if (!this._boardTheme) return;
    this._boardTheme.setTheme(st, instant);
    if (!instant) this.wake(1150);
  },

  _makeBumpTexture() {
    const bc = document.createElement('canvas'); bc.width = 512; bc.height = 256; const bctx = bc.getContext('2d');
    bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 4200; i++) { const v = 112 + Math.floor(Math.random() * 34); bctx.fillStyle = `rgb(${v},${v},${v})`; bctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
    const bump = new this.THREE.CanvasTexture(bc); bump.wrapS = bump.wrapT = this.THREE.RepeatWrapping; bump.repeat.set(6, 4); return bump;
  },
  _getSlotPadTex(kind = 'ben') {
    kind = kind === 'act' ? 'act' : 'ben';
    if (!this._slotPadCache) this._slotPadCache = {};
    if (this._slotPadCache[kind]) return this._slotPadCache[kind];
    const c = document.createElement('canvas'); c.width = 256; c.height = 356;
    const ctx = c.getContext('2d');
    if (kind === 'act') {
      ctx.fillStyle = 'rgba(6,15,38,0.48)';
      rrect(ctx, 8, 8, 240, 340, 22); ctx.fill();
      ctx.strokeStyle = 'rgba(250,204,21,0.82)';
      ctx.lineWidth = 7;
      rrect(ctx, 8, 8, 240, 340, 22); ctx.stroke();
      ctx.fillStyle = 'rgba(254,240,138,0.68)';
      ctx.font = 'bold 44px "Noto Sans TC",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('戰鬥場', 128, 178);
    } else {
      ctx.fillStyle = 'rgba(6,15,38,0.46)';
      rrect(ctx, 8, 8, 240, 340, 22); ctx.fill();
      ctx.strokeStyle = 'rgba(147,197,253,0.52)';
      ctx.lineWidth = 6;
      rrect(ctx, 8, 8, 240, 340, 22); ctx.stroke();
      ctx.fillStyle = 'rgba(226,232,240,0.54)';
      ctx.font = 'bold 46px "Noto Sans TC",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('備戰', 128, 178);
    }
    const tex = new this.THREE.CanvasTexture(c);
    tex.colorSpace = this.THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this._slotPadCache[kind] = tex;
    return tex;
  },
  _makePlaymatTexture(theme = 'blue') {
    const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.58);
    const mt = (BOARD_THEMES[theme === 'red' ? 'red' : 'blue'] || BOARD_THEMES.blue).mat;
    g.addColorStop(0, mt.stops[0]); g.addColorStop(0.42, mt.stops[1]); g.addColorStop(0.78, mt.stops[2]); g.addColorStop(1, mt.stops[3]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = mt.grid; ctx.lineWidth = 1.6;
    for (let y = 0; y < H; y += 36) for (let x = 0; x < W; x += 48) ctx.strokeRect(x + ((y / 36) % 2) * 24, y, 22, 16);
    const lg = ctx.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(250,204,21,0)'); lg.addColorStop(0.5, 'rgba(254,240,138,0.95)'); lg.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, H / 2 - 4, W, 8);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(1, (H / MAT_D) / (W / MAT_W));
    ctx.strokeStyle = 'rgba(250,204,21,0.45)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 150, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(239,68,68,0.28)'; ctx.beginPath(); ctx.arc(0, 0, 140, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.24)'; ctx.beginPath(); ctx.arc(0, 0, 140, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(250,204,21,0.22)'; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(254,240,138,0.7)'; ctx.lineWidth = 7; ctx.stroke(); ctx.restore();
    ctx.strokeStyle = mt.border; ctx.lineWidth = 7; rrect(ctx, 26, 24, W - 52, H - 48, 28); ctx.stroke();

    const wx = x => ((x + MAT_W / 2) / MAT_W) * W, wz = z => ((z + MAT_D / 2) / MAT_D) * H;
    const drawPad = (x, z, w, d, lbl, col, rot180 = false) => {
      const pw = (w / MAT_W) * W, pd = (d / MAT_D) * H;
      ctx.fillStyle = 'rgba(6,15,38,0.46)'; rrect(ctx, wx(x) - pw / 2, wz(z) - pd / 2, pw, pd, 14); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 4; rrect(ctx, wx(x) - pw / 2, wz(z) - pd / 2, pw, pd, 14); ctx.stroke();
      if (lbl) { ctx.save(); ctx.translate(wx(x), wz(z)); if (rot180) ctx.rotate(Math.PI); ctx.fillStyle = 'rgba(226,232,240,0.45)'; ctx.font = 'bold 26px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, 0, 0); ctx.restore(); }
    };
    /* v117-dynamic-slot-pads: all active & bench pads rendered as smooth dynamic 3D meshes */
    drawPad(STA_POS.x, STA_POS.z, 1.05, 1.44, '競技場', 'rgba(52,211,153,0.65)');
    ['a', 'p'].forEach(sd => {
      drawPad(DECK_POS[sd].x, DECK_POS[sd].z, 0.94, 1.28, '牌庫', 'rgba(148,163,184,0.45)', sd === 'a');
      drawPad(DIS_POS[sd].x,  DIS_POS[sd].z,  0.94, 1.28, '棄牌', 'rgba(148,163,184,0.38)', sd === 'a');
      const bz = sd === 'a' ? -2.48 : 2.48;
      drawPad(sd === 'a' ? 5.65 : -5.65, bz, 1.72, 3.16, '', 'rgba(250,204,21,0.32)');
    });
    const map = new this.THREE.CanvasTexture(c); map.colorSpace = this.THREE.SRGBColorSpace; map.anisotropy = 8; return map;
  },
  _getDiscardWellTex() {
    if (this._disWellTex) return this._disWellTex;
    const c = document.createElement('canvas'); c.width = 256; c.height = 358; const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 358);
    const g = ctx.createLinearGradient(0, 0, 256, 358);
    g.addColorStop(0, 'rgba(11,24,56,0.72)'); g.addColorStop(1, 'rgba(6,13,32,0.82)');
    ctx.fillStyle = g; rrect(ctx, 10, 10, 236, 338, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 5; rrect(ctx, 12, 12, 232, 334, 20); ctx.stroke();
    ctx.strokeStyle = 'rgba(56,189,248,0.22)'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]); rrect(ctx, 28, 28, 200, 302, 14); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(203,213,225,0.45)'; ctx.font = '800 32px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('棄牌區', 128, 179);
    const t = new this.THREE.CanvasTexture(c); t.colorSpace = this.THREE.SRGBColorSpace;
    this._disWellTex = t; return t;
  },
  _makeCardBackTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 358; const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 358);
    ctx.save(); rrect(ctx, 0, 0, 256, 358, 16); ctx.clip();
    const g = ctx.createRadialGradient(128, 179, 20, 128, 179, 210); g.addColorStop(0, '#3b82f6'); g.addColorStop(0.55, '#1d4ed8'); g.addColorStop(1, '#102454');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 358);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 10; rrect(ctx, 10, 10, 236, 338, 14); ctx.stroke();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 6; rrect(ctx, 20, 20, 216, 318, 11); ctx.stroke();
    ctx.save(); ctx.translate(128, 179); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.fillRect(-62, -7, 124, 14); ctx.lineWidth = 8; ctx.strokeStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.restore();
    const t = new this.THREE.CanvasTexture(c); t.colorSpace = this.THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  },
  _drawCardCanvas(ctx, c, img = null, full = false) {
    const W = 512, H = 716; ctx.clearRect(0, 0, W, H); ctx.save(); rrect(ctx, 0, 0, W, H, 28); ctx.clip();
    if (img && full) { ctx.drawImage(img, 0, 0, W, H); ctx.strokeStyle = c.ex ? '#fde047' : 'rgba(255,255,255,0.65)'; ctx.lineWidth = c.ex ? 14 : 8; rrect(ctx, 5, 5, W - 10, H - 10, 24); ctx.stroke(); ctx.restore(); return; }
    const tk = c.cat === 'trainer' ? c.sub : (c.type || 'colorless'), c1 = TYPE_HEX[tk] || '#64748b', c2 = TYPE_DEEP[tk] || '#1e293b';
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, c1); bg.addColorStop(0.55, c2); bg.addColorStop(1, '#091124'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = c.ex ? '#fde047' : '#e2e8f0'; ctx.lineWidth = 18; rrect(ctx, 9, 9, W - 18, H - 18, 22); ctx.stroke();
    if (c.cat === 'energy') {
      drawEnergyOrb(ctx, c.type, W / 2, H / 2, 130);
      drawEnergyOrb(ctx, c.type, W - 64, 64, 34);
      drawEnergyOrb(ctx, c.type, 64, 64, 34);
      ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(7,16,36,0.72)'; rrect(ctx, 26, 26, W - 52, 66, 12); ctx.fill();
    ctx.fillStyle = c.ex ? '#fef08a' : '#fff'; ctx.font = '900 32px "Noto Sans TC",sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(String(c.n || c.id || '').slice(0, 9), 42, 60);
    if (c.hp) { ctx.fillStyle = '#fde047'; ctx.font = '900 30px "JetBrains Mono",monospace'; ctx.textAlign = 'right'; ctx.fillText(`HP ${c.hp}`, W - 40, 60); }
    ctx.save(); rrect(ctx, 30, 104, W - 60, 330, 16); ctx.clip();
    const ag = ctx.createRadialGradient(W / 2, 250, 20, W / 2, 250, 240); ag.addColorStop(0, 'rgba(255,255,255,0.42)'); ag.addColorStop(0.55, c1); ag.addColorStop(1, c2); ctx.fillStyle = ag; ctx.fillRect(30, 104, W - 60, 330);
    if (img) { const sc = Math.min((W - 60) / img.width, 330 / img.height) * 0.96, dw = img.width * sc, dh = img.height * sc; ctx.drawImage(img, 30 + (W - 60 - dw) / 2, 104 + (330 - dh) / 2, dw, dh); }
    ctx.restore();
    ctx.restore();
  },
  _getCardTex(c) {
    if (!c) return this._backTex;
    const cu = this.S?.d?.art?.[c.id], _pRaw = safeImgUrl(cu?.url) || safeImgUrl(c.artUrl), primary = /* ptcg-v68-lowart */ (/^https:\/\/assets\.tcgdex\.net\/[^?#]+\/high\.(webp|png|jpg)(\?[^#]*)?$/i.test(_pRaw) ? _pRaw.replace(/\/high\.(webp|png|jpg)(\?[^#]*)?$/i, '/low.$1$2') : _pRaw), dex = Number(c.dex) > 0 ? Math.floor(Number(c.dex)) : 0;
    const pokeApi = dex ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png` : '';
    const key = `${c.id}|${primary}|${cu?.crop ? 1 : 0}`; if (this._texCache.has(key)) { const hit = this._texCache.get(key); this._texCache.delete(key); this._texCache.set(key, hit); return hit; }
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 716; const ctx = cv.getContext('2d');
    this._drawCardCanvas(ctx, c); const tex = new this.THREE.CanvasTexture(cv); tex.colorSpace = this.THREE.SRGBColorSpace; tex.anisotropy = 8; if (this._texCache.size >= 96) { const oldest = this._texCache.keys().next().value; const oldTex = this._texCache.get(oldest); this._texCache.delete(oldest); try { oldTex?.dispose?.(); } catch {} } this._texCache.set(key, tex);
    const load = (u, full, fb) => {
      if (!u) return; const _bl = window.__ptcgBlobMap?.get(u); if (_bl) u = _bl; const img = new Image(); if (/^https?:\/\//i.test(u)) img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
      img.onload = () => { try { this._drawCardCanvas(ctx, c, img, full); tex.needsUpdate = true; this.wake?.(250); } catch { if (fb && fb !== u) load(fb, false, ''); } };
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
      fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float b = sin((vUv.x*7.0+vUv.y*5.0)-uTime*2.1); float s = smoothstep(0.38,0.98,b); vec3 r = 0.5+0.5*cos(6.2831*(vUv.x*1.4+vUv.y*0.9+uTime*0.14+vec3(0.0,0.33,0.67))); gl_FragColor = vec4(r*s*0.48, s*0.26); }'
    });
    mat.userData = { isHolo: true }; this._holoMats.push(mat);
    const m = new this.THREE.Mesh(new this.THREE.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; return m;
  },
  _makeCrispTex(c) {
    const tex = new this.THREE.CanvasTexture(c);
    tex.colorSpace = this.THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = this.THREE.LinearFilter;
    tex.magFilter = this.THREE.LinearFilter;
    if (this.renderer) tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return tex;
  },
  _makeBadgeSprite(text, bg = '#091326', fg = '#facc15', scaleW = 0.9) {
    scaleW = Math.max(scaleW, 0.86);
    const c = document.createElement('canvas'); c.width = 768; c.height = 222;
    const mat = new this.THREE.SpriteMaterial({ map: this._makeCrispTex(c), transparent: true, depthTest: true });
    mat.userData = { ownMap: true };
    const sp = new this.THREE.Sprite(mat); sp.renderOrder = 1; sp.userData = { c, txt:'', bg:'', fg:'', scaleW };
    this._updateBadgeSprite(sp, text, bg, fg); return sp;
  },
  _updateBadgeSprite(sp, text, bg, fg) {
    if (!sp?.userData || (sp.userData.txt === text && sp.userData.bg === bg && sp.userData.fg === fg)) return;
    sp.userData.txt = text; sp.userData.bg = bg; sp.userData.fg = fg;
    const c = sp.userData.c, ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
    if (!text) { sp.material.map.needsUpdate = true; return; }
    ctx.fillStyle = bg; rrect(ctx, 18, 18, c.width - 36, c.height - 36, 78); ctx.fill();
    ctx.strokeStyle = fg; ctx.lineWidth = 14; rrect(ctx, 18, 18, c.width - 36, c.height - 36, 78); ctx.stroke();
    ctx.fillStyle = fg; ctx.font = '900 94px "JetBrains Mono","Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, c.width / 2, c.height / 2 + 3);
    sp.material.map.needsUpdate = true;
    sp.scale.set(sp.userData.scaleW, sp.userData.scaleW * (148 / 512), 1);
  },

  /* 2x HD Bottom Unit HUD Sprite: Razor-Sharp HP Bar + Real Elemental Energy Orbs + Ability Indicator */
  _makeUnitHudSprite(scaleW) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 240;
    const mat = new this.THREE.SpriteMaterial({ map: this._makeCrispTex(c), transparent: true, depthTest: true });
    mat.userData = { ownMap: true };
    const sp = new this.THREE.Sprite(mat); sp.renderOrder = 2;
    sp.userData = { c, sig: '', scaleW };
    sp.scale.set(scaleW, scaleW * (240 / 1024), 1);
    return sp;
  },
  _updateUnitHudSprite(sp, rem, mx, enTypes, canAb, abUsed) {
    if (!sp?.userData) return;
    const sig = `${rem}/${mx}|${enTypes.join(',')}|\x24${canAb ? 1 : 0}|${abUsed ? 1 : 0}`;
    if (sp.userData.sig === sig) return;
    sp.userData.sig = sig;
    const c = sp.userData.c, ctx = c.getContext('2d'), W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    const pct = Math.max(0, Math.min(1, rem / Math.max(1, mx)));
    const barCol = pct <= 0.25 ? '#f43f5e' : pct <= 0.55 ? '#f59e0b' : '#10b981';

    ctx.fillStyle = 'rgba(7,15,34,0.88)'; rrect(ctx, 20, 10, W - 40, 128, 30); ctx.fill();
    ctx.strokeStyle = canAb ? '#c084fc' : 'rgba(226,232,240,0.62)'; ctx.lineWidth = 5; rrect(ctx, 20, 10, W - 40, 128, 30); ctx.stroke();

    ctx.fillStyle = '#ffffff'; ctx.font = '900 54px "JetBrains Mono",monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${rem}/${mx}`, 48, 56);

    const bx = 46, by = 96, bw = W - 92, bh = 24;
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rrect(ctx, bx, by, bw, bh, 12); ctx.fill();
    if (pct > 0) { ctx.fillStyle = barCol; rrect(ctx, bx, by, Math.max(24, bw * pct), bh, 12); ctx.fill(); }

    if (enTypes.length) {
      const grouped = [];
      enTypes.forEach(t => { const f = grouped.find(x => x.t === t); if (f) f.n++; else grouped.push({ t, n: 1 }); });
      let rx = W - 56;
      for (let i = grouped.length - 1; i >= 0; i--) {
        const g = grouped[i];
        if (g.n > 1) {
          ctx.fillStyle = '#fde047'; ctx.font = '900 44px "JetBrains Mono",monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
          ctx.fillText(`×${g.n}`, rx + 10, 56); rx -= 64;
        }
        drawEnergyOrb(ctx, g.t, rx - 24, 54, 30);
        rx -= 76;
      }
    }

    if (canAb) {
      const ag = ctx.createLinearGradient(180, 150, W - 180, 150); ag.addColorStop(0, '#7c3aed'); ag.addColorStop(1, '#2563eb');
      ctx.fillStyle = ag; rrect(ctx, 180, 150, W - 360, 74, 30); ctx.fill();
      ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 5; rrect(ctx, 180, 150, W - 360, 74, 30); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 40px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚡ 發動特性', W / 2, 188);
    }
    sp.material.map.needsUpdate = true;
  },

  _sideMarkerKind(g, sd, DB) {
    const check = id => {
      const c = id && DB?.[id]; if (!c) return '';
      if (c.vstar || c.atks?.some(a => a.vstar) || (Array.isArray(c.tags) && c.tags.includes('vstar'))) return 'vstar';
      if (c.atks?.some(a => a.gx)) return 'gx';
      return '';
    };
    const side = g?.[sd];
    if (side) {
      const arr = [...(side.dk || []), ...(side.hand || []), ...(side.prz || []), ...(side.dis || [])];
      if (side.act) arr.push(side.act, ...(side.act.stack || []));
      (side.ben || []).forEach(m => { if (m) arr.push(m, ...(m.stack || [])); });
      let foundGx = false;
      for (const o of arr) {
        const k = check(o?.id);
        if (k === 'vstar') return 'vstar';
        if (k === 'gx') foundGx = true;
      }
      if (foundGx) return 'gx';
    }
    const dkObj = g?.[sd === 'p' ? 'pd' : 'ad']?.c;
    if (dkObj) {
      let foundGx = false;
      for (const id of Object.keys(dkObj)) {
        const k = check(id);
        if (k === 'vstar') return 'vstar';
        if (k === 'gx') foundGx = true;
      }
      if (foundGx) return 'gx';
    }
    return '';
  },
  _makeMarkerShape(kind) {
    const s = new this.THREE.Shape();
    if (kind === 'vstar') {
      // Die-cut contoured VSTAR acrylic silhouette matching official token
      const pts = [
        [-0.72,  0.34], [-0.41,  0.34], [-0.28,  0.04], [-0.12,  0.34],
        [ 0.16,  0.34], [ 0.21,  0.22], [ 0.12,  0.14], [ 0.72,  0.14],
        [ 0.74, -0.02], [ 0.65, -0.34], [-0.14, -0.34], [-0.22, -0.24],
        [-0.31, -0.38], [-0.49, -0.38]
      ];
      s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      s.closePath();
      return { shape: s, w: 1.52, h: 0.80 };
    }
    // Official horizontal chamfered octagonal GX metallic plaque
    const hw = 0.64, hh = 0.40, ch = 0.11;
    s.moveTo(-hw + ch, hh); s.lineTo(hw - ch, hh); s.lineTo(hw, hh - ch);
    s.lineTo(hw, -hh + ch); s.lineTo(hw - ch, -hh); s.lineTo(-hw + ch, -hh);
    s.lineTo(-hw, -hh + ch); s.lineTo(-hw, hh - ch); s.closePath();
    return { shape: s, w: hw * 2, h: hh * 2 };
  },
  _makeMarkerTex(kind, faceUp) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
    const ctx = c.getContext('2d'), W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    if (kind === 'vstar') {
      // Pearlescent white acrylic (face-up) vs deep matte obsidian black (face-down)
      const bg = ctx.createLinearGradient(0, 0, W, H);
      if (faceUp) { bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.55, '#f8fafc'); bg.addColorStop(1, '#e2e8f0'); }
      else        { bg.addColorStop(0, '#1e293b'); bg.addColorStop(0.55, '#0f172a'); bg.addColorStop(1, '#020617'); }
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // Giant stylized iridescent V on left
      ctx.save();
      ctx.translate(W * 0.28, H * 0.50); ctx.transform(1, 0, -0.22, 1, 0, 0);
      ctx.font = '900 410px "Inter","Arial Black",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 34;
      ctx.strokeStyle = faceUp ? '#b45309' : '#334155'; ctx.strokeText('V', 0, 12);
      const vg = ctx.createLinearGradient(-120, -180, 120, 180);
      if (faceUp) { vg.addColorStop(0, '#fdf2f8'); vg.addColorStop(0.32, '#e0f2fe'); vg.addColorStop(0.62, '#ecfdf5'); vg.addColorStop(1, '#fef08a'); }
      else        { vg.addColorStop(0, '#334155'); vg.addColorStop(1, '#1e293b'); }
      ctx.fillStyle = vg; ctx.fillText('V', 0, 12);
      ctx.lineWidth = 10; ctx.strokeStyle = faceUp ? '#fde047' : '#475569'; ctx.strokeText('V', 0, 12);
      ctx.restore();
      // Bold metallic-gold STAR on right
      ctx.save();
      ctx.translate(W * 0.69, H * 0.62); ctx.transform(1, 0, -0.22, 1, 0, 0);
      ctx.font = '900 205px "Inter","Arial Black",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 24;
      ctx.strokeStyle = faceUp ? '#78350f' : '#1e293b'; ctx.strokeText('STAR', 0, 0);
      const sg = ctx.createLinearGradient(0, -100, 0, 100);
      if (faceUp) { sg.addColorStop(0, '#fef9c3'); sg.addColorStop(0.45, '#eab308'); sg.addColorStop(1, '#a16207'); }
      else        { sg.addColorStop(0, '#475569'); sg.addColorStop(1, '#1e293b'); }
      ctx.fillStyle = sg; ctx.fillText('STAR', 0, 0);
      ctx.restore();
      return this._makeCrispTex(c);
    }
    // Official GX octagonal metallic plaque with cracked stone backdrop & cobalt-rimmed black GX
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.55);
    if (faceUp) { bg.addColorStop(0, '#cbd5e1'); bg.addColorStop(0.55, '#64748b'); bg.addColorStop(1, '#1e293b'); }
    else        { bg.addColorStop(0, '#1e293b'); bg.addColorStop(0.65, '#0f172a'); bg.addColorStop(1, '#020617'); }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Double octagonal metallic frame inset
    const oct = (pad, lw, col) => {
      const ch = 82; ctx.beginPath();
      ctx.moveTo(pad + ch, pad); ctx.lineTo(W - pad - ch, pad); ctx.lineTo(W - pad, pad + ch);
      ctx.lineTo(W - pad, H - pad - ch); ctx.lineTo(W - pad - ch, H - pad); ctx.lineTo(pad + ch, H - pad);
      ctx.lineTo(pad, H - pad - ch); ctx.lineTo(pad, pad + ch); ctx.closePath();
      ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke();
    };
    oct(22, 18, faceUp ? '#e2e8f0' : '#334155');
    oct(50, 10, faceUp ? '#0f172a' : '#1e293b');
    // Cracked metallic fissure lines behind GX
    ctx.strokeStyle = faceUp ? 'rgba(15,23,42,0.72)' : 'rgba(71,85,105,0.28)'; ctx.lineWidth = 6;
    [[120,160,260,115,420,150,560,110,760,155,890,120],[105,490,280,535,470,485,680,525,880,475],[160,160,110,330,175,490],[840,150,900,320,825,495]]
      .forEach(pts => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); });
    // Massive bold angular GX breaking across the plaque
    ctx.save();
    ctx.translate(W * 0.50, H * 0.52); ctx.transform(1, 0, -0.22, 1, 0, 0);
    ctx.font = '900 415px "Inter","Arial Black",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'miter';
    ctx.lineWidth = 54; ctx.strokeStyle = faceUp ? '#090d16' : '#020617'; ctx.strokeText('GX', 0, 8);
    ctx.lineWidth = 38; ctx.strokeStyle = faceUp ? '#e2e8f0' : '#334155'; ctx.strokeText('GX', 0, 8);
    ctx.lineWidth = 18; ctx.strokeStyle = faceUp ? '#2563eb' : '#1e293b'; ctx.strokeText('GX', 0, 8);
    ctx.fillStyle = faceUp ? '#020617' : '#0f172a'; ctx.fillText('GX', 0, 8);
    ctx.restore();
    return this._makeCrispTex(c);
  },
  _mapShapeUV(geo, w, h, flipU = false) {
    const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const u = (x + w / 2) / w;
      uv[i * 2] = flipU ? (1 - u) : u;
      uv[i * 2 + 1] = (y + h / 2) / h;
    }
    geo.setAttribute('uv', new this.THREE.BufferAttribute(uv, 2));
    return geo;
  },
  _buildMarkerMesh(kind) {
    const THREE = this.THREE, g = new THREE.Group(), isV = kind === 'vstar';
    const { shape, w, h } = this._makeMarkerShape(kind);
    const depth = 0.044, bv = 0.014, halfT = depth / 2 + bv;
    const extGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2 });
    extGeo.translate(0, 0, -depth / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: isV ? '#eab308' : '#cbd5e1', roughness: 0.24, metalness: 0.88 });
    const body = new THREE.Mesh(extGeo, rimMat);
    body.rotation.x = -Math.PI / 2; body.castShadow = body.receiveShadow = true; g.add(body);

    const topGeo = this._mapShapeUV(new THREE.ShapeGeometry(shape), w, h, false);
    const topMat = new THREE.MeshStandardMaterial({ map: this._makeMarkerTex(kind, true), roughness: isV ? 0.22 : 0.30, metalness: isV ? 0.18 : 0.55 });
    topMat.userData = { ownMap: true };
    const topM = new THREE.Mesh(topGeo, topMat);
    topM.rotation.x = -Math.PI / 2; topM.position.y = halfT + 0.003; g.add(topM);

    // Back face shares EXACT silhouette coordinates with BackSide + flipped U -> 100% upright & zero mirror when flipped around Z!
    const botGeo = this._mapShapeUV(new THREE.ShapeGeometry(shape), w, h, true);
    const botMat = new THREE.MeshStandardMaterial({ map: this._makeMarkerTex(kind, false), roughness: 0.72, metalness: 0.2, side: THREE.BackSide });
    botMat.userData = { ownMap: true };
    const botM = new THREE.Mesh(botGeo, botMat);
    botM.rotation.x = -Math.PI / 2; botM.position.y = -halfT - 0.003; g.add(botM);
    g.position.y = halfT;
    return g;
  },
  _flipMarker(mk, toUsed) {
    if (!mk || mk.flipping) return;
    mk.flipping = true;
    const r0 = mk.pivot.rotation.z, r1 = toUsed ? Math.PI : 0;
    SFX.play('slap');
    this._anims.push({
      t: 0, dur: 0.52,
      update: u => {
        const e = 1 - Math.pow(1 - u, 2.2);
        mk.pivot.position.y = Math.sin(u * Math.PI) * 0.92;
        mk.pivot.rotation.z = r0 + (r1 - r0) * e;
      },
      done: () => {
        mk.pivot.position.y = 0; mk.pivot.rotation.z = r1; mk.flipping = false;
        this._spawnRing(mk.grp.position.x, MAT_Y + 0.08, mk.grp.position.z, toUsed ? '#94a3b8' : '#fde047', 1.5);
      }
    });
  },
  fxPlayStadium(c, side = 'p') {
    if (!this.ready || !c) return;
    this._staAnimLock = true;
    const oldVisible = this._stadium.holder.visible && this._stadium.name && this._stadium.name !== c.n;
    this._stadium.holder.visible = false;
    this._stadium.lbl.visible = false;
    if (oldVisible) {
      this._spawnParticles(STA_POS.x, MAT_Y + 0.18, STA_POS.z, '#94a3b8', 18, 2.8, { x: DIS_POS[side === 'p' ? 'a' : 'p'].x, y: MAT_Y + 0.1, z: DIS_POS[side === 'p' ? 'a' : 'p'].z });
    }
    SFX.play('cast');
    const slab = this._makeCardSlab(c, 0.98, 1.36);
    const sz = side === 'p' ? 2.6 : -2.6, tx = STA_POS.x, ty = MAT_Y + 0.015 + CT / 2, tz = STA_POS.z;
    slab.position.set(0, 1.9, sz); slab.rotation.x = 0.45; this.scene.add(slab);
    this._anims.push({
      t: 0, dur: 0.68,
      update: u => {
        if (u < 0.36) {
          const e = u / 0.36;
          slab.position.set(0, 1.65 + Math.sin(e * Math.PI * 0.5) * 0.35, sz * (1 - e) + 0.3 * e);
          slab.rotation.x = 0.45;
        } else {
          const e = (u - 0.36) / 0.64, ease = 1 - Math.pow(1 - e, 2.4);
          slab.position.set(tx * ease, 2.0 * (1 - ease) + ty * ease + Math.sin(e * Math.PI) * 0.55, 0.3 * (1 - ease) + tz * ease);
          slab.rotation.x = 0.45 * (1 - ease);
        }
      },
      done: () => {
        this.scene.remove(slab);
        this._staAnimLock = false;
        SFX.play('slap'); this._shake = 0.12;
        this._spawnRing(tx, MAT_Y + 0.08, tz, '#34d399', 2.4);
        this._spawnParticles(tx, MAT_Y + 0.14, tz, '#6ee7b7', 16, 2.8);
        if (this.E?.G) this.sync(this.E.G, this.V, this.E, this.DB, this.S);
      }
    });
  },
  _getCardPlaneGeo(w, h) {
    if (!this._planeGeoCache) this._planeGeoCache = new Map();
    const k = `${w.toFixed(3)}_${h.toFixed(3)}`;
    if (this._planeGeoCache.has(k)) return this._planeGeoCache.get(k);
    const g = new this.THREE.PlaneGeometry(w, h);
    this._planeGeoCache.set(k, g);
    return g;
  },
  _makeRoundedBackCard(w = 0.68, h = 0.94, thick = 0.024, oppFlip = false) {
    const THREE = this.THREE, outer = new THREE.Group(), inner = new THREE.Group();
    if (oppFlip) inner.rotation.y = Math.PI;
    outer.add(inner);
    const body = new THREE.Mesh(
      this._getRoundedSlabGeo(w, h),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.68, metalness: 0.14 })
    );
    body.scale.y = thick / CT;
    body.userData = { ownGeo: false };
    body.castShadow = body.receiveShadow = true;
    inner.add(body);
    const pGeo = this._getCardPlaneGeo(w, h);
    const top = new THREE.Mesh(
      pGeo,
      new THREE.MeshStandardMaterial({ map: this._backTex, transparent: true, alphaTest: 0.35, roughness: 0.42, metalness: 0.15 })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = thick / 2 + 0.002;
    top.userData = { ownGeo: false };
    inner.add(top);
    const bot = new THREE.Mesh(
      pGeo,
      new THREE.MeshStandardMaterial({ map: this._backTex, transparent: true, alphaTest: 0.35, roughness: 0.46 })
    );
    bot.rotation.x = Math.PI / 2;
    bot.position.y = -thick / 2 - 0.002;
    bot.userData = { ownGeo: false };
    inner.add(bot);
    return outer;
  },
  _oppHandSlotPos(i, total) {
    const show = Math.max(1, Math.min(total || 1, 10));
    const step = show > 7 ? 0.36 : show > 5 ? 0.42 : 0.48;
    const totalW = (show - 1) * step;
    const idx = Math.max(0, Math.min(show - 1, i));
    const base = this._oppHandGroup ? this._oppHandGroup.position : { x: 0, y: 0.72, z: -5.66 };
    return { x: base.x - totalW / 2 + idx * step, y: base.y, z: base.z + idx * 0.022, totalW };
  },
  reserveOppFlight(count = 1) {
    const n = Math.min(Math.max(0, Math.floor(count || 0)), 10);
    if (!n) return;
    this._oppFlyingCount = Math.min(10, (this._oppFlyingCount || 0) + n);
    this._oppReserved = Math.min(10, (this._oppReserved || 0) + n);
    this._refreshOppHand();
    this._sched(() => {
      if (this._oppFlyingCount > 0) {
        this._oppFlyingCount = 0; this._oppReserved = 0; this._refreshOppHand();
      }
    }, 3600);
  },
  _refreshOppHand() {
    const oh = this._oppHandGroup; if (!oh || !this.ready) return;
    const cnt = Math.max(0, this._oppHandCnt || 0);
    const vis = Math.max(0, cnt - Math.max(0, this._oppFlyingCount || 0));
    const show = Math.min(vis, 10);
    if (oh.userData.show !== show) {
      oh.userData.show = show;
      this._clearGrp(oh);
      const step = show > 7 ? 0.36 : show > 5 ? 0.42 : 0.48;
      const totalW = Math.max(0, (show - 1) * step);
      for (let i = 0; i < show; i++) {
        const card = this._makeRoundedBackCard(0.56, 0.78, 0.018, true);
        card.position.set(-totalW / 2 + i * step, 0, i * 0.022);
        card.rotation.x = Math.PI / 2 - 0.32; card.rotation.y = Math.PI;
        oh.add(card);
      }
      if (this._oppHandLbl) {
        const bx = show > 0 ? Math.max(1.45, totalW / 2 + 1.05) : 1.45;
        this._oppHandLbl.position.set(bx, 0.74, -5.58);
      }
    }
    if (this._oppHandLbl) {
      this._updateBadgeSprite(this._oppHandLbl, `對手手牌 ${vis}`, '#091326', '#facc15');
      this._oppHandLbl.visible = true;
    }
  },
  _getRoundedSlabGeo(w, h) {
    if (!this._slabGeoCache) this._slabGeoCache = new Map();
    const k = `${w.toFixed(3)}_${h.toFixed(3)}`;
    if (this._slabGeoCache.has(k)) return this._slabGeoCache.get(k);
    const THREE = this.THREE;
    const hw = w / 2, hh = h / 2, r = Math.min(w, h) * 0.052;
    const sh = new THREE.Shape();
    sh.moveTo(-hw + r, -hh);
    sh.lineTo(hw - r, -hh); sh.quadraticCurveTo(hw, -hh, hw, -hh + r);
    sh.lineTo(hw, hh - r); sh.quadraticCurveTo(hw, hh, hw - r, hh);
    sh.lineTo(-hw + r, hh); sh.quadraticCurveTo(-hw, hh, -hw, hh - r);
    sh.lineTo(-hw, -hh + r); sh.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: CT, bevelEnabled: false, curveSegments: 6 });
    geo.translate(0, 0, -CT / 2);
    geo.rotateX(Math.PI / 2);
    this._slabGeoCache.set(k, geo);
    return geo;
  },
  _makeCardSlab(c, w = CW, h = CH) {
    const THREE = this.THREE, grp = new THREE.Group();
    const body = new THREE.Mesh(
      this._getRoundedSlabGeo(w, h),
      new THREE.MeshStandardMaterial({ color: c?.ex ? '#eab308' : '#e2e8f0', roughness: c?.ex ? 0.25 : 0.55, metalness: c?.ex ? 0.85 : 0.25 })
    );
    body.userData = { ownGeo: false };
    body.castShadow = body.receiveShadow = true; grp.add(body);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: this._getCardTex(c), transparent: true, alphaTest: 0.35, roughness: c?.ex ? 0.28 : 0.44, metalness: c?.ex ? 0.22 : 0.05 })
    );
    face.rotation.x = -Math.PI / 2; face.position.y = CT / 2 + 0.002; grp.add(face);
    if (c?.ex) { const holo = this._makeHoloOverlay(w * 0.94, h * 0.94); holo.position.y = CT / 2 + 0.005; grp.add(holo); }
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: this._backTex, transparent: true, alphaTest: 0.35, roughness: 0.46 })
    );
    back.rotation.x = Math.PI / 2; back.position.y = -CT / 2 - 0.002; grp.add(back);
    return grp;
  },

  /* Exact 图一 (1-3 Vertical) / 图二 (4+ Horizontal -90deg Left-Aligned Upward Staircase) */
  _attachPose(idx, nTotal, w, h, slotKey = '') {
    const isBench = String(slotKey || '').includes('-ben-');
    const maxOff = isBench ? 0.34 : 0.48;
    const isHoriz = nTotal >= 4;
    const layer = nTotal - 1 - idx;
    const y = CT / 2 + layer * LAYER_STEP;
    if (!isHoriz) {
      const step = Math.min(0.18, maxOff / Math.max(1, nTotal));
      return { x: 0, y, z: -(idx + 1) * step, rotY: 0 };
    }
    const maxZ = (h - w) / 2 + maxOff;
    const step = Math.min(0.14, maxZ / Math.max(1, nTotal));
    return { x: (h - w) / 2, y, z: -(idx + 1) * step, rotY: -Math.PI / 2 };
  },

  sync(g, V, E, DB, S) { if (!this._wakeHooked && Array.isArray(this._anims) && Array.isArray(this._particles)) { const _ap = Array.prototype.push; this._anims.push = (...args) => { const n = _ap.apply(this._anims, args); this.wake(1000); return n; }; this._particles.push = (...args) => { const n = _ap.apply(this._particles, args); this.wake(1000); return n; }; this._wakeHooked = 1; } this.wake?.(700);
    if (!g) return; this.V = V; this.E = E; this.DB = DB; this.S = S; /* v62-center-ball-round */
    try {
      const root = document.getElementById('ar-root');
      const ball = root?.querySelector('.mat-ball');
      if (ball) {
        const isOv = root?.dataset?.cam === 'overview';
        const r = ball.parentElement?.getBoundingClientRect();
        const aspect = r && r.height ? (r.width / r.height) : 1;
        const sx = isOv ? Math.min(1.45, Math.max(0.7, 1 / Math.sqrt(aspect))) : 1;
        const sy = isOv ? Math.min(1.45, Math.max(0.7, Math.sqrt(aspect))) : 1;
        ball.style.transform = `translate(-50%,-50%) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
      }
    } catch (_) {}
    this._syncHud(g);
    if (!this.ready || !this.active) return;

    const isOpp = isOppPhase(g);
    const isMyPromo = (g.mode === 'pvp' && g.pendingPromote === E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p');
    const isOppPromo = Boolean(g.pendingPromote && !isMyPromo);
    const st = g.ph === 'setup' ? 'setup' : ((isOpp || isOppPromo) && !isMyPromo ? 'opp' : 'mine');
    if (this._lastTurnFlag !== st) {
      const instant = this._lastTurnFlag === null;
      if (!instant) { SFX.play(st === 'opp' ? 'turnOpp' : 'turn'); try { const b = document.createElement('div'); b.className = 'v85-turn-ban ' + (st === 'opp' ? 'opp' : 'mine'); b.textContent = st === 'opp' ? '對手回合' : '我方回合'; document.body.appendChild(b); setTimeout(() => b.remove(), 650); } catch {} /* v86-turn-ban */ }
      this._applyMood(st, instant);
      this._lastTurnFlag = st;
    }

    const preCoin = Boolean(g.mode === 'pvp' && g.ph === 'setup' && !g.firstChosen);
    ['a', 'p'].forEach(sd => {
      const dk = preCoin ? (g[sd].dk.length + g[sd].hand.length) : g[sd].dk.length, dO = this._decks[sd]; dO.stack.visible = dk > 0;
      const th = Math.max(0.03, Math.min(0.46, dk * 0.009 + 0.02)); dO.stack.scale.y = th / 0.42; dO.stack.position.y = th / 2;
      const _lowDk = sd === 'p' && dk <= 5;
      this._updateBadgeSprite(dO.lbl, `牌庫 ${dk}`, _lowDk ? '#7f1d1d' : '#091326', _lowDk ? '#fca5a5' : '#facc15');
      const dis = g[sd].dis, wO = this._discards[sd]; this._updateBadgeSprite(wO.lbl, `棄牌 ${dis.length}`, '#091326', dis.length ? '#f8fafc' : '#94a3b8');
      const top = dis[dis.length - 1];
      if (!this._discardArrivalLock) this._discardArrivalLock = { a: 0, p: 0 };
      if (!top) { wO.topCard.visible = false; wO.topId = ''; }
      else if (!(this._discardArrivalLock[sd] > 0)) { wO.topCard.visible = true; if (wO.topId !== top.id) { wO.topId = top.id; wO.topCard.material.map = this._getCardTex(DB[top.id]); wO.topCard.material.color.set('#fff'); wO.topCard.material.needsUpdate = true; } }
      if (!this._prizeDealLock[sd]) {
        const pLen = g[sd].prz.length;
        const total = this._prizeMeshes[sd].length || 6;
        this._prizeMeshes[sd].forEach((pm, i) => { pm.visible = this._prizeVisIdx(sd, i, pLen, total); });
      }
    });

    /* Flat Tabletop Stadium Card (respects _staAnimLock during slam-down) */
    const sta = this._stadium;
    if (g.sta) {
      if (sta.name !== g.sta) {
        sta.name = g.sta; this._clearGrp(sta.holder);
        const sCard = Object.values(DB).find(x => x.n === g.sta) || { id:'mesagoza', n:g.sta, cat:'trainer', sub:'stadium' };
        const slab = this._makeCardSlab(sCard, 0.98, 1.36);
        slab.position.set(0, CT / 2, 0);
        slab.traverse(o => { o.userData = { ...(o.userData || {}), role:'stadium' }; });
        sta.holder.add(slab);
      }
      sta.holder.visible = !this._staAnimLock;
      sta.used = Boolean(g.q.staU);
      sta.lbl.visible = !this._staAnimLock;
      const _isActSta = g.sta === '桌台市'; const _staSuf = !_isActSta ? ' 被動' : (g.q.staU ? ' 已用' : ' 0/1'); this._updateBadgeSprite(sta.lbl, g.sta + _staSuf, (_isActSta && g.q.staU) ? '#1e293b' : '#064e3b', (_isActSta && g.q.staU) ? '#facc15' : '#6ee7b7');
    } else { sta.name = ''; sta.holder.visible = false; sta.lbl.visible = false; }

    /* Physical 3D GX / VSTAR Marker Card (Upper-Left of Deck; flips face-down when used!) */
    ['a', 'p'].forEach(sd => {
      const mk = this._gxMarkers?.[sd]; if (!mk) return;
      const kind = this._sideMarkerKind(g, sd, DB);
      if (!kind) { mk.grp.visible = false; return; }
      if (mk.kind !== kind) {
        mk.kind = kind; this._clearGrp(mk.pivot);
        mk.pivot.add(this._buildMarkerMesh(kind));
      }
      mk.grp.visible = true;
      const used = Boolean(kind === 'vstar' ? g[sd].vstarUsed : g[sd].gxUsed);
      if (mk.used !== used) {
        const wasInit = mk.grp.userData.initDone;
        mk.used = used;
        if (wasInit) this._flipMarker(mk, used);
        else mk.pivot.rotation.z = used ? Math.PI : 0;
      }
      mk.grp.userData.initDone = true;
    });

    /* Opponent Flat Semi-Stacked Hand Row + Count Badge Right Beside It */
    this._oppHandCnt = preCoin ? 0 : g.a.hand.length;
    this._refreshOppHand();

    const sideLayout = {};
    for (const sd of ['p', 'a']) {
      const bMax = E.getBenchMax ? E.getBenchMax(sd) : 5;
      const hasExtraMon = [5, 6, 7].some(i => Boolean(E.byKey(`${sd}-ben-${i}`)));
      sideLayout[sd] = { bMax, expanded: bMax > 5 || hasExtraMon };
    }
    let _layoutMoving = false;
    Object.keys(SLOT_POS).forEach(k => {
      const so = this._slotObjs[k], mon = E.byKey(k);
      const sd = k[0], sl = sideLayout[sd] || { bMax: 5, expanded: false };
      const _bm = k.match(/^([pa])-ben-(\d+)$/);
      const bi = _bm ? Number(_bm[2]) : -1;
      const _isBench = bi >= 0;
      const _visibleSlot = !_isBench || bi < sl.bMax || Boolean(mon);
      const baseDef = (sl.expanded ? SLOT_POS_8[k] : SLOT_POS[k]) || SLOT_POS[k];
      let tx = baseDef.x, tz = baseDef.z, ts = baseDef.s;
      if (_isBench && !sl.expanded && sl.bMax < 5 && !E.byKey(`${sd}-ben-4`)) {
        tx = (bi - (sl.bMax - 1) / 2) * 1.44;
      }
      if (so) {
        const tgtRel = ts / (so.baseS || 1);
        const wasVis = so.basePad ? so.basePad.visible : true;
        if (_visibleSlot && !wasVis && bi >= 5) {
          so.curX = tx; so.curZ = tz; so.curScale = 0.04;
          this._spawnRing?.(tx, MAT_Y + 0.14, tz, '#38bdf8', 1.25, 0.44);
          _layoutMoving = true;
        }
        if (Math.abs((so.tgtX ?? so.curX) - tx) > 0.002 || Math.abs((so.tgtZ ?? so.curZ) - tz) > 0.002 || Math.abs((so.tgtScale ?? so.curScale) - tgtRel) > 0.002) {
          _layoutMoving = true;
        }
        so.tgtX = tx; so.tgtZ = tz; so.tgtScale = tgtRel;
        if (so.basePad) {
          so.basePad.visible = _visibleSlot;
          if (_isBench) {
            /* v121-uniform-bench-pads */
            const _padTex = this._getSlotPadTex('ben');
            if (so.basePad.material.map !== _padTex) {
              so.basePad.material.map = _padTex;
              so.basePad.material.needsUpdate = true;
            }
          }
        }
        if (so.hitPlane) so.hitPlane.visible = _visibleSlot;
        if (so.unitGrp) so.unitGrp.visible = _visibleSlot && !this._slotPlaceLock[so.key];
        if (so.frameGrp) so.frameGrp.visible = _visibleSlot;
        if (!_visibleSlot && so.glowMat) so.glowMat.opacity = 0;
        if (!_visibleSlot && so.fillMat) so.fillMat.opacity = 0;
      }
      this._syncSlot(so, mon, g, V, E, DB);
    });
    if (_layoutMoving) {
      this.wake?.(1100);
      if (this.active && this.ready && !this._raf) { this._lastFrame = 0; this._loop(); }
    }
    this._syncFocusVisuals(g, V, E);
  },

  highlightSlot(k) {
    this._hlSlotKey = k || null;
    if (k) {
      this.wake?.(700);
      if (this.active && this.ready && !this._raf) { this._lastFrame = 0; this._loop(); }
    }
  },
  _syncFocusVisuals(g = this.E?.G, V = this.V, E = this.E) {
    if (!this.ready || !this.active) return;
    const isMyPromo = Boolean(g && ((g.mode === 'pvp' && g.pendingPromote === E?._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p')));
    const inSetupEdit = Boolean(g && g.ph === 'setup' && !(g.mode === 'pvp' && g.p?.prz?.length > 0));
    const preCoin = Boolean(g && g.mode === 'pvp' && g.ph === 'setup' && !g.firstChosen);
    const bs = V?.boardSel;
    const bsKeys = bs?.keys ? [...bs.keys] : [];
    const bsOpp = Boolean(bs && (bs.kind === 'spread' || bsKeys.some(k => k.startsWith('a-'))));
    const bsSelf = Boolean(bs && !bsOpp && bsKeys.some(k => k.startsWith('p-')));
    const selfTask = Boolean((inSetupEdit && !preCoin) || isMyPromo || V?.swapMode || bsSelf || g?.candy);

    // 1. Smart Half-Field Auto-Camera (never shift mid-drag; clear stale _camTimer during active selection)
    if (!this._dropTgs.size) {
      const wantCam = bsOpp ? 'aFocus' : selfTask ? 'pFocus' : null;
      if (wantCam) {
        if (bs && this._camTimer) { clearTimeout(this._camTimer); this._camTimer = null; }
        if (!this._autoCamActive) this._autoCamSaved = (this.camKey === 'pFocus' || this.camKey === 'aFocus') ? 'battle' : this.camKey;
        this._autoCamActive = wantCam;
        if (!this._camTimer && this.camKey !== wantCam) this.setCamera(wantCam, 1, true);
      } else if (this._autoCamActive) {
        const prev = this._autoCamSaved || 'battle';
        this._autoCamActive = null;
        this._autoCamSaved = null;
        if (!this._camTimer && (this.camKey === 'pFocus' || this.camKey === 'aFocus')) this.setCamera(prev, 1, true);
      }
    }

    // 2. Crisp Spotlight Dimming (post-sRGB darkens irrelevant half + floor clearly)
    let dim = 0.0, fSide = 0.0;
    if (this._dropTgs.size) {
      if (this._dropTgs.has('CAST')) { dim = 0.72; fSide = 0.0; }
      else if ([...this._dropTgs].some(k => k.startsWith('a-'))) { dim = 0.84; fSide = -1.0; }
      else { dim = 0.84; fSide = 1.0; }
    } else if (bsOpp) {
      dim = 0.86; fSide = -1.0;
    } else if (selfTask) {
      dim = 0.84; fSide = 1.0;
    }
    if (this._boardTheme?.setFocusDim) {
      this._boardTheme.setFocusDim(dim, fSide);
      if (this._boardTheme.isAnimating?.()) this.wake?.(600);
    }
    if (g) this._syncGuide(g);
  },

  _flipRevealSlot(so, staggerMs = 0) {
    if (!so?.topGrp || so.flipping) return;
    so.flipping = true;
    const baseY = so.topGrp.position.y;
    const startFlip = () => {
      if (!so?.topGrp) { if (so) so.flipping = false; return; }
      this.wake(620);
      let flippedSfx = false, landedSfx = false;
      this._anims.push({
        t: 0, dur: 0.36, // 0.11s lift + 0.16s 180° flip + 0.09s slap
        update: u => {
          const t = u * 0.36;
          if (t < 0.11) {
            const p = t / 0.11;
            const ep = 1 - Math.pow(1 - p, 2);
            so.topGrp.position.y = baseY + 0.55 * ep;
            so.topGrp.rotation.z = Math.PI;
          } else if (t < 0.27) {
            if (!flippedSfx) { flippedSfx = true; SFX.play('flip'); }
            const p = (t - 0.11) / 0.16;
            const ep = 1 - Math.pow(1 - p, 2.1);
            so.topGrp.position.y = baseY + 0.55 + Math.sin(p * Math.PI) * 0.16;
            so.topGrp.rotation.z = Math.PI * (1 - ep);
          } else {
            const p = (t - 0.27) / 0.09;
            so.topGrp.position.y = baseY + 0.55 * (1 - p * p);
            so.topGrp.rotation.z = 0;
            if (!landedSfx && p > 0.8) { landedSfx = true; SFX.play('place'); }
          }
        },
        done: () => {
          if (so.topGrp) {
            so.topGrp.position.y = baseY;
            so.topGrp.rotation.z = 0;
            so.topGrp.scale.setScalar(1.035);
            this._anims.push({
              t: 0, dur: 0.07,
              update: u => { if (so.topGrp) so.topGrp.scale.setScalar(1.035 - 0.035 * u); },
              done: () => { if (so.topGrp) so.topGrp.scale.setScalar(1); }
            });
          }
          so.flipping = false;
          if (so.hudSprite) so.hudSprite.visible = true;
          this._spawnRing(so.pos.x, MAT_Y + 0.08, so.pos.z, '#fde047', 1.8);
        }
      });
    };
    if (staggerMs > 0) setTimeout(startFlip, staggerMs);
    else startFlip();
  },
  _syncSlot(so, m, g, V, E, DB) {
    const THREE = this.THREE;
    if (!m) {
      if (so.uid) { this._clearGrp(so.unitGrp); so.uid = so.cid = null; so.topGrp = so.enGrp = so.hudSprite = so.condGrp = so.spreadSprite = so.spreadSubSprite = null; so.enSig = so.toolId = ''; so.cond = null; }
      return;
    }
    so.unitGrp.visible = !this._slotPlaceLock[so.key];
    const c = DB[m.id];
    if (so.uid !== m.u || so.cid !== m.id) {
      this._clearGrp(so.unitGrp); so.uid = m.u; so.cid = m.id;
      so.enGrp = new THREE.Group(); so.unitGrp.add(so.enGrp);
      so.topGrp = this._makeCardSlab(c, so.w, so.h); so.topGrp.userData = { slotKey:so.key, role:'card' }; so.unitGrp.add(so.topGrp);
      so.hudSprite = this._makeUnitHudSprite(so.w * 0.92);
      so.hudSprite.position.set(0, 0.16, so.h / 2 + 0.16);
      so.unitGrp.add(so.hudSprite);
      so.condGrp = new THREE.Group(); so.unitGrp.add(so.condGrp);
      so.enSig = so.toolId = ''; so.cond = null; so.abUsed = false; so.faceDown = false; so.flipping = false;
    }

    /* Unified Energy + Tool Stack: 1-3 Vertical, 4+ ALL Horizontal Left-Aligned Staircase */
    const enSig = m.en.map(e => e.id).join(','), toolId = m.tool?.id || '';
    if (enSig !== so.enSig || toolId !== so.toolId) {
      so.enSig = enSig; so.toolId = toolId; this._clearGrp(so.enGrp);
      const atts = [...m.en, ...(m.tool ? [m.tool] : [])];
      const n = atts.length;
      atts.forEach((eo, i) => {
        const pose = this._attachPose(i, n, so.w, so.h, so.key);
        const ec = DB[eo.id] || { id: eo.id, cat: 'energy', type: 'colorless' };
        const slab = this._makeCardSlab(ec, so.w * 0.98, so.h * 0.98);
        slab.position.set(pose.x, pose.y, pose.z);
        slab.rotation.y = pose.rotY;
        so.enGrp.add(slab);
      });
      const ly = n * LAYER_STEP;
      so.topGrp.position.y = ly + CT / 2;
      so.hudSprite.position.y = ly + 0.16;
    }

    const mx = E.mHp(m), rem = Math.max(0, mx - m.dmg);
    const enTypes = m.en.map(e => DB[e.id]?.type || 'colorless');
    const canAb = so.key.startsWith('p-') && E.canUseAbility(so.key);
    this._updateUnitHudSprite(so.hudSprite, rem, mx, enTypes, canAb, Boolean(m.abUsed));

    if (so.cond !== m.cond) {
      so.cond = m.cond; this._clearGrp(so.condGrp);
      if (m.cond === 'paralyzed') { const r = new THREE.Mesh(new THREE.TorusGeometry(so.w * 0.58, 0.036, 8, 24), new THREE.MeshBasicMaterial({ color:'#facc15', transparent:true, opacity:0.95 })); r.rotation.x = Math.PI / 2; r.position.y = 0.24; so.condGrp.add(r); }
      else if (m.cond === 'poisoned') for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(this._pGeo, new THREE.MeshStandardMaterial({ color:'#a855f7', emissive:'#9333ea', emissiveIntensity:0.95 })); b.userData = { ownGeo:false, phase:i * 1.1, rx:(Math.random() - .5) * .7, rz:(Math.random() - .5) * .9 }; so.condGrp.add(b); }
      else if (m.cond === 'burned') { const b = this._makeBadgeSprite('🔥 灼傷', '#7c2d12', '#fed7aa', 0.85); b.position.set(0, 0.58, 0); so.condGrp.add(b); }
      else if (m.cond === 'asleep') { const b = this._makeBadgeSprite('Zzz 睡眠', '#1e3a8a', '#bae6fd', 0.88); b.position.set(0, 0.58, 0); so.condGrp.add(b); }
    }

    /* 2x Larger High-Contrast Spread Damage Counter + Clickable Visible -10 Undo Pill */
    const bs = V.boardSel;
    if (bs?.kind === 'spread' && so.key.startsWith('a-ben-')) {
      const bi = +so.key.split('-')[2], val = bs.al[bi] || 0;
      if (val > 0) {
        if (!so.spreadSprite) { so.spreadSprite = this._makeBadgeSprite('', '#be123c', '#fff', 1.32); if (so.spreadSprite.material) { so.spreadSprite.material.depthTest = false; so.spreadSprite.material.depthWrite = false; } so.spreadSprite.renderOrder = 999; so.spreadSprite.position.set(0, 0.85, -0.14); so.unitGrp.add(so.spreadSprite); }
        if (!so.spreadSubSprite) { so.spreadSubSprite = this._makeBadgeSprite('−10', '#091326', '#fda4af', 0.86); so.spreadSubSprite.position.set(0, 0.72, 0.34); so.spreadSubSprite.renderOrder = 25; so.spreadSubSprite.userData = { ...so.spreadSubSprite.userData, role:'spSub', bi }; so.unitGrp.add(so.spreadSubSprite); }
        this._updateBadgeSprite(so.spreadSprite, val >= bs.caps[bi] ? `-${val} 氣絕` : `-${val}`, val >= bs.caps[bi] ? '#ca8a04' : '#be123c', '#ffffff');
        so.spreadSprite.visible = true;
        so.spreadSubSprite.visible = true;
        so.spreadSubSprite.userData.bi = bi;
      } else {
        if (so.spreadSprite) so.spreadSprite.visible = false;
        if (so.spreadSubSprite) so.spreadSubSprite.visible = false;
      }
    } else {
      if (so.spreadSprite) so.spreadSprite.visible = false;
      if (so.spreadSubSprite) so.spreadSubSprite.visible = false;
    }
    so.abUsed = Boolean(m.abUsed);
    const hideOpp = Boolean(g.ph === 'setup' && so.key.startsWith('a-'));
    if (hideOpp) {
      so.faceDown = true;
      if (so.topGrp) { so.topGrp.rotation.z = Math.PI; so.topGrp.rotation.y = so.key.startsWith('p-') ? Math.PI : 0; }
      if (so.hudSprite) so.hudSprite.visible = false;
    } else if (so.faceDown) {
      so.faceDown = false;
      if (so.hudSprite) so.hudSprite.visible = false;
      const _stIdx = Math.max(0, Object.keys(SLOT_POS).indexOf(so.key));
      this._flipRevealSlot(so, _stIdx * 60);
    } else if (!so.flipping) {
      if (so.topGrp) so.topGrp.rotation.z = 0;
      if (so.hudSprite) so.hudSprite.visible = true;
    }
  },

  /* ---------- Raycasting, Double-Click Ability, Strict Drop Rules ---------- */
  _setNdc(cx, cy) {
    const pt = toPt(cx, cy), w = isPortRot() ? innerHeight : innerWidth, h = isPortRot() ? innerWidth : innerHeight;
    this._ndc.set((pt.x / w) * 2 - 1, -(pt.y / h) * 2 + 1);
  },
  _raycastAll(cx, cy) {
    if (!this.ready) return []; this._setNdc(cx, cy); this._raycaster.setFromCamera(this._ndc, this.camera);
    const list = [...Object.values(this._slotObjs).map(s => s.hitPlane), this._stadium.grp, this._decks.a.stack, this._decks.p.stack, this._discards.a.topCard, this._discards.p.topCard, this._matMesh];
    return this._raycaster.intersectObjects(list, true);
  },
  _bindCanvasEvents(cv) {
    /* v134-setup-drag-hand-parity */
    let downPt = null, downSlot = null, dragging = false, activePid = null;
    const detachWin = () => {
      removeEventListener('pointermove', onWinMove);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
    };
    const resetLocal = () => {
      detachWin();
      dragging = false; downSlot = null; downPt = null; activePid = null;
    };
    this._abortCanvasDrag = resetLocal;
    const handleDragMove = ev => {
      const pt = toPt(ev.clientX, ev.clientY);
      const g = this.E?.G, isMyPromo = g && ((g.mode === 'pvp' && g.pendingPromote === this.E._pvpRole) || (g.mode !== 'pvp' && g.pendingPromote === 'p'));
      const inSet = g && g.ph === 'setup' && !(g.mode === 'pvp' && g.p.prz.length > 0);
      const canD = downSlot.startsWith('p-') && !this.V?.boardSel && (inSet || (downSlot.startsWith('p-ben-') && (isMyPromo || Boolean(this.V?.swapMode) || this.E.canRetreatNow())));
      if (!dragging && canD && Math.hypot(pt.x - downPt.x, pt.y - downPt.y) > 14) {
        dragging = true;
        this.V?._resetSlotTapState?.();
        this._dragSlotObj = this._slotObjs[downSlot];
        const bMax = this.E?.getBenchMax ? this.E.getBenchMax('p') : 5;
        const _tgs = inSet ? ['p-act', ...Array.from({ length: bMax }, (_, i) => 'p-ben-' + i), 'p-hand'].filter(k => k !== downSlot) : ['p-act'];
        this.setDropTargets(_tgs);
        SFX.play('pickup');
      }
      if (dragging && this._dragSlotObj) {
        this._setNdc(ev.clientX, ev.clientY);
        this._raycaster.setFromCamera(this._ndc, this.camera);
        if (this._raycaster.ray.intersectPlane(this._dragPlane, this._dragHit)) {
          this._dragTarget = { x: this._dragHit.x, y: MAT_Y + 1.15, z: this._dragHit.z };
        }
        const _nh = this.hitDrop(ev.clientX, ev.clientY, [...this._dropTgs]);
        if (_nh && _nh !== this._hoverDropKey) SFX.play('hoverSlot');
        this._hoverDropKey = _nh;
        const _hd = document.getElementById('hand-dock');
        if (_hd && this._dropTgs.has('p-hand')) _hd.classList.toggle('drop-hv', _nh === 'p-hand');
      }
    };
    const onWinMove = ev => {
      if (!this.active || !downSlot || !downPt) return;
      if (activePid !== null && ev.pointerId !== undefined && ev.pointerId !== activePid) return;
      handleDragMove(ev);
    };
    cv.addEventListener('contextmenu', ev => {
      if (!this.active || this.V?.boardSel?.kind !== 'spread') return;
      ev.preventDefault();
      const sk = this._raycastAll(ev.clientX, ev.clientY)[0]?.object?.userData?.slotKey;
      if (sk?.startsWith('a-ben-')) {
        const bi = +sk.split('-')[2];
        if (this.V.boardSel.al[bi] > 0) { this.V.boardSel.al[bi] = Math.max(0, this.V.boardSel.al[bi] - 10); this.V.render(); }
      }
    });
    cv.addEventListener('pointerdown', ev => {
      if (!this.active || ev.button > 0) return; SFX.unlock();
      resetLocal();
      const hits = this._raycastAll(ev.clientX, ev.clientY); downPt = toPt(ev.clientX, ev.clientY); downSlot = null; dragging = false; activePid = ev.pointerId ?? null;
      const sk = hits[0]?.object?.userData?.slotKey; if (sk && this.E?.byKey(sk)) downSlot = sk;
      addEventListener('pointermove', onWinMove, { passive: true });
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    });
    cv.addEventListener('pointermove', ev => {
      if (!this.active) return; const pt = toPt(ev.clientX, ev.clientY);
      if (dragging && this._dragSlotObj) return;
      if (this._dropTgs.size) { this._hoverKey = null; return; }
      if (this.V?.boardSel?.kind === 'spread') {
        const subs = Object.values(this._slotObjs).filter(s => s.key.startsWith('a-ben-') && s.spreadSubSprite?.visible).map(s => s.spreadSubSprite);
        if (subs.length) {
          this._setNdc(ev.clientX, ev.clientY); this._raycaster.setFromCamera(this._ndc, this.camera);
          if (this._raycaster.intersectObjects(subs, false).length) { cv.style.cursor = 'pointer'; return; }
        }
      }
      const ud = this._raycastAll(ev.clientX, ev.clientY)[0]?.object?.userData;
      this._hoverKey = (this.E?.G?.ph === 'setup' && ud?.slotKey?.startsWith('a-')) ? null : (ud?.slotKey || null);
      cv.style.cursor = (this._hoverKey || ['stadium','discard'].includes(ud?.role)) ? 'pointer' : 'default';
    });
    const end = ev => {
      if (activePid !== null && ev.pointerId !== undefined && ev.pointerId !== activePid) return;
      if (dragging && downSlot) {
        const from = downSlot, so = this._dragSlotObj;
        const hk = ev.type === 'pointercancel' ? null : this.hitDrop(ev.clientX, ev.clientY, [...this._dropTgs]);
        const relPos = so ? { x: so.unitGrp.position.x, y: so.unitGrp.position.y, z: so.unitGrp.position.z } : null;
        this._dragSlotObj = null; this._dragTarget = null; this._hoverDropKey = null;
        this.setDropTargets([]); resetLocal();
        const tx = so ? (so.curX ?? so.pos.x) : 0, tz = so ? (so.curZ ?? so.pos.z) : 0, tsc = so ? (so.curScale ?? 1) : 1;
        if (hk && so) {
          so.unitGrp.position.set(tx, MAT_Y + 0.03, tz); so.unitGrp.rotation.set(0, this._unitYawForSlot(so.key), 0); so.unitGrp.scale.setScalar(tsc);
          const g = this.E.G, inSet = g && g.ph === 'setup' && !(g.mode === 'pvp' && g.p.prz.length > 0);
          if (inSet && hk === 'p-hand') {
            this.E.returnSetupToHand(from);
          } else {
            this._lastDropRelease = { toKey: hk, fromKey: from, ...relPos, at: performance.now() };
            if (inSet) this.E.moveSetupSlot(from, hk);
            else if (from.startsWith('p-ben-') && hk === 'p-act') this.E.swapBenchToActive(+from.split('-')[2]);
          }
        } else if (so) {
          const sx = so.unitGrp.position.x, sy = so.unitGrp.position.y, sz = so.unitGrp.position.z;
          const rX = so.unitGrp.rotation.x, rZ = so.unitGrp.rotation.z, sc0 = so.unitGrp.scale.x;
          const _snapReset = () => { so.unitGrp.position.set(tx, MAT_Y + 0.03, tz); so.unitGrp.rotation.set(0, this._unitYawForSlot(so.key), 0); so.unitGrp.scale.setScalar(tsc); };
          this._anims.push({
            _isDragSnap: true, _snapReset, t: 0, dur: 0.18,
            update: u => { const e = 1 - Math.pow(1 - u, 2.4); so.unitGrp.position.set(sx + (tx - sx) * e, sy + (MAT_Y + 0.03 - sy) * e, sz + (tz - sz) * e); so.unitGrp.rotation.set(rX * (1 - e), 0, rZ * (1 - e)); so.unitGrp.scale.setScalar(sc0 + (tsc - sc0) * e); },
            done: _snapReset
          });
        }
        return;
      }
      if (!downPt) { resetLocal(); return; }
      const pt = toPt(ev.clientX, ev.clientY), mv = Math.hypot(pt.x - downPt.x, pt.y - downPt.y);
      resetLocal();
      if (ev.type === 'pointercancel' || mv > 18 || ev.target !== cv) return;
      if (this.V?.boardSel?.kind === 'spread') {
        const subs = Object.values(this._slotObjs).filter(s => s.key.startsWith('a-ben-') && s.spreadSubSprite?.visible).map(s => s.spreadSubSprite);
        if (subs.length) {
          this._setNdc(ev.clientX, ev.clientY); this._raycaster.setFromCamera(this._ndc, this.camera);
          const sh = this._raycaster.intersectObjects(subs, false)[0];
          if (sh) {
            const bi = sh.object.userData.bi;
            if (this.V.boardSel.al[bi] > 0) { this.V.boardSel.al[bi] = Math.max(0, this.V.boardSel.al[bi] - 10); SFX.play('tap'); this.V.render(); }
            return;
          }
        }
      }
      const ud = this._raycastAll(ev.clientX, ev.clientY)[0]?.object?.userData;
      if (!ud) { this.V?._resetSlotTapState?.(); this.V?.closePop?.(); return; }
      if (ud.role === 'stadium') { this.V?._resetSlotTapState?.(); this.V?.closePop?.(); document.querySelector('[data-a="sta"]')?.click(); }
      else if (ud.role === 'discard') { this.V?._resetSlotTapState?.(); this.V?.closePop?.(); document.querySelector(`[data-a="disView"][data-v="${ud.side}"]`)?.click(); }
      else if (ud.role === 'deck') { this.V?._resetSlotTapState?.(); this.V?.closePop?.(); this.V?.toast?.(`${ud.side === 'p' ? '我方' : '對手'}牌庫剩餘 ${this.E?.G?.[ud.side]?.dk?.length ?? 0} 張`); }
      else if (ud.slotKey) {
        if (this.E?.G?.ph === 'setup' && ud.slotKey.startsWith('a-')) return;
        const k = ud.slotKey, now = Date.now();
        /* v140-unified-slot-tap */
        this._last3dTap = { k: '', at: 0 };
        if (this.V?.boardSel) {
          this.V._resetSlotTapState?.();
          this.V?.slotEl(k)?.click();
        } else if (this.V?.handleMonSlotTap) {
          this.V.handleMonSlotTap(k, {
            onAbility: () => { SFX.play('en'); }
          });
        } else {
          this.V?.slotEl(k)?.click();
        }
        SFX.play('tap');
      } else {
        this.V?._resetSlotTapState?.();
        this.V?.closePop?.();
      }
    };
    /* v134: pointerup/pointercancel dynamically bound to window during drag */
  },

  cancelDrag() {
    this._abortCanvasDrag?.();
    this._last3dTap = { k: '', at: 0 };
    this.V?._resetSlotTapState?.();
    if (this._anims?.length) {
      this._anims = this._anims.filter(an => {
        if (!an._isDragSnap) return true;
        an._snapReset?.();
        return false;
      });
    }
    const so = this._dragSlotObj;
    this._dragSlotObj = null; this._dragTarget = null; this._hoverDropKey = null;
    if (so?.unitGrp) {
      so.unitGrp.position.set(so.curX ?? so.pos.x, MAT_Y + 0.03, so.curZ ?? so.pos.z);
      so.unitGrp.rotation.set(0, this._unitYawForSlot(so.key), 0);
      so.unitGrp.scale.setScalar(so.curScale ?? 1);
    }
    document.getElementById('hand-dock')?.classList.remove('drop-ok', 'drop-hv');
    this.setDropTargets([]);
  },
  setDropTargets(tgs) { this.wake?.(600);
    this._dropTgs = new Set(tgs || []); this._syncFocusVisuals?.();
    this._hoverDropKey = null;
    if (this._dropTgs.size) this._hoverKey = null;
    if (this._matCastGlow) this._matCastGlow.visible = this._dropTgs.has('CAST');
    const _hd = document.getElementById('hand-dock');
    if (_hd) { const _okH = this._dropTgs.has('p-hand'); _hd.classList.toggle('drop-ok', _okH); if (!_okH) _hd.classList.remove('drop-hv'); }
    const needOppView = [...this._dropTgs].some(k => k.startsWith('a-'));
    if (needOppView) {
      if (!this._dragCamSaved) this._dragCamSaved = this.camKey;
      if (this.camKey !== 'overview') this.setCamera('overview');
    } else if (this._dragCamSaved) {
      const prev = this._dragCamSaved;
      this._dragCamSaved = null;
      setTimeout(() => {
        if (!this._camTimer && !this._dropTgs.size && !this._boardCamSaved && this.camKey === 'overview' && prev !== 'overview') this.setCamera(prev);
      }, 90);
    }
  },
  hitDrop(cx, cy, tgs) {
    if (!this.ready || !tgs?.length) return null;
    if (tgs.includes('p-hand')) {
      const _els = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(cx, cy) : [];
      if (_els.some(el => el?.closest?.('[data-drop="p-hand"], #p-hand'))) return 'p-hand';
      const _hd = document.getElementById('hand-dock');
      if (_hd) {
        const _r = _hd.getBoundingClientRect();
        if (_r.width > 0 && _r.height > 0 && cx >= _r.left - 12 && cx <= _r.right + 12 && cy >= _r.top - 12 && cy <= _r.bottom + 12) return 'p-hand';
      }
    }
    this._setNdc(cx, cy); this._raycaster.setFromCamera(this._ndc, this.camera);
    const validSlots = Object.values(this._slotObjs).filter(s => tgs.includes(s.key)).map(s => s.hitPlane);
    if (validSlots.length) {
      const sh = this._raycaster.intersectObjects(validSlots, false);
      if (sh.length) return sh[0].object.userData.slotKey;
    }
    if (tgs.includes('CAST') && this._raycaster.intersectObject(this._matMesh, false).length) return 'CAST';
    return null;
  },
  drawDragArc(sx, sy, tx, ty, hitKey) {
    if (hitKey && hitKey !== this._hoverDropKey) SFX.play('hoverSlot');
    this._hoverDropKey = hitKey || null;
  },
  clearDragArc() { this._hoverDropKey = null; if (this._matCastGlow) this._matCastGlow.visible = false; this.wake?.(260); },

  /* ---------- Full 3D Choreography: Swap, Energy Rear-Tuck, Dissolve Cast, Deal Prizes, Center Reveal ---------- */
  _rrect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  },
  _getGlowSpriteTex() {
    if (this._glowTex) return this._glowTex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.88)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.24)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    ctx.save(); ctx.translate(64, 64);
    for (let k = 0; k < 2; k++) {
      ctx.rotate(Math.PI / 2);
      const sg = ctx.createLinearGradient(-56, 0, 56, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.42, 'rgba(255,255,255,0.45)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.95)');
      sg.addColorStop(0.58, 'rgba(255,255,255,0.45)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(-56, -2.5, 112, 5);
    }
    ctx.restore();
    this._glowTex = new this.THREE.CanvasTexture(c);
    return this._glowTex;
  },
  _getSoftRingTex() {
    if (this._softRingTex) return this._softRingTex;
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 52, 128, 128, 122);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.68, 'rgba(255,255,255,0.96)');
    g.addColorStop(0.80, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    this._softRingTex = new this.THREE.CanvasTexture(c);
    return this._softRingTex;
  },
  _getSoftBloomTex() {
    if (this._cardGlowTex) return this._cardGlowTex;
    const c = document.createElement('canvas'); c.width = 256; c.height = 358;
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 46;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    this._rrect(ctx, 56, 56, 144, 246, 24); ctx.fill();
    ctx.restore();
    this._cardGlowTex = new this.THREE.CanvasTexture(c);
    return this._cardGlowTex;
  },
  _getHollowFrameTex(hexCol = '#38bdf8') {
    if (!this._frameTexCache) this._frameTexCache = new Map();
    if (this._frameTexCache.has(hexCol)) return this._frameTexCache.get(hexCol);
    const c = document.createElement('canvas'); c.width = 512; c.height = 716;
    const ctx = c.getContext('2d');
    const bx = 90, by = 90, bw = 332, bh = 536, br = 26;
    const drawPass = (stroke, lw, blur, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.shadowColor = stroke;
      ctx.shadowBlur = blur;
      this._rrect(ctx, bx, by, bw, bh, br);
      ctx.stroke();
      ctx.restore();
    };
    drawPass(hexCol, 18, 24, 0.48);
    drawPass(hexCol, 8, 10, 0.80);
    drawPass('#ffffff', 3, 4, 0.88);
    const tex = new this.THREE.CanvasTexture(c);
    this._frameTexCache.set(hexCol, tex);
    return tex;
  },
  _getCardShadowTex() {
    if (this._cardShadowTex) return this._cardShadowTex;
    const c = document.createElement('canvas'); c.width = 256; c.height = 358;
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.shadowColor = 'rgba(2,6,23,0.92)'; ctx.shadowBlur = 34;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    this._rrect(ctx, 44, 44, 168, 270, 20); ctx.fill();
    ctx.restore();
    this._cardShadowTex = new this.THREE.CanvasTexture(c);
    return this._cardShadowTex;
  },
  _getBeamTex() {
    if (this._beamTex) return this._beamTex;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    const hx = ctx.createLinearGradient(0, 0, 128, 0);
    hx.addColorStop(0, 'rgba(255,255,255,0)');
    hx.addColorStop(0.28, 'rgba(255,255,255,0.45)');
    hx.addColorStop(0.5, 'rgba(255,255,255,1)');
    hx.addColorStop(0.72, 'rgba(255,255,255,0.45)');
    hx.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hx; ctx.fillRect(0, 0, 128, 256);
    ctx.globalCompositeOperation = 'destination-in';
    const vy = ctx.createLinearGradient(0, 0, 0, 256);
    vy.addColorStop(0, 'rgba(255,255,255,0)');
    vy.addColorStop(0.25, 'rgba(255,255,255,0.85)');
    vy.addColorStop(0.85, 'rgba(255,255,255,1)');
    vy.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = vy; ctx.fillRect(0, 0, 128, 256);
    this._beamTex = new this.THREE.CanvasTexture(c);
    return this._beamTex;
  },
  _spawnParticles(x, y, z, col = '#facc15', n = 20, sp = 4.2, target = null, opts = {}) {
    if (!this.ready) return;
    const THREE = this.THREE, tex = this._getGlowSpriteTex();
    const host = (opts.overlay && this.overlayScene) ? this.overlayScene : this.scene;
    const baseSz = opts.size || 0.30, grav = opts.gravity ?? 7.2, upB = opts.upBias ?? 1.1;
    const maxBase = opts.life || 0.52;
    for (let i = 0; i < n; i++) {
      const tint = (opts.altCol && i % 3 === 0) ? opts.altCol : (i % 5 === 0 ? '#ffffff' : col);
      const mat = new THREE.SpriteMaterial({
        map: tex, color: tint, transparent: true, opacity: 1,
        blending: THREE.AdditiveBlending, depthWrite: false, depthTest: !opts.overlay
      });
      const m = new THREE.Sprite(mat);
      const sz = baseSz * (0.65 + Math.random() * 0.85);
      m.scale.setScalar(sz);
      const r0 = opts.spreadR ? (Math.random() * opts.spreadR) : 0;
      const a = Math.random() * Math.PI * 2, el = Math.random() * 0.78 + 0.18;
      const v = sp * (0.38 + Math.random() * 0.78);
      m.position.set(x + Math.cos(a) * r0, y + (opts.spreadY ? (Math.random() - 0.5) * opts.spreadY : 0), z + Math.sin(a) * r0);
      host.add(m);
      this._particles.push({
        m, parent: host, baseSize: sz, grav,
        swirl: Boolean(opts.swirl), cx: x, cz: z, ang: a, rad: Math.max(0.28, r0 || (0.35 + Math.random() * 0.65)),
        vx: Math.cos(a) * Math.cos(el) * v,
        vy: Math.sin(el) * v + upB,
        vz: Math.sin(a) * Math.cos(el) * v,
        life: 0, max: maxBase + Math.random() * 0.32, target
      });
    }
    this.wake(900);
  },
  _spawnRing(x, y, z, col = '#facc15', maxS = 2.6, dur = 0.48) {
    if (!this.ready) return;
    const THREE = this.THREE;
    if (!this._ringGeo) this._ringGeo = new THREE.PlaneGeometry(0.92, 0.92);
    const mat = new THREE.MeshBasicMaterial({
      map: this._getSoftRingTex(), color: col, transparent: true, opacity: 0.96,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    const r = new THREE.Mesh(this._ringGeo, mat);
    r.rotation.x = -Math.PI / 2; r.position.set(x, y, z); this.scene.add(r);
    this._anims.push({
      t: 0, dur,
      update: u => {
        const e = 1 - Math.pow(1 - u, 2.4);
        r.scale.setScalar(0.55 + e * maxS * 0.95);
        mat.opacity = Math.pow(1 - u, 1.35) * 0.95;
      },
      done: () => { this.scene.remove(r); mat.dispose(); }
    });
    this.wake(Math.ceil(dur * 1000) + 120);
  },
  fxPop(k, txt, col = '#fda4af') {
    const p = SLOT_POS[k]; if (!this.ready || !p) return;
    const host = this.overlayScene || this.scene;
    const isDmg = String(txt || '').startsWith('-');
    const baseW = isDmg ? 1.36 : 1.18;
    const sp = this._makeBadgeSprite(String(txt), isDmg ? '#3b0714' : '#091326', col, baseW);
    sp.material.depthTest = false;
    sp.material.depthWrite = false;
    sp.renderOrder = 999;
    const baseY = MAT_Y + 0.78;
    sp.position.set(p.x, baseY, p.z);
    host.add(sp);
    const sx0 = sp.scale.x, sy0 = sp.scale.y;
    this.wake(1350);
    this._anims.push({
      t: 0, dur: 1.12,
      update: u => {
        const popSc = u < 0.16 ? (0.55 + (u / 0.16) * 0.65) : u < 0.30 ? (1.20 - ((u - 0.16) / 0.14) * 0.20) : 1.0;
        sp.scale.set(sx0 * popSc, sy0 * popSc, 1);
        sp.position.y = baseY + Math.pow(u, 0.72) * 1.18;
        sp.material.opacity = u < 0.72 ? 1 : Math.max(0, 1 - (u - 0.72) / 0.28);
      },
      done: () => { host.remove(sp); sp.material.map.dispose(); sp.material.dispose(); }
    });
  },
  fxSpreadHit(k, dmg) {
    const so = this._slotObjs[k], p = SLOT_POS[k];
    if (!this.ready || !p || !(dmg > 0)) return;
    this.wake(1400);
    this._spawnRing(p.x, MAT_Y + 0.15, p.z, '#f43f5e', 2.6, 0.44);
    this._spawnParticles(p.x, MAT_Y + 0.36, p.z, '#c084fc', 16, 3.6, null, {
      altCol: '#fda4af', gravity: 4.0, upBias: 1.3, size: 0.30, life: 0.48, spreadR: 0.24
    });
    this.fxPop(k, `-${dmg}`, '#fda4af');
    if (so?.unitGrp) {
      this._anims.push({
        t: 0, dur: 0.32,
        update: u => { so.unitGrp.position.x = so.pos.x + Math.sin(u * 30) * (1 - u) * 0.18; },
        done: () => { so.unitGrp.position.x = so.pos.x; }
      });
    }
  },

  /* Unified Active <-> Bench Swap: Old Active SLIDES flat on mat; New Active FLIES HIGH and SLAMS down! */
  fxSwap(newActKey, newBenKey, hadRetreating = true) {
    if (!this.ready) return;
    const actO = this._slotObjs[newActKey], benO = this._slotObjs[newBenKey];
    if (!actO || !benO) return;
    SFX.play('slide');
    // 1. Incoming Bench -> Active: drop straight from lifted cursor point if dragged, else high airborne arc + slam!
    const rel = this._lastDropRelease && this._lastDropRelease.toKey === newActKey && (performance.now() - this._lastDropRelease.at < 600) ? this._lastDropRelease : null;
    this._lastDropRelease = null;
    const ax0 = rel ? rel.x : benO.pos.x, ay0 = rel ? rel.y : (MAT_Y + 0.03), az0 = rel ? rel.z : benO.pos.z;
    const ax1 = actO.pos.x, az1 = actO.pos.z;
    this._anims.push({
      t: 0, dur: rel ? 0.22 : 0.44,
      update: u => {
        if (rel) {
          const e = 1 - Math.pow(1 - u, 2.5);
          actO.unitGrp.position.set(ax0 + (ax1 - ax0) * e, ay0 + (MAT_Y + 0.03 - ay0) * (u * u), az0 + (az1 - az0) * e);
          actO.unitGrp.rotation.x = 0;
        } else {
          const e = u < 0.78 ? (1 - Math.pow(1 - u / 0.78, 2.2)) : 1;
          const arc = u < 0.78 ? Math.sin((u / 0.78) * Math.PI) * 2.15 : (1 - (u - 0.78) / 0.22) * 0.28;
          actO.unitGrp.position.set(ax0 + (ax1 - ax0) * e, MAT_Y + 0.03 + arc, az0 + (az1 - az0) * e);
          actO.unitGrp.rotation.x = u < 0.78 ? Math.sin((u / 0.78) * Math.PI) * -0.22 : 0;
        }
      },
      done: () => {
        actO.unitGrp.position.set(ax1, MAT_Y + 0.03, az1); actO.unitGrp.rotation.x = 0;
        SFX.play('slap'); this._shake = 0.14;
        this._spawnRing(ax1, MAT_Y + 0.1, az1, '#fde047', 2.2);
      }
    });
    // 2. Retreating Active -> Bench: slides smoothly FLAT right along the table surface!
    if (hadRetreating && benO.uid) {
      const bx0 = actO.pos.x, bz0 = actO.pos.z, bx1 = benO.pos.x, bz1 = benO.pos.z;
      this._anims.push({
        t: 0, dur: 0.36,
        update: u => {
          const e = 1 - Math.pow(1 - u, 2.6);
          benO.unitGrp.position.set(bx0 + (bx1 - bx0) * e, MAT_Y + 0.03, bz0 + (bz1 - bz0) * e);
        },
        done: () => { benO.unitGrp.position.set(bx1, MAT_Y + 0.03, bz1); }
      });
    }
  },

  /* 5-Phase Real Energy Card Rear-Tuck + 18 Spiraling Elemental Particles */
  _getEnergyOrbTex(type) {
    const key = String(type || 'colorless').toLowerCase();
    if (!this._orbTexCache) this._orbTexCache = new Map();
    if (this._orbTexCache.has(key)) return this._orbTexCache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const col = TYPE_HEX[key] || TYPE_HEX[type] || '#38bdf8';
    // Soft elemental outer aura
    const aura = ctx.createRadialGradient(128, 128, 42, 128, 128, 124);
    aura.addColorStop(0, 'rgba(255,255,255,0.95)');
    aura.addColorStop(0.45, col);
    aura.addColorStop(0.74, col + '66');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura; ctx.fillRect(0, 0, 256, 256);
    if (typeof drawEnergyOrb === 'function') {
      drawEnergyOrb(ctx, key, 128, 128, 76);
    } else {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(128, 128, 72, 0, Math.PI * 2); ctx.fill();
    }
    // Crisp glossy highlight ring
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 6;
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(128, 128, 77, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    const tex = new this.THREE.CanvasTexture(c);
    tex.colorSpace = this.THREE.SRGBColorSpace;
    this._orbTexCache.set(key, tex);
    return tex;
  },
  fxEnergy(pt, k, type, cardObj = null) {
    const so = this._slotObjs[k]; if (!this.ready || !so) return Promise.resolve();
    const THREE = this.THREE;
    const tKey = String(type || cardObj?.type || 'colorless').toLowerCase();
    const col = TYPE_HEX[tKey] || TYPE_HEX[type] || '#38bdf8';
    const isOpp = String(k || '').startsWith('a-');
    const sx = so.pos.x, sz = so.pos.z;

    this.wake(950);
    SFX.play('en');

    // Launch point: raycast release pt or hand edge; pull back slightly if released right on top so the arc always reads cleanly
    const startP = new THREE.Vector3(0, MAT_Y + 1.15, isOpp ? -4.7 : 4.5);
    if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y) && this._dragPlane) {
      this._setNdc(pt.x, pt.y);
      this._raycaster.setFromCamera(this._ndc, this.camera);
      const hitP = new THREE.Vector3();
      if (this._raycaster.ray.intersectPlane(this._dragPlane, hitP)) {
        startP.copy(hitP);
        startP.y = Math.max(startP.y, MAT_Y + 0.72);
      }
    }
    const endP = new THREE.Vector3(sx + so.w * 0.22, MAT_Y + 0.24, sz + so.h * 0.26);
    if (Math.hypot(endP.x - startP.x, endP.z - startP.z) < 2.15) {
      startP.x = sx + (sx >= 0 ? -0.45 : 0.45);
      startP.z = sz + (isOpp ? -2.25 : 2.25);
      startP.y = MAT_Y + 1.18;
    }
    const ctrlP = new THREE.Vector3(
      (startP.x + endP.x) * 0.5 + (sx >= 0 ? -0.48 : 0.48),
      Math.max(startP.y, endP.y) + 1.85,
      (startP.z + endP.z) * 0.5
    );

    // 1. Pocket circular glowing elemental orb sprite
    const orbMat = new THREE.SpriteMaterial({
      map: this._getEnergyOrbTex(tKey), transparent: true, opacity: 1, depthWrite: false
    });
    const orb = new THREE.Sprite(orbMat);
    orb.position.copy(startP);
    orb.scale.setScalar(0.86);
    this.scene.add(orb);

    // 2. Soft additive core halo traveling with orb
    const haloMat = new THREE.SpriteMaterial({
      map: this._getGlowSpriteTex(), color: col, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.copy(startP);
    halo.scale.setScalar(1.38);
    this.scene.add(halo);

    // 3. Magnetic snap card-rim glow lying flat on target card (zero board dimming, zero text washout)
    const rimGeo = new THREE.PlaneGeometry(so.w * 1.44, so.h * 1.38);
    const rimMat = new THREE.MeshBasicMaterial({
      map: this._getHollowFrameTex(col), color: '#ffffff', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(sx, MAT_Y + 0.11, sz);
    this.scene.add(rim);

    let struck = false, lastTrail = -1;
    const dur = 0.52;

    return new Promise(res => {
      this._anims.push({
        t: 0, dur,
        update: u => {
          if (u < 0.54) {
            const p = u / 0.54;
            const ep = p < 0.5 ? (2 * p * p) : (1 - Math.pow(-2 * p + 2, 2) / 2);
            const iv = 1 - ep;
            const ox = iv * iv * startP.x + 2 * iv * ep * ctrlP.x + ep * ep * endP.x;
            const oy = iv * iv * startP.y + 2 * iv * ep * ctrlP.y + ep * ep * endP.y;
            const oz = iv * iv * startP.z + 2 * iv * ep * ctrlP.z + ep * ep * endP.z;
            orb.position.set(ox, oy, oz);
            halo.position.set(ox, oy, oz);
            const sc = 0.78 + Math.sin(p * Math.PI) * 0.34;
            orb.scale.setScalar(sc);
            halo.scale.setScalar(sc * 1.6);
            // Luminous arc ribbon motes
            const step = Math.floor(p * 7);
            if (step > lastTrail && p > 0.06 && p < 0.94) {
              lastTrail = step;
              this._spawnParticles(ox, oy, oz, col, 2, 0.55, null, {
                altCol: '#ffffff', gravity: 0, upBias: 0.1, size: 0.22, life: 0.24, spreadR: 0.08
              });
            }
            // Subtle magnetic preview rim as orb approaches
            if (p > 0.65) rimMat.opacity = ((p - 0.65) / 0.35) * 0.42;
          } else {
            const p = (u - 0.54) / 0.46;
            if (!struck) {
              struck = true;
              this._spawnRing(sx, MAT_Y + 0.13, sz, col, 2.35, 0.38);
              this._spawnParticles(sx, MAT_Y + 0.32, sz, col, 22, 4.2, null, {
                altCol: '#ffffff', gravity: 3.4, upBias: 1.45, size: 0.28, life: 0.42, spreadR: 0.24
              });
            }
            // Orb snaps cleanly into bottom-right energy badge corner
            const snap = Math.min(1, p * 2.2);
            orb.position.copy(endP);
            halo.position.copy(endP);
            orb.scale.setScalar(Math.max(0.05, 0.76 * (1 - snap * 0.65)));
            orbMat.opacity = Math.max(0, 1 - snap);
            halo.scale.setScalar(1.25 + snap * 1.1);
            haloMat.opacity = Math.max(0, (1 - snap) * 0.78);
            // Crisp elemental rim pulse + tiny tactile card bounce
            rimMat.opacity = Math.sin(Math.min(1, p) * Math.PI) * 0.76;
            rim.scale.setScalar(1.0 + p * 0.10);
            if (so.unitGrp) so.unitGrp.position.y = MAT_Y + 0.03 + Math.sin(Math.min(1, p * 1.4) * Math.PI) * 0.085;
          }
        },
        done: () => {
          if (so.unitGrp) so.unitGrp.position.y = MAT_Y + 0.03;
          this.scene.remove(orb); orbMat.dispose();
          this.scene.remove(halo); haloMat.dispose();
          this.scene.remove(rim); rimGeo.dispose(); rimMat.dispose();
          res();
        }
      });
    });
  },

  /* PTCG Pocket-Style Trainer / Item / Supporter / Tool Flash & Vanish */
  fxCast(c, side = 'p', opts = {}) {
    return this.fxTrainerFlash(c, { ...(opts || {}), side: opts?.side || side });
  },
  fxTrainerFlash(c, opts = {}) {
    const _sfxKey = (opts?.side === 'a') ? 'castOpp' : ((opts?.kind === 'item' || opts?.kind === 'tool' || c?.sub === 'item' || c?.sub === 'tool' || c?.sub === '物品' || c?.sub === '寶可夢道具') ? 'itemMe' : 'trainerMe');
    if (opts?.side === 'a') SFX.play('dragOpp', { gain: 0.72 });
    SFX.arm('cast', _sfxKey, 900);
    if (!this.ready || !this.active || !c || !this.camera || !this.overlayScene) return Promise.resolve();
    const side = opts.side === 'a' ? 'a' : 'p';
    const isOpp = side === 'a';
    const now = performance.now();
    const dedupeKey = `${c.id}_${side}_${opts.targetKey || ''}`;
    if (this._lastFlashKey === dedupeKey && now - (this._lastFlashAt || 0) < 95) return Promise.resolve();
    this._lastFlashKey = dedupeKey;
    this._lastFlashAt = now;

    const THREE = this.THREE;
    const isCandy = c.id === 'rare_candy' || /神奇糖果|rare.?candy/i.test(String(c.n || '')) || opts.kind === 'candy';
    const sub = opts.kind || c.sub || 'item';
    const isSup = sub === 'supporter' || sub === '支援者';
    const isTool = sub === 'tool' || sub === '寶可夢道具';
    const isSta = sub === 'stadium' || sub === '競技場';
    const accent = isCandy ? '#c084fc' : isSup ? '#fde047' : isTool ? '#e879f9' : isSta ? '#34d399' : '#38bdf8';
    const altCol = isCandy ? '#7dd3fc' : isSup ? '#fef08a' : isTool ? '#f5d0fe' : isSta ? '#a7f3d0' : '#bae6fd';

    this.wake(1350);
    SFX.play('cast');

    const cam = this.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);

    // Opponent cards sit further back above the tabletop (never shoved into player's face); player cards stay centered & crisp
    const dist = isOpp ? 8.35 : 5.75;
    let offX = 0, offY = isOpp ? 0.68 : 0.04;
    const so = opts.targetKey ? this._slotObjs[opts.targetKey] : null;
    if (so) {
      const p = new THREE.Vector3(so.pos.x, MAT_Y + 0.25, so.pos.z).project(cam);
      const multX = isOpp ? 1.85 : 1.35;
      offX = Math.max(-1.6, Math.min(1.6, p.x * multX));
      if (!isOpp) offY = Math.max(-0.42, Math.min(0.56, p.y * 0.85 + 0.12));
    }

    const center = cam.position.clone().addScaledVector(fwd, dist).addScaledVector(right, offX).addScaledVector(up, offY);
    const startP = isOpp
      ? center.clone().addScaledVector(up, 1.05).addScaledVector(fwd, 0.75)
      : center.clone().addScaledVector(up, -1.10);
    const endP = so && isTool
      ? center.clone().addScaledVector(up, -0.24)
      : center.clone().addScaledVector(up, 0.10);

    const holder = new THREE.Group();
    holder.position.copy(startP);
    holder.quaternion.copy(cam.quaternion);

    const cw = 1.18, ch = 1.65;

    // 1. Subtle dark grounding shadow (NormalBlending -> makes card crisp on bright pink/blue mats without whiteout)
    const shGeo = new THREE.PlaneGeometry(cw * 1.34, ch * 1.28);
    const shMat = new THREE.MeshBasicMaterial({
      map: this._getCardShadowTex(), transparent: true, opacity: 0,
      depthWrite: false, depthTest: false
    });
    const cardGrp = new THREE.Group();
    if (isOpp) cardGrp.rotation.x = -0.14;
    holder.add(cardGrp);

    const sh = new THREE.Mesh(shGeo, shMat);
    sh.position.set(0.03, -0.05, -0.04);
    cardGrp.add(sh);

    // 2. Crisp 3D rounded card slab (100% readable artwork & text)
    const slab = this._makeCardSlab(c, cw, ch);
    slab.rotation.x = Math.PI / 2;
    const slabMats = [];
    slab.traverse(o => {
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(m => { m.transparent = true; m.depthTest = false; slabMats.push(m); });
      }
    });
    cardGrp.add(slab);

    // 3. Sleek hollow glowing rounded-rect frame sharing exact pivot with card
    const frameTex = this._getHollowFrameTex(accent);
    const frameGeo = new THREE.PlaneGeometry(cw * 1.44, ch * 1.38);
    const frameMat = new THREE.MeshBasicMaterial({
      map: frameTex, color: '#ffffff', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.z = 0.026;
    cardGrp.add(frame);

    // 4. Delicate outer echo frame on dissolve only
    const frame2Geo = new THREE.PlaneGeometry(cw * 1.44, ch * 1.38);
    const frame2Mat = new THREE.MeshBasicMaterial({
      map: frameTex, color: altCol, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
    });
    const frame2 = new THREE.Mesh(frame2Geo, frame2Mat);
    frame2.position.z = 0.030;
    cardGrp.add(frame2);

    this.overlayScene.add(holder);
    let pulsedTarget = false, burstDone = false;
    const dur = isOpp ? 0.80 : 0.68;
    const maxFrameOp = isOpp ? 0.64 : 0.78;

    return new Promise(res => {
      this._anims.push({
        t: 0, dur,
        update: u => {
          if (u < 0.20) {
            const p = u / 0.20, ep = 1 - Math.pow(1 - p, 3);
            holder.position.lerpVectors(startP, center, ep);
            holder.scale.setScalar(0.80 + 0.22 * ep);
            slab.rotation.y = (1 - ep) * (isOpp ? -0.14 : 0.14);
            shMat.opacity = ep * 0.42;
            frameMat.opacity = ep * 0.28;
            frame.scale.setScalar(0.98 + 0.02 * ep);
          } else if (u < 0.62) {
            const p = (u - 0.20) / 0.42;
            holder.position.copy(center);
            holder.scale.setScalar(1.02 - p * 0.02);
            slab.rotation.y = 0;
            shMat.opacity = 0.42;
            // Gentle luminous rim while card stays 100% sharp & readable
            frameMat.opacity = 0.28 + p * 0.30;
            frame.scale.setScalar(1.0 + p * 0.02);
            if (!pulsedTarget && p >= 0.45 && so) {
              pulsedTarget = true;
              this._spawnRing(so.pos.x, MAT_Y + 0.09, so.pos.z, accent, 2.3, 0.46);
              this._spawnParticles(so.pos.x, MAT_Y + 0.24, so.pos.z, accent, 12, 2.2, null, { altCol, gravity: -1.2, size: 0.24, life: 0.48, spreadR: 0.42 });
            }
          } else {
            const p = (u - 0.62) / 0.38, ep = 1 - Math.pow(1 - p, 2.2);
            if (!burstDone) {
              burstDone = true;
              this._spawnParticles(center.x, center.y, center.z, accent, isOpp ? 10 : 14, isOpp ? 1.5 : 1.9, null, {
                overlay: true, altCol, gravity: -0.5, upBias: 0.3, size: isOpp ? 0.18 : 0.22, life: 0.40, spreadR: 0.48, spreadY: 0.62
              });
            }
            holder.position.lerpVectors(center, endP, ep);
            holder.scale.setScalar(isTool && so ? (1.0 - ep * 0.24) : (1.0 + ep * 0.04));
            const cardAlpha = Math.max(0, 1 - p * 2.2);
            slabMats.forEach(m => { m.opacity = cardAlpha; });
            shMat.opacity = cardAlpha * 0.42;
            frame.scale.setScalar(1.02 + ep * 0.18);
            frameMat.opacity = p < 0.20 ? maxFrameOp : Math.max(0, (1 - (p - 0.20) / 0.80) * maxFrameOp);
            frame2.scale.setScalar(1.02 + ep * 0.30);
            frame2Mat.opacity = Math.sin(Math.min(1, p * 1.15) * Math.PI) * (isOpp ? 0.32 : 0.42);
          }
        },
        done: () => {
          this.overlayScene.remove(holder);
          shGeo.dispose(); shMat.dispose();
          frameGeo.dispose(); frameMat.dispose();
          frame2Geo.dispose(); frame2Mat.dispose();
          if (typeof this._clearGrp === 'function') this._clearGrp(slab);
          res();
        }
      });
    });
  },

  /* Staggered 6-Card Prize Deal from Deck -> 2x3 Prize Tray */
  _prizeVisIdx(side, i, len, total = 6) {
    const n = Math.max(0, Math.min(total, len));
    return side === 'p' ? i >= (total - n) : i < n;
  },
  _prizeMeshFor(side, rawIdx) {
    const pms = this._prizeMeshes[side] || [];
    if (!pms.length) return null;
    return side === 'p' ? (pms[(pms.length - 1) - Number(rawIdx)] || pms[rawIdx] || null) : (pms[rawIdx] || null);
  },
  fxDealPrizes(side = 'p') {
    if (!this.ready) return;
    this._prizeDealLock[side] = true;
    const dp = DECK_POS[side], pms = this._prizeMeshes[side];
    pms.forEach(pm => { pm.visible = false; });
    pms.forEach((pm, i) => {
      this._sched(() => {
        SFX.play('dealCard');
        const m = this._makeRoundedBackCard(0.68, 0.94, 0.024, side === 'a');
        m.position.set(dp.x, MAT_Y + 0.35, dp.z); this.scene.add(m);
        const tx = pm.position.x, tz = pm.position.z;
        this._anims.push({
          t: 0, dur: 0.34,
          update: u => { const e = 1 - Math.pow(1 - u, 2.2); m.position.set(dp.x + (tx - dp.x) * e, MAT_Y + 0.35 * (1 - e) + Math.sin(u * Math.PI) * 1.45, dp.z + (tz - dp.z) * e); },
          done: () => { this.scene.remove(m); this._clearGrp(m); pm.visible = true; if (i === pms.length - 1) this._prizeDealLock[side] = false; }
        });
      }, i * 80);
    });
  },

  /* Unified Screen-to-3D Card Placement (Zero Ghosting, Banking Tilt, Contact Shadow, Touchdown Settle) */
  fxPileTransfer(opts = {}) {
    /* v120-fx-pile-transfer */
    const { from = 'deck', to = 'discard', side = 'p', card = null, isEnergy = false, delayMs = 0, dur = 440, faceDown = false } = opts;
    if (!this.ready || !this.active) return 0;
    const THREE = this.THREE;
    const sd = side === 'a' ? 'a' : 'p';
    const getZonePos = z => {
      if (z === 'deck') return { x: DECK_POS[sd].x, y: MAT_Y + 0.42, z: DECK_POS[sd].z, isSlot: false, so: null };
      if (z === 'discard') return { x: DIS_POS[sd].x, y: MAT_Y + 0.16, z: DIS_POS[sd].z, isSlot: false, so: null };
      if (z === 'hand') return { x: 0, y: MAT_Y + 0.78, z: sd === 'a' ? -5.35 : 4.95, isSlot: false, so: null };
      if (z === 'stadium') return { x: STA_POS.x, y: MAT_Y + 0.12, z: STA_POS.z, isSlot: false, so: null };
      const so = this._slotObjs?.[z];
      if (so) return { x: so.curX ?? so.tgtX ?? so.pos.x, y: MAT_Y + (isEnergy ? 0.18 : 0.03), z: so.curZ ?? so.tgtZ ?? so.pos.z, isSlot: true, so };
      return null;
    };
    const p0 = getZonePos(from), p1 = getZonePos(to);
    if (!p0 || !p1) return 0;
    const lockSlot = Boolean(p1.isSlot && !isEnergy);
    const lockDis = to === 'discard';
    if (lockSlot) {
      this._slotPlaceLock[to] = true;
      if (p1.so?.unitGrp) p1.so.unitGrp.visible = false;
    }
    if (lockDis) {
      if (!this._discardArrivalLock) this._discardArrivalLock = { a: 0, p: 0 };
      this._discardArrivalLock[sd] = (this._discardArrivalLock[sd] || 0) + 1;
    }
    const totalMs = Math.max(0, delayMs) + dur;
    let unlocked = false;
    const unlockSafety = (arrivedCard = null) => {
      if (unlocked) return;
      unlocked = true;
      if (lockSlot) {
        this._slotPlaceLock[to] = false;
        if (p1.so?.unitGrp && p1.so.basePad?.visible !== false && this.E?.byKey?.(to)) p1.so.unitGrp.visible = true;
      }
      if (lockDis && this._discardArrivalLock) {
        this._discardArrivalLock[sd] = Math.max(0, (this._discardArrivalLock[sd] || 0) - 1);
        const wO = this._discards?.[sd];
        if (wO) {
          const disArr = this.E?.G?.[sd]?.dis || [];
          const showCard = arrivedCard?.id ? arrivedCard : (disArr.length ? this.DB?.[disArr[disArr.length - 1].id] : null);
          if (showCard && disArr.length) {
            wO.topCard.visible = true;
            if (wO.topId !== showCard.id) {
              wO.topId = showCard.id;
              wO.topCard.material.map = this._getCardTex(showCard);
              wO.topCard.material.color.set('#fff');
              wO.topCard.material.needsUpdate = true;
            }
          } else if (!disArr.length) { wO.topCard.visible = false; wO.topId = ''; }
        }
      }
    };
    const safetyTimer = setTimeout(unlockSafety, totalMs + 900);
    this.wake?.(totalMs + 420);
    const launch = () => {
      if (!this.ready || !this.active) { clearTimeout(safetyTimer); unlockSafety(); return; }
      const destNow = p1.isSlot ? { x: p1.so.tgtX ?? p1.so.pos.x, y: p1.y, z: p1.so.tgtZ ?? p1.so.pos.z } : p1;
      const w = p1.isSlot ? p1.so.w * (p1.so.tgtScale ?? p1.so.curScale ?? 1) : 0.88;
      const h = p1.isSlot ? p1.so.h * (p1.so.tgtScale ?? p1.so.curScale ?? 1) : 1.24;
      const cardData = card || { id: isEnergy ? 'e_colorless' : 'back', cat: isEnergy ? 'energy' : 'pokemon', type: 'colorless', n: '' };
      const slab = faceDown
        ? this._makeRoundedBackCard(w * 0.92, h * 0.92, CT, sd === 'a')
        : this._makeCardSlab(cardData, w, h);
      slab.position.set(p0.x, p0.y, p0.z);
      const doFlip = !faceDown && from === 'deck' && !isEnergy;
      if (doFlip) slab.rotation.z = Math.PI;
      this.scene.add(slab);
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 1.12, h * 1.08),
        new THREE.MeshBasicMaterial({ map: this._getContactShadowTex(), transparent: true, opacity: 0.22, depthWrite: false })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(p0.x, MAT_Y + 0.014, p0.z);
      this.scene.add(shadow);
      SFX.play(isEnergy ? 'en' : (to === 'deck' ? 'draw' : (sd === 'a' ? 'placeOpp' : 'placeMe')));
      if (lockSlot && /(\bex\b|\bgx\b|\bv\b|\bvmax\b|\bvstar\b|ex$)/i.test(String(cardData?.n || ''))) SFX.play('exEnter', { delay: 0.16 });
      const cy = Math.max(p0.y, destNow.y) + (p1.isSlot ? 2.15 : 1.75);
      const dSec = Math.max(0.18, dur / 1000);
      this._anims.push({
        t: 0, dur: dSec,
        update: u => {
          const tx = p1.isSlot ? (p1.so.tgtX ?? p1.so.pos.x) : destNow.x;
          const tz = p1.isSlot ? (p1.so.tgtZ ?? p1.so.pos.z) : destNow.z;
          const cxl = (p0.x + tx) * 0.5, czl = (p0.z + tz) * 0.5;
          const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          const iv = 1 - e;
          const px = iv * iv * p0.x + 2 * iv * e * cxl + e * e * tx;
          const py = iv * iv * p0.y + 2 * iv * e * cy + e * e * destNow.y;
          const pz = iv * iv * p0.z + 2 * iv * e * czl + e * e * tz;
          slab.position.set(px, py, pz);
          if (doFlip) {
            const fp = Math.max(0, Math.min(1, (u - 0.12) / 0.48));
            slab.rotation.z = Math.PI * (1 - fp);
          }
          const bankDir = Math.sign(tx - p0.x || 1);
          const endRotY = (sd === 'a' && to === 'discard') ? Math.PI : 0;
          slab.rotation.y = endRotY * e + (isEnergy ? Math.sin(u * Math.PI) * 0.38 * bankDir : 0);
          slab.rotation.x = Math.sin(u * Math.PI) * -0.18;
          const startSc = p1.isSlot ? 0.80 : (p0.isSlot ? 1.08 : 0.90);
          const endSc = to === 'discard' ? 0.96 : 1.0;
          slab.scale.setScalar(startSc + (endSc - startSc) * e);
          shadow.position.set(px, MAT_Y + 0.014, pz);
          shadow.material.opacity = 0.28 * (1 - Math.min(1, (py - MAT_Y) / 3.2) * 0.6);
        },
        done: () => {
          clearTimeout(safetyTimer);
          this.scene.remove(slab); this._clearGrp(slab);
          this.scene.remove(shadow); shadow.geometry.dispose(); shadow.material.dispose();
          unlockSafety(card);
          const fx = p1.isSlot ? (p1.so.tgtX ?? p1.so.pos.x) : destNow.x;
          const fz = p1.isSlot ? (p1.so.tgtZ ?? p1.so.pos.z) : destNow.z;
          const ringCol = isEnergy ? (TYPE_HEX[String(cardData?.type || 'colorless').toLowerCase()] || '#38bdf8') : (to === 'deck' ? '#38bdf8' : to === 'discard' ? '#fb7185' : '#facc15');
          this._spawnRing?.(fx, MAT_Y + 0.14, fz, ringCol, p1.isSlot ? 1.6 : 1.25, 0.34);
          if (lockSlot) this._spawnParticles?.(fx, MAT_Y + 0.22, fz, ringCol, 10, 2.2);
        }
      });
      if (this.active && this.ready && !this._raf && !document.hidden) {
        this._lastFrame = 0;
        this._raf = requestAnimationFrame(() => this._loop());
      }
    };
    if (delayMs > 0) this._sched(launch, delayMs);
    else launch();
    return totalMs;
  },
  fxPlaceCard(slotKey, cardData, fromScreenPt = null, opts = {}) {
    const _isOppPl = opts?.side === 'a' || String(slotKey || '').startsWith('a-');
    if (_isOppPl) SFX.play('dragOpp', { gain: 0.65 });
    SFX.play(_isOppPl ? 'placeOpp' : 'placeMe');
    if (!opts?.faceDown && /(\bex\b|\bgx\b|\bv\b|\bvmax\b|\bvstar\b|ex$)/i.test(String(cardData?.n || ''))) SFX.play('exEnter', { delay: 0.14 });
    const so = this._slotObjs[slotKey];
    if (!this.ready || !this.active || !so || !cardData) return Promise.resolve();
    const THREE = this.THREE;
    this._slotPlaceLock[slotKey] = true;
    so.unitGrp.visible = false;

    const targetX = so.pos.x, targetY = MAT_Y + 0.03 + (opts.yOffset || 0), targetZ = so.pos.z;
    const startP = new THREE.Vector3();
    if (fromScreenPt && Number.isFinite(fromScreenPt.x) && Number.isFinite(fromScreenPt.y)) {
      this._setNdc(fromScreenPt.x, fromScreenPt.y);
      this._raycaster.setFromCamera(this._ndc, this.camera);
      const hitP = new THREE.Vector3();
      if (this._raycaster.ray.intersectPlane(this._dragPlane, hitP)) startP.copy(hitP);
      else startP.set(0, opts.side === 'a' ? 0.72 : (MAT_Y + 1.15), opts.side === 'a' ? -5.66 : 4.4);
    } else if (opts.side === 'a') {
      startP.set(0, 0.72, -5.66);
    } else {
      startP.set(0, MAT_Y + 1.15, 4.4);
    }

    const slab = this._makeCardSlab(cardData, so.w, so.h);
    slab.position.copy(startP);
    if (opts.faceDown) slab.rotation.z = Math.PI;
    this.scene.add(slab);

    const shGeo = new THREE.PlaneGeometry(so.w * 1.18, so.h * 1.12);
    const shMat = new THREE.MeshBasicMaterial({ map: this._getContactShadowTex(), transparent: true, opacity: 0.25, depthWrite: false });
    const shadow = new THREE.Mesh(shGeo, shMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(startP.x, MAT_Y + 0.014, startP.z);
    this.scene.add(shadow);

    const dur = Math.max(0.14, (opts.dur || 230) / 1000);
    const dx = targetX - startP.x, dz = targetZ - startP.z;
    const maxH = Math.max(0.2, startP.y - targetY);
    this.wake(Math.round(dur * 1000) + 260);

    return new Promise(res => {
      this._anims.push({
        t: 0, dur,
        update: u => {
          const e = 1 - Math.pow(1 - u, 3); // cubic-out
          const x = startP.x + dx * e;
          const z = startP.z + dz * e;
          const y = startP.y + (targetY - startP.y) * Math.pow(u, 1.55);
          slab.position.set(x, y, z);
          const bank = Math.sin(u * Math.PI);
          slab.rotation.z = (opts.faceDown ? Math.PI : 0) + Math.max(-0.22, Math.min(0.22, -dx * 0.045)) * bank;
          slab.rotation.x = Math.max(-0.2, Math.min(0.2, dz * 0.045)) * bank;

          const hNorm = Math.max(0, Math.min(1, (y - targetY) / maxH));
          shadow.position.set(x, MAT_Y + 0.014, z);
          shadow.scale.setScalar(1.22 - (1 - hNorm) * 0.26);
          shadow.material.opacity = 0.2 + (1 - hNorm) * 0.36;
        },
        done: () => {
          this.scene.remove(slab);
          this.scene.remove(shadow);
          shGeo.dispose(); shMat.dispose();
          delete this._slotPlaceLock[slotKey];
          so.unitGrp.visible = true;
          so.unitGrp.position.set(targetX, MAT_Y + 0.03, targetZ);
          so.unitGrp.rotation.set(0, this._unitYawForSlot(slotKey), 0);
          so.unitGrp.scale.setScalar(1.035);
          SFX.play('place');
          this._spawnRing(targetX, MAT_Y + 0.08, targetZ, opts.side === 'a' ? '#fb7185' : '#fde047', 1.9);
          this._anims.push({
            t: 0, dur: 0.07,
            update: u => { so.unitGrp.scale.setScalar(1.035 - 0.035 * u); },
            done: () => { so.unitGrp.scale.setScalar(1); }
          });
          res();
        }
      });
    });
  },

  /* Orthonormal Front-Center Reveal (Deck Draw / Prize Take -> Hold Side-by-Side -> Curved Swoop to Hand) */
  fxRevealToHand(cardObjs = [], fromType = 'deck', prizeIdxs = [], onCardLand = null) {
    /* v123-hand-bridge-reveal */
    if (fromType === 'prize' || fromType === 'search') SFX.play('revealToHand', { delay: 0.24 });
    if (!this.ready || !cardObjs.length) { cardObjs.forEach(o => onCardLand?.(o.u)); return; }
    this._shake = 0;
    const THREE = this.THREE, n = Math.min(cardObjs.length, 7);
    if (this.camKey === 'closeup') this.returnToBattleCam();
    const dist = 5.35, stagger = 60, dur = n > 3 ? 1.46 : 1.24;
    this.wake?.(n * stagger + Math.ceil(dur * 1000) + 420);
    const benchRef = new THREE.Vector3(0, MAT_Y + 0.03, 3.44);

    const getPose = () => {
      const f = projectCameraFrame(THREE, this.camera, this._camCur, dist);
      const dock = measureHandDock();
      const baseHFrac = n <= 4 ? 0.23 : 0.205;
      const maxWFrac = 0.82 / (n * 1.12);
      const cardHFrac = Math.min(baseHFrac, maxWFrac * (1.29 / 0.92) * f.aspect);
      const cardH = Math.max(0.45, cardHFrac * 2 * f.halfH);
      const cardW = cardH * (0.92 / 1.29);
      const stepNx = (cardW * 1.12) / f.halfW;
      const benchSy = (1 - f.worldToNdcY(benchRef)) * 0.5;
      const maxSafeSy = Math.max(0.54, dock.topSy - 0.015 - cardHFrac * 0.5);
      const revSy = Math.max(0.55, Math.min(0.65, Math.min(benchSy, maxSafeSy)));
      return { ...f, dock, cardH, cardW, cardHFrac, stepNx, revNy: 1 - revSy * 2 };
    };

    const initPose = getPose();
    const initCardW = initPose.cardW, initCardH = initPose.cardH;
    const deckSrc = new THREE.Vector3(DECK_POS.p.x, MAT_Y + 0.42, DECK_POS.p.z);
    const disSrc = new THREE.Vector3(DIS_POS.p.x, MAT_Y + 0.32, DIS_POS.p.z);

    cardObjs.slice(0, n).forEach((o, i) => {
      const pMeshPos = fromType === 'prize' ? this._prizeMeshFor('p', prizeIdxs[i])?.position : null;
      const srcP = fromType === 'prize'
        ? (pMeshPos ? pMeshPos.clone() : new THREE.Vector3(-5.65, 0.2, 2.48))
        : (fromType === 'discard' ? disSrc.clone() : deckSrc.clone());
      const idxOff = i - (n - 1) / 2;
      const zOff = i * 0.012;

      this._sched(() => {
        SFX.play(fromType === 'prize' ? 'en' : 'draw');
        if (fromType === 'prize') this._spawnParticles(srcP.x, 0.3, srcP.z, '#fde047', 12, 3.2);
        const slab = this._makeCardSlab(this.DB?.[o.id], initCardW, initCardH);
        slab.position.copy(srcP);
        const startQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0));
        const tiltQ = new THREE.Quaternion();
        this.overlayScene.add(slab);
        this._anims.push({
          t: 0, dur,
          update: u => {
            const pose = getPose();
            const revNx = idxOff * pose.stepNx;
            const revPos = pose.at(revNx, pose.revNy, zOff);
            const fovSc = pose.cardH / initCardH;
            if (u < 0.18) {
              const e = 1 - Math.pow(1 - u / 0.18, 2.5);
              slab.position.lerpVectors(srcP, revPos, e).addScaledVector(pose.up, Math.sin(e * Math.PI) * 0.24);
              slab.quaternion.slerpQuaternions(startQ, pose.faceQuat, e);
              slab.scale.setScalar((0.68 + (1.05 - 0.68) * e) * fovSc);
            } else if (u < 0.50) {
              const bu = Math.min(1, (u - 0.18) / 0.15);
              slab.position.copy(revPos);
              slab.quaternion.copy(pose.faceQuat);
              slab.scale.setScalar((1.05 - 0.05 * bu) * fovSc);
            } else {
              // Strictly monotonic pull straight into live [data-u] placeholder rect + exact fan angle
              const t = Math.min(1, (u - 0.50) / 0.50);
              const et = t * t * (3 - 2 * t);
              const slot = measureHandSlot(o.u, { idx: i, total: n, dock: pose.dock, fallbackHFrac: Math.min(0.18, pose.cardHFrac * 0.72) });
              const tgtNy = Math.min(pose.revNy - 0.12, slot.ny);
              const tgtSc = Math.max(0.32, Math.min(1.12, (slot.hFrac * 2 * pose.halfH) / initCardH));
              const ctrlNx = revNx + (slot.nx - revNx) * 0.42;
              const ctrlNy = pose.revNy + (tgtNy - pose.revNy) * 0.36;
              const inv = 1 - et;
              const curNx = inv * inv * revNx + 2 * inv * et * ctrlNx + et * et * slot.nx;
              const curNy = inv * inv * pose.revNy + 2 * inv * et * ctrlNy + et * et * tgtNy;
              slab.position.copy(pose.at(curNx, curNy, zOff));
              const bank = Math.sin(et * Math.PI);
              tiltQ.setFromEuler(new THREE.Euler(0.12 * bank, slot.faRad * et, 0));
              slab.quaternion.copy(pose.faceQuat).multiply(tiltQ);
              slab.scale.setScalar(fovSc + (tgtSc - fovSc) * et);
            }
          },
          done: () => { this.overlayScene.remove(slab); onCardLand?.(o.u); }
        });
      }, i * stagger);
    });
    if (cardObjs.length > n) cardObjs.slice(n).forEach(o => onCardLand?.(o.u));
  },

  fxHandToPile(side = 'a', count = 1, dest = 'discard') {
    const n = Math.min(Math.max(0, Math.floor(count || 0)), 8);
    if (!n || !this.ready || !this.active) return 0;
    const targetPos = dest === 'deck' ? DECK_POS[side] : DIS_POS[side];
    if (!targetPos) return 0;
    const stagger = 55, flyDur = 0.34;
    this.wake?.(n * stagger + 650);
    for (let i = 0; i < n; i++) {
      this._sched(() => {
        SFX.play(side === 'a' ? 'drawOpp' : 'cardPlace');
        const m = this._makeRoundedBackCard(0.56, 0.78, 0.018, side === 'a');
        const start = side === 'a'
          ? this._oppHandSlotPos(i, n)
          : { x: (i - (n - 1) / 2) * 0.56, y: MAT_Y + 0.62, z: 5.05 };
        m.position.set(start.x, start.y, start.z);
        const startRotX = side === 'a' ? (Math.PI / 2 - 0.32) : 0.25;
        const startRotY = side === 'a' ? Math.PI : 0;
        const endRotY = side === 'a' ? Math.PI : 0;
        m.rotation.set(startRotX, startRotY, 0);
        this.scene.add(m);
        const cx = (start.x + targetPos.x) * 0.5;
        const cy = Math.max(MAT_Y + 1.95, start.y + 1.1) + (i % 2) * 0.14;
        const cz = (start.z + targetPos.z) * 0.5;
        const endY = MAT_Y + 0.24 + i * 0.012;
        this._anims.push({
          t: 0, dur: flyDur,
          update: u => {
            const e = 1 - Math.pow(1 - u, 2.2), iv = 1 - e;
            m.position.set(
              iv * iv * start.x + 2 * iv * e * cx + e * e * targetPos.x,
              iv * iv * start.y + 2 * iv * e * cy + e * e * endY,
              iv * iv * start.z + 2 * iv * e * cz + e * e * targetPos.z
            );
            m.rotation.x = startRotX * (1 - e);
            m.rotation.y = startRotY + (endRotY - startRotY) * e;
          },
          done: () => {
            this.scene.remove(m); this._clearGrp(m);
            if (i === n - 1) this._spawnRing(targetPos.x, MAT_Y + 0.16, targetPos.z, dest === 'deck' ? '#38bdf8' : '#fb7185', 1.35, 0.30);
          }
        });
      }, i * stagger);
    }
    return n * stagger + Math.round(flyDur * 1000) + 60;
  },
  fxDraw(count = 1, side = 'p', cardObjs = null, onCardLand = null) {
    if (side === 'a') { SFX.arm('draw', 'drawOpp', 900); } else if (count >= 4) { SFX.arm('draw', 'dealCard', 1200); } else { SFX.arm('draw', 'drawMe', 900); }
    if (!this.ready) { (cardObjs || []).forEach(o => onCardLand?.(o.u)); return; }
    if (side === 'p' && Array.isArray(cardObjs) && cardObjs.length) {
      this.fxRevealToHand(cardObjs, 'deck', [], onCardLand);
      return;
    }
    const n = Math.min(Math.max(0, Math.floor(count || 0)), 10);
    if (!n) return;
    const dp = DECK_POS[side];
    let startSlot = 0, targetTotal = n;
    if (side === 'a') {
      const useRes = Math.min(this._oppReserved || 0, n);
      this._oppReserved = Math.max(0, (this._oppReserved || 0) - useRes);
      const extra = n - useRes;
      if (extra > 0) this._oppFlyingCount = Math.min(10, (this._oppFlyingCount || 0) + extra);
      this._oppHandCnt = Math.max(this._oppHandCnt || 0, this._oppFlyingCount);
      startSlot = Math.max(0, this._oppHandCnt - this._oppFlyingCount);
      targetTotal = Math.min(Math.max(this._oppHandCnt, startSlot + n), 10);
      this._refreshOppHand();
      this._sched(() => {
        if (this._oppFlyingCount > 0) { this._oppFlyingCount = 0; this._oppReserved = 0; this._refreshOppHand(); }
      }, n * 120 + 1800);
    }
    for (let i = 0; i < n; i++) {
      this._sched(() => {
        SFX.play(side === 'a' ? (n >= 4 ? 'dealCard' : 'drawOpp') : 'draw');
        const m = this._makeRoundedBackCard(0.56, 0.78, 0.018, side === 'a');
        m.position.set(dp.x, MAT_Y + 0.42, dp.z);
        this.scene.add(m);
        const tgt = side === 'a'
          ? this._oppHandSlotPos(startSlot + i, targetTotal)
          : { x: (i - (n - 1) / 2) * 0.42, y: MAT_Y + 0.55, z: 5.2 };
        const endRotX = side === 'a' ? (Math.PI / 2 - 0.32) : 0;
        const cx = (dp.x + tgt.x) * 0.5;
        const cy = Math.max(MAT_Y + 1.85, tgt.y + 1.35) + (i % 2) * 0.14;
        const cz = (dp.z + tgt.z) * 0.5 - (side === 'a' ? 0.35 : -0.25);
        this._anims.push({
          t: 0, dur: 0.42,
          update: u => {
            const e = 1 - Math.pow(1 - u, 2.3), iv = 1 - e;
            m.position.set(
              iv * iv * dp.x + 2 * iv * e * cx + e * e * tgt.x,
              iv * iv * (MAT_Y + 0.42) + 2 * iv * e * cy + e * e * tgt.y,
              iv * iv * dp.z + 2 * iv * e * cz + e * e * tgt.z
            );
            m.rotation.x = endRotX * e;
            if (side === 'a') m.rotation.y = Math.PI * e;
          },
          done: () => {
            this.scene.remove(m); this._clearGrp(m);
            if (side === 'a') {
              this._oppFlyingCount = Math.max(0, (this._oppFlyingCount || 0) - 1);
              this._refreshOppHand();
            }
          }
        });
      }, i * 110);
    }
  },
  fxPrize(idxs = [], side = 'p', cardObjs = null, onCardLand = null) {
    if (!this.ready) { (cardObjs || []).forEach(o => onCardLand?.(o.u)); return; }
    if (side === 'p' && Array.isArray(cardObjs) && cardObjs.length) {
      this.fxRevealToHand(cardObjs, 'prize', idxs, onCardLand);
      return;
    }
    const list = (idxs || []).slice(0, 6);
    if (!list.length) return;
    let startSlot = 0, targetTotal = list.length;
    if (side === 'a') {
      this._oppFlyingCount = Math.min(10, (this._oppFlyingCount || 0) + list.length);
      this._oppHandCnt = Math.max(this._oppHandCnt || 0, this._oppFlyingCount);
      startSlot = Math.max(0, this._oppHandCnt - this._oppFlyingCount);
      targetTotal = Math.min(Math.max(this._oppHandCnt, startSlot + list.length), 10);
      this._refreshOppHand();
    }
    list.forEach((idx, i) => this._sched(() => {
      SFX.play('dealCard');
      const pm = this._prizeMeshFor(side, idx), sx = pm ? pm.position.x : 5.65, sz = pm ? pm.position.z : -2.48;
      const m = this._makeRoundedBackCard(0.56, 0.78, 0.018, side === 'a');
      m.position.set(sx, MAT_Y + 0.30, sz); this.scene.add(m);
      const tgt = side === 'a' ? this._oppHandSlotPos(startSlot + i, targetTotal) : { x: 0, y: MAT_Y + 0.55, z: 5.2 };
      const endRotX = side === 'a' ? (Math.PI / 2 - 0.32) : 0;
      const cx = (sx + tgt.x) * 0.5, cy = Math.max(MAT_Y + 2.0, tgt.y + 1.45), cz = (sz + tgt.z) * 0.5;
      this._anims.push({
        t: 0, dur: 0.48,
        update: u => {
          const e = 1 - Math.pow(1 - u, 2.2), iv = 1 - e;
          m.position.set(
            iv * iv * sx + 2 * iv * e * cx + e * e * tgt.x,
            iv * iv * (MAT_Y + 0.30) + 2 * iv * e * cy + e * e * tgt.y,
            iv * iv * sz + 2 * iv * e * cz + e * e * tgt.z
          );
          m.rotation.x = endRotX * e;
        },
        done: () => {
          this.scene.remove(m); this._clearGrp(m);
          if (side === 'a') {
            this._oppFlyingCount = Math.max(0, (this._oppFlyingCount || 0) - 1);
            this._refreshOppHand();
          }
        }
      });
    }, i * 110));
  },

  _elemTheme(type) {
    const t = String(type || '').trim().toLowerCase();
    const map = {
      fire: { col: '#f97316', alt: '#fde047', glow: 'rgba(249,115,22,.85)', grad: 'linear-gradient(90deg,#b91c1c 0%,#f97316 54%,#facc15 100%)', grav: -1.6 },
      r:    { col: '#f97316', alt: '#fde047', glow: 'rgba(249,115,22,.85)', grad: 'linear-gradient(90deg,#b91c1c 0%,#f97316 54%,#facc15 100%)', grav: -1.6 },
      water:{ col: '#38bdf8', alt: '#e0f2fe', glow: 'rgba(56,189,248,.85)', grad: 'linear-gradient(90deg,#0369a1 0%,#0284c7 52%,#38bdf8 100%)', grav: 5.5 },
      w:    { col: '#38bdf8', alt: '#e0f2fe', glow: 'rgba(56,189,248,.85)', grad: 'linear-gradient(90deg,#0369a1 0%,#0284c7 52%,#38bdf8 100%)', grav: 5.5 },
      grass:{ col: '#22c55e', alt: '#bbf7d0', glow: 'rgba(34,197,94,.82)', grad: 'linear-gradient(90deg,#15803d 0%,#22c55e 54%,#a3e635 100%)', grav: 2.5 },
      g:    { col: '#22c55e', alt: '#bbf7d0', glow: 'rgba(34,197,94,.82)', grad: 'linear-gradient(90deg,#15803d 0%,#22c55e 54%,#a3e635 100%)', grav: 2.5 },
      lightning:{ col: '#facc15', alt: '#fef9c3', glow: 'rgba(250,204,21,.9)', grad: 'linear-gradient(90deg,#a16207 0%,#eab308 50%,#fef08a 100%)', grav: 1.0 },
      l:    { col: '#facc15', alt: '#fef9c3', glow: 'rgba(250,204,21,.9)', grad: 'linear-gradient(90deg,#a16207 0%,#eab308 50%,#fef08a 100%)', grav: 1.0 },
      psychic:{ col: '#c084fc', alt: '#f5d0fe', glow: 'rgba(192,132,252,.85)', grad: 'linear-gradient(90deg,#6b21a8 0%,#a855f7 52%,#f472b6 100%)', grav: -0.9 },
      p:    { col: '#c084fc', alt: '#f5d0fe', glow: 'rgba(192,132,252,.85)', grad: 'linear-gradient(90deg,#6b21a8 0%,#a855f7 52%,#f472b6 100%)', grav: -0.9 },
      fighting:{ col: '#ea580c', alt: '#fed7aa', glow: 'rgba(234,88,12,.82)', grad: 'linear-gradient(90deg,#7c2d12 0%,#c2410c 52%,#fb923c 100%)', grav: 9.2 },
      f:    { col: '#ea580c', alt: '#fed7aa', glow: 'rgba(234,88,12,.82)', grad: 'linear-gradient(90deg,#7c2d12 0%,#c2410c 52%,#fb923c 100%)', grav: 9.2 },
      dark: { col: '#a855f7', alt: '#f43f5e', glow: 'rgba(168,85,247,.82)', grad: 'linear-gradient(90deg,#1e1b4b 0%,#581c87 50%,#be123c 100%)', grav: 2.2 },
      d:    { col: '#a855f7', alt: '#f43f5e', glow: 'rgba(168,85,247,.82)', grad: 'linear-gradient(90deg,#1e1b4b 0%,#581c87 50%,#be123c 100%)', grav: 2.2 },
      metal:{ col: '#94a3b8', alt: '#f8fafc', glow: 'rgba(148,163,184,.85)', grad: 'linear-gradient(90deg,#334155 0%,#64748b 52%,#e2e8f0 100%)', grav: 6.5 },
      m:    { col: '#94a3b8', alt: '#f8fafc', glow: 'rgba(148,163,184,.85)', grad: 'linear-gradient(90deg,#334155 0%,#64748b 52%,#e2e8f0 100%)', grav: 6.5 },
      dragon:{ col: '#f59e0b', alt: '#60a5fa', glow: 'rgba(245,158,11,.88)', grad: 'linear-gradient(90deg,#1e3a8a 0%,#d97706 54%,#fde047 100%)', grav: -0.6 }
    };
    return map[t] || { col: '#38bdf8', alt: '#f8fafc', glow: 'rgba(56,189,248,.82)', grad: 'linear-gradient(90deg,#1e3a8a 0%,#2563eb 52%,#38bdf8 100%)', grav: 5.0 };
  },
  fxMoveCutin(card, atkName, elemType, isOpp = false) {
    try {
      if (typeof document === 'undefined' || !card || !atkName) return;
      document.getElementById('a3d-cutin')?.remove();
      const th = this._elemTheme(elemType || card.type);
      const wrap = document.createElement('div');
      wrap.id = 'a3d-cutin';
      wrap.style.setProperty('--ci-grad', th.grad);
      wrap.style.setProperty('--ci-glow', th.glow);
      wrap.style.setProperty('--ci-rot', isOpp ? '8deg' : '-8deg');
      wrap.style.setProperty('--ci-dir', isOpp ? '20vw' : '-20vw');
      wrap.style.setProperty('--ci-out', isOpp ? '-14vw' : '14vw');
      wrap.innerHTML = '<div class="a3d-ci-bg"></div><div class="a3d-ci-rays"></div><div class="a3d-ci-card"><div class="a3d-ci-inner"><canvas class="a3d-ci-cv" width="384" height="536"></canvas><img class="a3d-ci-img" alt="" style="display:none"/><div class="a3d-ci-shine"></div></div></div><div class="a3d-ci-ribbon"><div class="a3d-ci-bar"><div class="a3d-ci-atk"></div></div><div class="a3d-ci-mon"></div></div>';
      wrap.querySelector('.a3d-ci-atk').textContent = String(atkName);
      wrap.querySelector('.a3d-ci-mon').textContent = String(card.n || '');
      const cv = wrap.querySelector('.a3d-ci-cv');
      const img = wrap.querySelector('.a3d-ci-img');
      const tex = this._texCache?.get?.(card.id) || this._getCardTex?.(card);
      if (cv && tex?.image) {
        const ctx = cv.getContext('2d');
        ctx.drawImage(tex.image, 0, 0, cv.width, cv.height);
      } else if (img && card.artUrl) {
        img.src = card.artUrl;
        img.style.display = 'block';
      }
      document.body.appendChild(wrap);
      setTimeout(() => { if (wrap.isConnected) wrap.remove(); }, 680);
    } catch {}
  },
  fxKO(k) {
    const so = this._slotObjs[k];
    if (!this.ready || !so) return;
    this._shake = Math.max(this._shake || 0, 0.22);
    this._spawnRing(so.pos.x, MAT_Y + 0.14, so.pos.z, '#f43f5e', 3.4, 0.54);
    this._spawnRing(so.pos.x, MAT_Y + 0.16, so.pos.z, '#ffffff', 2.1, 0.36);
    this._spawnParticles(so.pos.x, MAT_Y + 0.28, so.pos.z, '#f43f5e', 26, 3.6, null, { altCol: '#fda4af', gravity: -1.6, upBias: 1.5, size: 0.34, life: 0.62, spreadR: 0.52 });
    this.wake(950);
  },
  fxAttack(aK, dK, txt, wk = 0, meta = null) {
    const ao = this._slotObjs[aK], doO = this._slotObjs[dK]; if (!this.ready || !ao || !doO) return Promise.resolve();
    const mObj = this.E?.byKey?.(aK);
    const card = meta?.card || (mObj ? this.DB?.[mObj.id] : null);
    const elemType = meta?.type || card?.type || 'colorless';
    const th = this._elemTheme(elemType);
    const hasCutin = Boolean(card && meta?.atkName);
    if (hasCutin) this.fxMoveCutin(card, meta.atkName, elemType, aK.startsWith('a-'));

    const dz = doO.pos.z - ao.pos.z;
    const sgn = Math.sign(dz) || 1;
    const cutWait = hasCutin ? 0.34 : 0;
    const dur = cutWait + 0.58;
    const impactT = cutWait + 0.22;
    this.wake(Math.ceil(dur * 1000) + 450);

    return new Promise(res => {
      let struck = false;
      this._anims.push({
        t: 0, dur, hitStoppable: true,
        update: u => {
          const sec = u * dur;
          if (sec < cutWait) {
            const w = sec / cutWait;
            ao.unitGrp.position.set(ao.pos.x, MAT_Y + 0.03 + w * 0.14, ao.pos.z - sgn * w * 0.26);
            ao.unitGrp.rotation.x = sgn * w * 0.10;
            return;
          }
          if (sec < impactT) {
            const p = (sec - cutWait) / (impactT - cutWait);
            const ep = p * p;
            ao.unitGrp.position.set(
              ao.pos.x,
              MAT_Y + 0.03 + 0.14 * (1 - p) + Math.sin(p * Math.PI) * 0.88,
              ao.pos.z - sgn * 0.26 * (1 - p) + ep * dz * 0.62
            );
            ao.unitGrp.rotation.x = -sgn * ep * 0.28;
          } else {
            if (!struck) {
              struck = true;
              SFX.play(wk ? 'weak' : 'hit');
              this._hitStop = wk ? 0.075 : 0.055;
              this._shake = wk ? 0.38 : 0.24;
              const ix = doO.pos.x, iz = doO.pos.z;
              const flMat = new this.THREE.SpriteMaterial({
                map: this._getGlowSpriteTex(), color: wk ? '#fef08a' : '#ffffff',
                transparent: true, opacity: 1, blending: this.THREE.AdditiveBlending, depthWrite: false
              });
              const fl = new this.THREE.Sprite(flMat);
              fl.position.set(ix, MAT_Y + 0.58, iz);
              fl.scale.setScalar(wk ? 3.2 : 2.3);
              this.scene.add(fl);
              this._anims.push({
                t: 0, dur: 0.24,
                update: fu => { fl.scale.setScalar((wk ? 3.2 : 2.3) * (0.7 + fu * 0.7)); flMat.opacity = Math.pow(1 - fu, 1.8); },
                done: () => { this.scene.remove(fl); flMat.dispose(); }
              });
              this._spawnRing(ix, MAT_Y + 0.14, iz, wk ? '#fde047' : th.col, wk ? 4.0 : 3.2, 0.46);
              this._spawnRing(ix, MAT_Y + 0.16, iz, th.alt, wk ? 2.6 : 2.0, 0.30);
              this._spawnParticles(ix, 0.46, iz, th.col, wk ? 34 : 24, wk ? 5.6 : 4.6, null, {
                altCol: wk ? '#fef08a' : th.alt, gravity: th.grav, upBias: th.grav < 0 ? 1.8 : 1.2,
                size: wk ? 0.40 : 0.32, life: 0.54, spreadR: 0.28
              });
              this.fxPop(dK, txt, wk ? '#fde047' : '#fda4af');
            }
            const r = (sec - impactT) / Math.max(0.01, dur - impactT);
            const er = 1 - Math.pow(1 - r, 2.2);
            ao.unitGrp.position.set(ao.pos.x, MAT_Y + 0.03, ao.pos.z + (1 - er) * dz * 0.62);
            ao.unitGrp.rotation.x = -sgn * (1 - er) * 0.28;
            const kb = Math.sin(Math.min(1, r * 2.2) * Math.PI) * 0.34 * sgn;
            doO.unitGrp.position.x = doO.pos.x + Math.sin(r * 38) * (1 - r) * 0.26;
            doO.unitGrp.position.z = doO.pos.z + kb;
          }
        },
        done: () => {
          ao.unitGrp.position.set(ao.pos.x, MAT_Y + 0.03, ao.pos.z);
          ao.unitGrp.rotation.x = 0;
          doO.unitGrp.position.set(doO.pos.x, MAT_Y + 0.03, doO.pos.z);
          res();
        }
      });
    });
  },
  fxEvo(k, evoCard, candyCard = null) {
    const so = this._slotObjs[k]; if (!this.ready || !so) return Promise.resolve();
    const THREE = this.THREE;
    const isCandy = Boolean(candyCard);
    const col = isCandy ? '#c084fc' : '#fde047';
    const alt = isCandy ? '#7dd3fc' : '#38bdf8';
    const x = so.pos.x, z = so.pos.z;

    this.wake(1200);
    SFX.play('evo');
    this._spawnRing(x, MAT_Y + 0.12, z, col, 3.2, 0.56);
    setTimeout(() => this._spawnRing(x, MAT_Y + 0.14, z, alt, 2.4, 0.44), 140);
    this._spawnParticles(x, MAT_Y + 0.18, z, col, 28, 2.4, null, {
      altCol: alt, swirl: true, gravity: -1.8, upBias: 1.6, size: 0.32, life: 0.68, spreadR: 0.68
    });

    const pillar = new THREE.Group();
    pillar.position.set(x, MAT_Y + 1.55, z);
    const bGeo = new THREE.PlaneGeometry(so.w * 1.45, 3.2);
    const bMat = new THREE.MeshBasicMaterial({
      map: this._getBeamTex(), color: col, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    const b1 = new THREE.Mesh(bGeo, bMat);
    const b2 = new THREE.Mesh(bGeo, bMat); b2.rotation.y = Math.PI / 2;
    pillar.add(b1, b2);
    this.scene.add(pillar);

    const orbMat = new THREE.SpriteMaterial({
      map: this._getGlowSpriteTex(), color: '#ffffff', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const orb = new THREE.Sprite(orbMat);
    orb.position.set(x, MAT_Y + 0.55, z);
    this.scene.add(orb);

    const slab = this._makeCardSlab(evoCard, so.w, so.h);
    slab.position.set(x, MAT_Y + 0.95, z);
    slab.visible = false;
    this.overlayScene.add(slab);

    const dur = isCandy ? 0.68 : 0.56;
    let landed = false;
    return new Promise(res => {
      this._anims.push({
        t: 0, dur,
        update: u => {
          pillar.rotation.y = u * 2.8;
          if (u < 0.44) {
            const p = u / 0.44;
            bMat.opacity = Math.sin(p * Math.PI * 0.5) * 0.85;
            pillar.scale.set(0.7 + p * 0.55, 0.4 + p * 0.8, 0.7 + p * 0.55);
            orbMat.opacity = p * 0.95;
            orb.scale.setScalar(0.6 + p * 2.4);
          } else {
            const p = (u - 0.44) / 0.56, ep = 1 - Math.pow(1 - p, 2.6);
            slab.visible = true;
            slab.position.set(x, MAT_Y + 0.10 + (1 - ep) * 0.88, z);
            slab.scale.setScalar(1.16 - 0.16 * ep);
            slab.rotation.z = (1 - ep) * 0.08;
            bMat.opacity = Math.max(0, (1 - ep) * 0.85);
            orbMat.opacity = Math.max(0, (1 - p * 1.65) * 0.95);
            orb.scale.setScalar(3.0 + p * 1.4);
            if (!landed && p >= 0.72) {
              landed = true;
              this._shake = 0.09;
              this._spawnRing(x, MAT_Y + 0.12, z, '#ffffff', 2.2, 0.34);
            }
          }
        },
        done: () => {
          this.scene.remove(pillar); bGeo.dispose(); bMat.dispose();
          this.scene.remove(orb); orbMat.dispose();
          this.overlayScene.remove(slab);
          if (typeof this._clearGrp === 'function') this._clearGrp(slab);
          res();
        }
      });
    });
  },

  _loop() {
    if (!this.active || !this.ready || document.hidden) { this._raf = null; return; } /* ptcg-v68-sleep */
    const now = performance.now(), dt = Math.min(0.05, this._lastFrame ? (now - this._lastFrame) / 1000 : 0.016);
    let hitDt = dt;
    if (this._hitStop > 0) { this._hitStop = Math.max(0, this._hitStop - dt); hitDt = dt * 0.08; }
    this._lastFrame = now; this._clock += dt;
    this._holoMats.forEach(m => { m.uniforms.uTime.value = this._clock; });
    if (this._wipeProgress < 1) { this._wipeProgress = Math.min(1, this._wipeProgress + dt * 1.45); this._wipePlane.material.color.set(this._wipeColor); this._wipePlane.material.opacity = Math.sin(this._wipeProgress * Math.PI) * 0.45; this._wipePlane.position.z = MAT_D / 2 - this._wipeProgress * MAT_D; }
    else this._wipePlane.material.opacity = 0;

    // Flat tabletop stadium tilt smoothing (0 deg unused -> -32 deg flat on mat when used)
    let _needFast = now < (this._wakeUntil || 0) || (this._hitStop || 0) > 0 || this._wipeProgress < 1 || Boolean(this._coinState?.spinning) || Boolean(this._dragSlotObj && this._dragTarget) || this._anims.length > 0 || this._particles.length > 0 || this._shake > 0.005;
    let _needAmb = Boolean(this._matCastGlow?.visible) || this._dropTgs.size > 0 || Boolean(this._hoverKey);
    if (this._stadium?.holder) {
      const tgtS = this._stadium.used ? -0.56 : 0;
      const dS = tgtS - this._stadium.holder.rotation.y;
      if (Math.abs(dS) > 0.002) { this._stadium.holder.rotation.y += dS * Math.min(1, dt * 8); _needFast = true; }
      else this._stadium.holder.rotation.y = tgtS;
    }

    const pulse = 0.55 + Math.sin(this._clock * 5.2) * 0.35, bs = this.V?.boardSel;
    if (bs?.kind === 'pick' || bs?.kind === 'spread') _needAmb = true;
    if (this._matCastGlow?.visible) {
      const hv = this._hoverDropKey === 'CAST';
      this._matCastGlowMat.color.set(hv ? '#ffffff' : '#fde047');
      this._matCastGlowMat.opacity = hv ? 0.95 : pulse;
    }
    if (this._dragSlotObj && this._dragTarget) {
      const grp = this._dragSlotObj.unitGrp, lrD = Math.min(1, dt * 18);
      const dx = this._dragTarget.x - grp.position.x, dz = this._dragTarget.z - grp.position.z;
      grp.position.x += dx * lrD; grp.position.y += (this._dragTarget.y - grp.position.y) * lrD; grp.position.z += dz * lrD;
      grp.rotation.z += (Math.max(-0.26, Math.min(0.26, -dx * 0.22)) - grp.rotation.z) * lrD;
      grp.rotation.x += (Math.max(-0.22, Math.min(0.22, dz * 0.18)) - grp.rotation.x) * lrD;
      grp.scale.setScalar(grp.scale.x + (1.07 - grp.scale.x) * lrD);
    }
    const _gL = this.E?.G;
    const _isMyPromoL = Boolean(!this._specMode && _gL && ((_gL.mode === 'pvp' && _gL.pendingPromote === this.E?._pvpRole) || (_gL.mode !== 'pvp' && _gL.pendingPromote === 'p')));
    const _inSetupL = Boolean(!this._specMode && _gL && _gL.ph === 'setup' && !(_gL.mode === 'pvp' && _gL.p?.prz?.length > 0) && !(_gL.mode === 'pvp' && !_gL.firstChosen));
    const _hasBasicHandL = Boolean(_inSetupL && _gL.p?.hand?.some(h => this.DB?.[h.id]?.cat === 'pokemon' && this.DB?.[h.id]?.st === 0));
    if (_inSetupL || _isMyPromoL || this.V?.swapMode) _needAmb = true;
    if (this._hlSlotKey) _needAmb = true;
    const _lrSlot = Math.min(1, dt * 6.2);
    Object.values(this._slotObjs).forEach(so => {
      if (so.tgtX !== undefined) {
        const dxS = so.tgtX - so.curX, dzS = so.tgtZ - so.curZ, dsS = so.tgtScale - so.curScale;
        if (Math.abs(dxS) > 0.002 || Math.abs(dzS) > 0.002 || Math.abs(dsS) > 0.002) {
          so.curX += dxS * _lrSlot; so.curZ += dzS * _lrSlot; so.curScale += dsS * _lrSlot;
          _needFast = true;
        } else {
          so.curX = so.tgtX; so.curZ = so.tgtZ; so.curScale = so.tgtScale;
        }
        so.pos.x = so.curX; so.pos.z = so.curZ; so.pos.s = (so.baseS || 1) * so.curScale;
        if (so.basePad) { so.basePad.position.set(so.curX, MAT_Y + 0.009, so.curZ); so.basePad.scale.set(so.curScale, so.curScale, 1); }
        if (so.frameGrp) { so.frameGrp.position.set(so.curX, MAT_Y + 0.015, so.curZ); so.frameGrp.scale.set(so.curScale, 1, so.curScale); }
        if (so.hitPlane) { so.hitPlane.position.set(so.curX, MAT_Y + 0.04, so.curZ); so.hitPlane.scale.set(so.curScale, so.curScale, 1); }
        if (so.unitGrp && this._dragSlotObj !== so) { so.unitGrp.position.set(so.curX, MAT_Y + 0.03, so.curZ); so.unitGrp.scale.setScalar(so.curScale); }
        if (this._specMode && so.unitGrp && this._dragSlotObj !== so) {
          const _wY = this._unitYawForSlot(so.key);
          const _dY = Math.atan2(Math.sin(_wY - so.unitGrp.rotation.y), Math.cos(_wY - so.unitGrp.rotation.y));
          if (Math.abs(_dY) > 0.004) { so.unitGrp.rotation.y += _dY * Math.min(1, dt * 10); _needFast = true; } else so.unitGrp.rotation.y = _wY;
        }
      }
      const _setupActHint = _inSetupL && !this._dropTgs.size && so.key === 'p-act' && !so.uid;
      const _setupBenHint = _inSetupL && !this._dropTgs.size && _hasBasicHandL && Boolean(_gL?.p?.act) && so.key.startsWith('p-ben-') && !so.uid && so.basePad?.visible;
      const _promoSwapHint = !this._dropTgs.size && !bs && (_isMyPromoL || Boolean(this.V?.swapMode)) && so.key.startsWith('p-ben-') && Boolean(so.uid);
      if (this._hoverDropKey === so.key || this._hlSlotKey === so.key) { so.glowMat.color.set('#ffffff'); so.glowMat.opacity = 0.98; so.fillMat.opacity = 0.26; }
      else if (this._dropTgs.has(so.key)) { so.glowMat.color.set('#facc15'); so.glowMat.opacity = Math.max(0.55, pulse); so.fillMat.opacity = 0.14; }
      else if ((bs?.kind === 'pick' && bs.keys?.has?.(so.key)) || (bs?.kind === 'spread' && so.key.startsWith('a-ben-') && this.E?.byKey(so.key))) { so.glowMat.color.set('#38bdf8'); so.glowMat.opacity = Math.max(0.55, pulse); so.fillMat.opacity = 0.15; }
      else if (_setupActHint) { so.glowMat.color.set('#facc15'); so.glowMat.opacity = Math.max(0.5, pulse); so.fillMat.opacity = 0.14; }
      else if (_setupBenHint) { so.glowMat.color.set('#38bdf8'); so.glowMat.opacity = pulse * 0.68; so.fillMat.opacity = 0.08; }
      else if (_promoSwapHint) { so.glowMat.color.set('#38bdf8'); so.glowMat.opacity = Math.max(0.52, pulse); so.fillMat.opacity = 0.14; }
      else if (!this._dropTgs.size && !bs && this._hoverKey === so.key && so.uid) { so.glowMat.color.set('#fde047'); so.glowMat.opacity = 0.55; so.fillMat.opacity = 0; }
      else { so.glowMat.opacity = 0; so.fillMat.opacity = 0; }
      if (so.topGrp && !so.faceDown && !so.flipping) { const dA = (so.abUsed ? -0.45 : 0) - so.topGrp.rotation.y; if (Math.abs(dA) > 0.002) { so.topGrp.rotation.y += dA * Math.min(1, dt * 8); _needFast = true; } else so.topGrp.rotation.y = so.abUsed ? -0.45 : 0; }
      if (so.cond === 'poisoned' && so.condGrp) { _needAmb = true; so.condGrp.children.forEach(b => { const p = (this._clock * 0.9 + b.userData.phase) % 1; b.position.set(b.userData.rx, 0.14 + p * 0.92, b.userData.rz); b.scale.setScalar(0.5 + Math.sin(p * Math.PI) * 0.7); }); }
    });

    const doneQ = [];
    for (let i = this._anims.length - 1; i >= 0; i--) { const a = this._anims[i]; a.t += a.hitStoppable ? hitDt : dt; a.update(Math.min(1, a.t / a.dur)); if (a.t >= a.dur) { this._anims.splice(i, 1); if (a.done) doneQ.push(a.done); } }
    for (let i = 0; i < doneQ.length; i++) { try { doneQ[i](); } catch {} }
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i]; p.life += dt; const u = p.life / p.max;
      if (p.target) {
        const pull = Math.min(1, dt * (2.5 + u * 8));
        p.m.position.x += (p.target.x - p.m.position.x) * pull + p.vx * dt * (1 - u);
        p.m.position.y += (p.target.y - p.m.position.y) * pull + p.vy * dt * (1 - u);
        p.m.position.z += (p.target.z - p.m.position.z) * pull + p.vz * dt * (1 - u);
      } else if (p.swirl) {
        p.ang += dt * 7.2;
        const rad = p.rad * (1 - u * 0.35);
        p.m.position.set(p.cx + Math.cos(p.ang) * rad, p.m.position.y + (p.vy - p.grav * u * 0.5) * dt, p.cz + Math.sin(p.ang) * rad);
      } else {
        p.vy -= (p.grav ?? 7.2) * dt;
        p.m.position.set(p.m.position.x + p.vx * dt, p.m.position.y + p.vy * dt, p.m.position.z + p.vz * dt);
      }
      const env = u < 0.14 ? (u / 0.14) : Math.pow(Math.max(0, 1 - (u - 0.14) / 0.86), 1.35);
      p.m.material.opacity = env;
      p.m.scale.setScalar((p.baseSize || 0.3) * (0.45 + env * 0.75));
      if (u >= 1) { (p.parent || this.scene).remove(p.m); p.m.material.dispose(); this._particles.splice(i, 1); }
    }

    /* v119-smooth-cam-tween */
    const _baseTg = this._resolveCamTarget(this.camKey);
    if (this._specMode) {
      const _mobS = Math.min(window.innerWidth, window.innerHeight) <= 520;
      const _tgtS = this._specPov === 'host' ? [0, -0.04, _mobS ? 1.45 : 0.92] : (this._specPov === 'guest' ? [0, -0.04, _mobS ? -1.45 : -0.92] : [0, -0.02, 0.2]);
      const _radS = this._specPov === 'orbit' ? (_mobS ? 12.8 : 11.9) : (_mobS ? 12.45 : 11.85);
      const _hS = this._specPov === 'orbit' ? (_mobS ? 11.4 : 10.6) : (_mobS ? 11.65 : 11.15);
      const _passive = this._specPov === 'orbit' && !this._specPaused && !this._specOrbitDrag;
      if (_passive) {
        this._specTheta = ((this._specTheta || 0) + Math.min(dt, 0.05) * 0.22) % (Math.PI * 2);
        _needAmb = true;
      }
      const _wantTh = this._specPov === 'host' ? 0 : (this._specPov === 'guest' ? Math.PI : (this._specTheta || 0));
      if (!Number.isFinite(this._camTheta)) { this._camTheta = _wantTh; this._camRad = _radS; this._camH = _hS; }
      const _kCam = Math.min(1, dt * (this._specOrbitDrag ? 16 : 6.0));
      const _dTh = Math.atan2(Math.sin(_wantTh - this._camTheta), Math.cos(_wantTh - this._camTheta));
      if (_passive && Math.abs(_dTh) < 0.06) this._camTheta = _wantTh;
      else if (Math.abs(_dTh) > 0.002) { this._camTheta += _dTh * _kCam; _needFast = true; }
      else this._camTheta = _wantTh;
      if (Math.abs(_radS - this._camRad) > 0.01) { this._camRad += (_radS - this._camRad) * _kCam; _needFast = true; } else this._camRad = _radS;
      if (Math.abs(_hS - this._camH) > 0.01) { this._camH += (_hS - this._camH) * _kCam; _needFast = true; } else this._camH = _hS;
      this._camCur.pos[0] = Math.sin(this._camTheta) * this._camRad;
      this._camCur.pos[1] = this._camH;
      this._camCur.pos[2] = Math.cos(this._camTheta) * this._camRad;
      for (let i = 0; i < 3; i++) {
        const dtg = _tgtS[i] - this._camCur.tgt[i];
        if (Math.abs(dtg) > 0.004) { this._camCur.tgt[i] += dtg * _kCam; _needFast = true; } else this._camCur.tgt[i] = _tgtS[i];
      }
      const _wantFov = this._specPov === 'orbit' ? 44 : 43.5;
      if (Math.abs(_wantFov - this._camCur.fov) > 0.05) { this._camCur.fov += (_wantFov - this._camCur.fov) * _kCam; _needFast = true; } else this._camCur.fov = _wantFov;
      this._camTween = null;
    } else if (this._camTween) {
      const tw = this._camTween;
      tw.toPos = [..._baseTg.pos]; tw.toTgt = [..._baseTg.tgt]; tw.toFov = _baseTg.fov;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const u = tw.t;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const dist = Math.hypot(tw.toPos[0] - tw.fromPos[0], tw.toPos[1] - tw.fromPos[1], tw.toPos[2] - tw.fromPos[2]);
      const arcLift = Math.sin(e * Math.PI) * Math.min(1.5, dist * 0.14);
      for (let i = 0; i < 3; i++) {
        this._camCur.pos[i] = tw.fromPos[i] + (tw.toPos[i] - tw.fromPos[i]) * e;
        this._camCur.tgt[i] = tw.fromTgt[i] + (tw.toTgt[i] - tw.fromTgt[i]) * e;
      }
      this._camCur.pos[1] += arcLift;
      this._camCur.fov = tw.fromFov + (tw.toFov - tw.fromFov) * e;
      if (u >= 1) this._camTween = null;
      else _needFast = true;
    } else {
      const lr = Math.min(1, dt * 6.5);
      for (let i = 0; i < 3; i++) {
        const dp = _baseTg.pos[i] - this._camCur.pos[i], dtg = _baseTg.tgt[i] - this._camCur.tgt[i];
        if (Math.abs(dp) > 0.004) { this._camCur.pos[i] += dp * lr; _needFast = true; } else this._camCur.pos[i] = _baseTg.pos[i];
        if (Math.abs(dtg) > 0.004) { this._camCur.tgt[i] += dtg * lr; _needFast = true; } else this._camCur.tgt[i] = _baseTg.tgt[i];
      }
      const df = _baseTg.fov - this._camCur.fov;
      if (Math.abs(df) > 0.05) { this._camCur.fov += df * lr; _needFast = true; } else this._camCur.fov = _baseTg.fov;
    }
    const sx = this._shake > 0.005 ? (Math.random() - 0.5) * this._shake : 0, sy = this._shake > 0.005 ? (Math.random() - 0.5) * this._shake : 0; this._shake *= Math.pow(0.04, dt);
    this.camera.position.set(this._camCur.pos[0] + sx, this._camCur.pos[1] + sy, this._camCur.pos[2]);
    if (this._boardTheme?.update(dt)) _needFast = true;
    this.camera.lookAt(this._camCur.tgt[0], this._camCur.tgt[1], this._camCur.tgt[2]);
    if (Math.abs(this.camera.fov - this._camCur.fov) > 0.05) { this.camera.fov = this._camCur.fov; this.camera.updateProjectionMatrix(); }
    this.renderer.autoClear = false;
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.overlayScene) {
      this.renderer.clearDepth();
      this.renderer.render(this.overlayScene, this.camera);
    }
    this.renderer.autoClear = true;
    if (_needFast) {
      this._raf = requestAnimationFrame(() => this._loop());
    } else if (_needAmb) {
      if (window.matchMedia?.('(pointer: coarse)')?.matches) {
        this._raf = null;
        if (!this._idleTm) {
          this._idleTm = setTimeout(() => { this._idleTm = 0; if (this.active && this.ready && !document.hidden && !this._raf) this._raf = requestAnimationFrame(() => this._loop()); }, 33);
        }
      } else {
        this._raf = requestAnimationFrame(() => this._loop());
      }
    } else {
      this._raf = null;
    }
  }
};

Bus.on('fx:stadium', ev => {
  if (ev?.card && Arena3D.active && Arena3D.ready && typeof Arena3D.fxPlayStadium === 'function') {
    Arena3D.fxPlayStadium(ev.card, ev.side || 'p');
    ev.handled = true;
  }
});
Bus.on('fx:coin', ev => {
  if (Arena3D.active && Arena3D.ready && typeof Arena3D.fxCoin === 'function') {
    Arena3D.fxCoin(Boolean(ev?.heads));
    if (ev) ev.handled = true;
  }
});
