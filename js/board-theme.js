/* ================= BRIGHT POKEMON STADIUM THEME & CIRCULAR WAVE CONTROLLER (v77) ================= */

export const BOARD_THEMES = {
  blue: {
    bg: '#1c4ea6',
    fog: '#1e54b5',
    floorIn: '#38bdf8',
    floorMid: '#2563eb',
    floorOut: '#163c85',
    hemiSky: '#ffffff',
    hemiGnd: '#7dd3fc',
    led: '#38bdf8',
    ring: '#7dd3fc',
    core: '#ffffff',
    mat: {
      stops: ['#38bdf8', '#2563eb', '#1d4ed8', '#1e40af'],
      grid: 'rgba(255,255,255,0.11)',
      border: 'rgba(254,240,138,0.88)'
    }
  },
  red: {
    bg: '#9e1c37',
    fog: '#ad213e',
    floorIn: '#fb7185',
    floorMid: '#e11d48',
    floorOut: '#881337',
    hemiSky: '#fff7f8',
    hemiGnd: '#fda4af',
    led: '#fb7185',
    ring: '#fda4af',
    core: '#fffbeb',
    mat: {
      stops: ['#fb7185', '#ef4444', '#dc2626', '#b91c1c'],
      grid: 'rgba(255,241,242,0.11)',
      border: 'rgba(254,240,138,0.88)'
    }
  },
  setup: {
    bg: '#1954a6',
    fog: '#1d5db5',
    floorIn: '#38bdf8',
    floorMid: '#2563eb',
    floorOut: '#154082',
    hemiSky: '#ffffff',
    hemiGnd: '#6ee7b7',
    led: '#34d399',
    ring: '#6ee7b7',
    core: '#ffffff',
    mat: {
      stops: ['#38bdf8', '#2563eb', '#1d4ed8', '#1e40af'],
      grid: 'rgba(255,255,255,0.11)',
      border: 'rgba(110,231,183,0.85)'
    }
  }
};

const VERT_WAVE = `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG_MAT = `
uniform sampler2D uTexFrom;
uniform sampler2D uTexTo;
uniform vec2 uOrigin;
uniform float uRadius;
uniform float uRingW;
uniform float uWaveAlpha;
uniform vec3 uRingColor;
uniform vec3 uCoreColor;
uniform float uDim;
uniform float uFocusSide;
varying vec2 vUv;
varying vec3 vWorldPos;

vec3 toSrgb(vec3 c) {
  vec3 mapped = c / (c + vec3(0.45)) * 1.45;
  return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec3 cFrom = texture2D(uTexFrom, vUv).rgb;
  vec3 cTo   = texture2D(uTexTo, vUv).rgb;
  float dist = length(vWorldPos.xz - uOrigin);
  float edge = max(0.22, uRingW * 0.42);
  float inside = 1.0 - smoothstep(uRadius - edge, uRadius + edge * 0.65, dist);
  vec3 col = mix(cFrom, cTo, inside);

  if (uWaveAlpha > 0.001) {
    float band = abs(dist - uRadius);
    float outerGlow = exp(-pow(band / max(0.35, uRingW), 2.0));
    float crispCore = exp(-pow(band / max(0.10, uRingW * 0.24), 2.0));
    float wake = smoothstep(uRadius - uRingW * 2.2, uRadius, dist) * (1.0 - step(uRadius, dist)) * 0.26;
    /* v86: keep clean stadium gradient transition without outer white ring */
  }

  // Soft daylight overhead sheen for bright Pokemon stadium feel
  float sheen = 1.04 - 0.10 * length(vUv - vec2(0.5, 0.46));
  float sideMask = uFocusSide > 0.5 ? (smoothstep(0.15, -1.05, vWorldPos.z) * 0.62 + 0.14) : (uFocusSide < -0.5 ? (smoothstep(-0.15, 1.05, vWorldPos.z) * 0.62 + 0.14) : 0.48);
  float dimMul = 1.0 - clamp(uDim, 0.0, 1.0) * sideMask;
  gl_FragColor = vec4(toSrgb(col * sheen) * dimMul, 1.0);
}
`;

const FRAG_FLOOR = `
uniform vec3 uFromIn;
uniform vec3 uFromMid;
uniform vec3 uFromOut;
uniform vec3 uToIn;
uniform vec3 uToMid;
uniform vec3 uToOut;
uniform vec2 uOrigin;
uniform float uRadius;
uniform float uRingW;
uniform float uWaveAlpha;
uniform vec3 uRingColor;
uniform vec3 uCoreColor;
uniform float uDim;
uniform float uFocusSide;
varying vec2 vUv;
varying vec3 vWorldPos;

vec3 arenaGrad(vec3 cIn, vec3 cMid, vec3 cOut, vec2 xz) {
  float d = length(xz * vec2(0.058, 0.078));
  vec3 base = mix(cIn, cMid, smoothstep(0.0, 0.55, d));
  base = mix(base, cOut, smoothstep(0.45, 1.35, d));
  // Subtle cheerful stadium rings
  float ring1 = exp(-pow((length(xz) - 10.6) / 0.24, 2.0)) * 0.14;
  float ring2 = exp(-pow((length(xz) - 15.2) / 0.30, 2.0)) * 0.09;
  return base + vec3(ring1 + ring2);
}

vec3 toSrgb(vec3 c) {
  vec3 mapped = c / (c + vec3(0.55)) * 1.55;
  return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec3 cFrom = arenaGrad(uFromIn, uFromMid, uFromOut, vWorldPos.xz);
  vec3 cTo   = arenaGrad(uToIn, uToMid, uToOut, vWorldPos.xz);
  float dist = length(vWorldPos.xz - uOrigin);
  float edge = max(0.35, uRingW * 0.55);
  float inside = 1.0 - smoothstep(uRadius - edge, uRadius + edge * 0.65, dist);
  vec3 col = mix(cFrom, cTo, inside);

  if (uWaveAlpha > 0.001) {
    float band = abs(dist - uRadius);
    float outerGlow = exp(-pow(band / max(0.55, uRingW * 1.35), 2.0));
    float crispCore = exp(-pow(band / max(0.16, uRingW * 0.30), 2.0));
    /* v81-ring-clipped-to-table: keep floor color transition only, hide ring outside playmat */
  }
  float floorDim = 1.0 - clamp(uDim, 0.0, 1.0) * 0.66;
  gl_FragColor = vec4(toSrgb(col) * floorDim, 1.0);
}
`;

export function createBoardThemeController({
  THREE,
  scene,
  hemi,
  ledMat,
  turnLights,
  texBlue,
  texRed,
  matD = 9.6,
  matY = 0.06
}) {
  const col = hex => new THREE.Color(hex);
  const toKey = st => (st === 'opp' ? 'red' : st === 'setup' ? 'setup' : 'blue');
  const texFor = key => (key === 'red' ? texRed : texBlue);

  const shared = {
    uOrigin: { value: new THREE.Vector2(0, matD * 0.56) },
    uRadius: { value: 99.0 },
    uRingW: { value: 1.15 },
    uWaveAlpha: { value: 0.0 },
    uRingColor: { value: col(BOARD_THEMES.blue.ring) },
    uCoreColor: { value: col(BOARD_THEMES.blue.core) }
  };

  const matMaterial = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uTexFrom: { value: texBlue },
      uTexTo: { value: texBlue }
    },
    vertexShader: VERT_WAVE,
    fragmentShader: FRAG_MAT,
    toneMapped: false
  });

  const initT = BOARD_THEMES.blue;
  const floorMaterial = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uFromIn:  { value: col(initT.floorIn) },
      uFromMid: { value: col(initT.floorMid) },
      uFromOut: { value: col(initT.floorOut) },
      uToIn:    { value: col(initT.floorIn) },
      uToMid:   { value: col(initT.floorMid) },
      uToOut:   { value: col(initT.floorOut) }
    },
    vertexShader: VERT_WAVE,
    fragmentShader: FRAG_FLOOR,
    toneMapped: false
  });

  // Launch orb at the firing edge (opponent top edge for red wave / player bottom edge for blue wave)
  const orbMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const launchOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), orbMat);
  launchOrb.visible = false;
  if (scene?.add) scene.add(launchOrb);

  const state = {
    curKey: 'blue',
    fromKey: 'blue',
    toKey: 'blue',
    progress: 1,
    dur: 0.88,
    maxR: 26.0,
    animating: false,
    originZ: matD * 0.56
  };

  const cBgFrom = col(initT.bg), cBgTo = col(initT.bg);
  const cFogFrom = col(initT.fog), cFogTo = col(initT.fog);
  const cSkyFrom = col(initT.hemiSky), cSkyTo = col(initT.hemiSky);
  const cGndFrom = col(initT.hemiGnd), cGndTo = col(initT.hemiGnd);
  const cLedFrom = col(initT.led), cLedTo = col(initT.led);
  const tmpCol = new THREE.Color();

  const applyEnv = t => {
    const k = Math.max(0, Math.min(1, t));
    if (scene?.background?.copy) scene.background.copy(cBgFrom).lerp(cBgTo, k);
    if (scene?.fog?.color?.copy) scene.fog.color.copy(cFogFrom).lerp(cFogTo, k);
    if (hemi?.color?.copy) hemi.color.copy(cSkyFrom).lerp(cSkyTo, k);
    if (hemi?.groundColor?.copy) hemi.groundColor.copy(cGndFrom).lerp(cGndTo, k);
    tmpCol.copy(cLedFrom).lerp(cLedTo, k);
    if (ledMat?.color?.copy) ledMat.color.copy(tmpCol);
    if (ledMat?.emissive?.copy) ledMat.emissive.copy(tmpCol);
    if (Array.isArray(turnLights)) turnLights.forEach(l => l?.color?.copy?.(tmpCol));
  };

  const syncFromUniforms = key => {
    const th = BOARD_THEMES[key] || BOARD_THEMES.blue;
    matMaterial.uniforms.uTexFrom.value = texFor(key);
    floorMaterial.uniforms.uFromIn.value.set(th.floorIn);
    floorMaterial.uniforms.uFromMid.value.set(th.floorMid);
    floorMaterial.uniforms.uFromOut.value.set(th.floorOut);
    cBgFrom.set(th.bg);
    cFogFrom.set(th.fog);
    cSkyFrom.set(th.hemiSky);
    cGndFrom.set(th.hemiGnd);
    cLedFrom.set(th.led);
  };

  const syncToUniforms = key => {
    const th = BOARD_THEMES[key] || BOARD_THEMES.blue;
    matMaterial.uniforms.uTexTo.value = texFor(key);
    floorMaterial.uniforms.uToIn.value.set(th.floorIn);
    floorMaterial.uniforms.uToMid.value.set(th.floorMid);
    floorMaterial.uniforms.uToOut.value.set(th.floorOut);
    shared.uRingColor.value.set(th.ring);
    shared.uCoreColor.value.set(th.core);
    cBgTo.set(th.bg);
    cFogTo.set(th.fog);
    cSkyTo.set(th.hemiSky);
    cGndTo.set(th.hemiGnd);
    cLedTo.set(th.led);
  };

  const setTheme = (st, instant = false) => {
    const nextKey = toKey(st);
    const prevKey = state.toKey;
    const th = BOARD_THEMES[nextKey] || BOARD_THEMES.blue;
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--hud-bg', th.bg);
    }

    if (instant) {
      state.curKey = state.fromKey = state.toKey = nextKey;
      state.progress = 1;
      state.animating = false;
      syncFromUniforms(nextKey);
      syncToUniforms(nextKey);
      shared.uRadius.value = 99.0;
      shared.uWaveAlpha.value = 0.0;
      launchOrb.visible = false;
      applyEnv(1);
      return state;
    }

    // Launch circular wave from opponent edge (-Z) on red turn, or player edge (+Z) on blue/setup turn
    state.fromKey = prevKey;
    state.toKey = nextKey;
    state.curKey = nextKey;
    state.originZ = nextKey === 'red' ? -(matD * 0.56) : (matD * 0.56);
    shared.uOrigin.value.set(0, state.originZ);
    syncFromUniforms(prevKey);
    syncToUniforms(nextKey);

    state.progress = 0;
    state.animating = true;
    shared.uRadius.value = 0.01;
    shared.uRingW.value = 0.95;
    shared.uWaveAlpha.value = 1.0;

    launchOrb.position.set(0, matY + 0.34, state.originZ);
    launchOrb.scale.setScalar(0.25);
    orbMat.color.set(th.ring);
    orbMat.opacity = 0.95;
    launchOrb.visible = false;
    applyEnv(0);
    return state;
  };

  const uDim = { value: 0.0 };
  const uFocusSide = { value: 0.0 };
  state.targetDim = 0.0;
  state.targetSide = 0.0;
  matMaterial.uniforms.uDim = floorMaterial.uniforms.uDim = uDim;
  matMaterial.uniforms.uFocusSide = floorMaterial.uniforms.uFocusSide = uFocusSide;
  const setFocusDim = (dim = 0.0, focusSide = 0.0, instant = false) => {
    state.targetDim = Math.max(0, Math.min(1, Number(dim) || 0));
    state.targetSide = Math.max(-1, Math.min(1, Number(focusSide) || 0));
    if (instant) { uDim.value = state.targetDim; uFocusSide.value = state.targetSide; }
  };
  const _dimAnimating = () => Math.abs(uDim.value - state.targetDim) > 0.002 || Math.abs(uFocusSide.value - state.targetSide) > 0.002;
  const update = dt => {
    let moved = false;
    if (_dimAnimating()) {
      const lr = Math.min(1, Math.max(0.001, dt) * 7.5);
      uDim.value += (state.targetDim - uDim.value) * lr;
      uFocusSide.value += (state.targetSide - uFocusSide.value) * lr;
      if (Math.abs(uDim.value - state.targetDim) <= 0.002) uDim.value = state.targetDim;
      if (Math.abs(uFocusSide.value - state.targetSide) <= 0.002) uFocusSide.value = state.targetSide;
      moved = true;
    }
    if (!state.animating) return moved;
    state.progress = Math.min(1, state.progress + Math.max(0.001, dt) / state.dur);
    const t = state.progress;
    // Fast initial launch across the playmat, smooth glide out across surrounding arena floor
    const ease = 1 - Math.pow(1 - t, 1.85);
    shared.uRadius.value = ease * state.maxR;
    shared.uRingW.value = 0.95 + ease * 0.70;
    const fadeIn = Math.min(1, t / 0.08);
    const fadeOut = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
    shared.uWaveAlpha.value = fadeIn * fadeOut;

    if (t < 0.36) {
      const k = t / 0.36;
      launchOrb.visible = false;
      launchOrb.scale.setScalar(0.25 + k * 2.15);
      orbMat.opacity = (1 - k) * 0.92;
    } else {
      launchOrb.visible = false;
    }

    applyEnv(Math.min(1, t * 1.18));

    if (t >= 1) {
      state.animating = false;
      state.fromKey = state.toKey;
      syncFromUniforms(state.toKey);
      shared.uRadius.value = 99.0;
      shared.uWaveAlpha.value = 0.0;
      launchOrb.visible = false;
      applyEnv(1);
      return false;
    }
    return true;
  };

  setTheme('blue', true);
  return {
    matMaterial,
    floorMaterial,
    launchOrb,
    state,
    setTheme,
    setFocusDim,
    update,
    isAnimating: () => state.animating || _dimAnimating()
  };
}
