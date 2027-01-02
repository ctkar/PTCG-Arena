import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];

// 1. Validate shards.json & all card shards
const mfPath = path.join(repo, 'data/shards.json');
if (!fs.existsSync(mfPath)) errs.push('Missing data/shards.json');
const mf = fs.existsSync(mfPath) ? JSON.parse(fs.readFileSync(mfPath, 'utf8')) : { shards: [] };
if (!Array.isArray(mf.shards) || !mf.shards.length) errs.push('data/shards.json has empty shards array');

const seenIds = new Set();
let totalCards = 0;
for (const file of mf.shards || []) {
  const sp = path.join(repo, 'data', file);
  if (!fs.existsSync(sp)) { errs.push('Missing shard: data/' + file); continue; }
  const data = JSON.parse(fs.readFileSync(sp, 'utf8'));
  for (const [id, c] of Object.entries(data)) {
    totalCards++;
    if (seenIds.has(id)) errs.push('Duplicate card id across shards: ' + id);
    seenIds.add(id);
    if (c.cat === 'pokemon' && (c.hp !== undefined && (typeof c.hp !== 'number' || c.hp <= 0))) errs.push('Invalid hp on ' + id);
    if (c.artUrl && !/^https?:\/\//i.test(c.artUrl)) {
      const cleanRel = c.artUrl.replace(/^\.\//, '').split('?')[0];
      if (!fs.existsSync(path.join(repo, cleanRel))) errs.push('Missing local art for ' + id + ': ' + cleanRel);
    }
  }
}

// 2. Validate single APP_VER consistency across sw.js, index.html & js/*.js
const sw = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
const mVer = sw.match(/const APP_VER = '(\d+)';/);
if (!mVer) errs.push('Missing APP_VER in sw.js');
const ver = mVer ? mVer[1] : null;
if (ver) {
  for (const rel of ['index.html', 'js/tags.js', 'js/bus.js', 'js/fsm.js', 'js/effects.js', 'js/board-theme.js', 'js/mobile-shell.js', 'js/data.js', 'js/engine.js', 'js/fx.js', 'js/net.js', 'js/arena3d.js', 'js/view.js']) {
    const txt = fs.readFileSync(path.join(repo, rel), 'utf8');
    const bad = [...txt.matchAll(/\?v=(\d+)/g)].map(m => m[1]).filter(v => v !== ver);
    if (bad.length) errs.push(rel + ' has stale ?v= tags: ' + [...new Set(bad)].join(','));
  }
}


// 3. Static 3D Spatial, Ownership & Symmetry Invariants
{
  const a3d = fs.readFileSync(path.join(repo, 'js/arena3d.js'), 'utf8');
  const eng = fs.readFileSync(path.join(repo, 'js/engine.js'), 'utf8');
  const css3d = fs.readFileSync(path.join(repo, 'css/arena3d.css'), 'utf8');

  // 3a. Opponent hand clearance behind & above white bezel (MAT_D/2 + 0.44 = 5.14, bezel top = 0.23)
  const mMatD = a3d.match(/MAT_D\s*=\s*([\d.]+)/);
  const mOpp = a3d.match(/this\._oppHandGroup\.position\.set\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/);
  if (!mMatD || !mOpp) errs.push('Spatial gate: missing MAT_D or _oppHandGroup.position.set');
  else {
    const bezelBackZ = -(Number(mMatD[1]) / 2 + 0.44);
    const ohY = Number(mOpp[2]), ohZ = Number(mOpp[3]);
    if (!(ohZ <= bezelBackZ - 0.35)) errs.push(`Spatial gate: _oppHandGroup z=${ohZ} clips white bezel backZ=${bezelBackZ.toFixed(2)}`);
    if (!(ohY >= 0.65)) errs.push(`Spatial gate: _oppHandGroup y=${ohY} too low (clips bezel top 0.23)`);
  }

  // 3b. Single-ownership flight lock symmetry (player V._flying <-> opponent _oppFlyingCount)
  if (!a3d.includes('_oppFlyingCount') || !a3d.includes('reserveOppFlight(')) {
    errs.push('Ownership gate: missing _oppFlyingCount / reserveOppFlight in js/arena3d.js');
  }
  if (!eng.includes('reserveOppFlight?.(')) {
    errs.push('Ownership gate: engine.js does not reserve opponent hand before V.render()');
  }

  // 3c. Rounded 180deg-aligned card backs & no double-flip on opponent faceDown slot
  if (!a3d.includes('_makeRoundedBackCard(')) {
    errs.push('Geometry gate: missing _makeRoundedBackCard in js/arena3d.js');
  }
  if (a3d.includes("so.topGrp.rotation.y = so.key.startsWith('a-') ? Math.PI : 0")) {
    errs.push('Symmetry gate: opponent faceDown slot double-flips Pokeball orientation');
  }

  // 3d. Bench attachment protrusion clamp (prevents clipping bezel or active slot)
  const mMaxOff = a3d.match(/const maxOff = isBench \? ([\d.]+)/);
  if (!mMaxOff || Number(mMaxOff[1]) > 0.36) {
    errs.push('Spatial gate: _attachPose bench maxOff exceeds safe bezel/active clearance (0.36)');
  }

  // 3e. Hand dock must never clip hovered cards
  if (!css3d.includes('overflow:visible!important')) {
    errs.push('Layout gate: css/arena3d.css missing overflow:visible guard on hand dock');
  }
}


// v121-regression-gate: v120 invariants + uniform dark solid bench pads + universal fxPileTransfer
{
  const _a3d = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  if (!_a3d.includes('v117-dynamic-slot-pads') || !_a3d.includes('SLOT_POS_8')) errs.push('v120: missing dynamic 4/5/8 bench layout');
  if (!_a3d.includes("'p-ben-0':{x:-2.88,z:3.44,s:1.04}")) errs.push('v120: normal 5-bench must match active 1:1 size (s=1.04)');
  if (!_a3d.includes('v121-uniform-bench-pads') || !_a3d.includes('v120-fx-pile-transfer')) errs.push('v121: missing uniform bench pads or fxPileTransfer in arena3d.js');
  if (/rgba\(71,85,105,0\.46\)|_wantPad|kind === 'extra'|_getSlotPadTex\(['"]extra['"]\)/.test(_a3d)) errs.push('v121: residual grey/dashed extra bench pad style in arena3d.js');
  const _md = Number(_a3d.match(/MAT_D\s*=\s*([\d.]+)/)?.[1] || 9.4);
  const _ch = Number(_a3d.match(/CH\s*=\s*([\d.]+)/)?.[1] || 1.6);
  for (const m of _a3d.matchAll(/'([pa]-(?:act|ben-\d+))':\{x:[-\d.]+,z:([-\d.]+),s:([\d.]+)\}/g)) {
    const outerZ = Math.abs(Number(m[2])) + (_ch * Number(m[3])) / 2;
    if (outerZ > _md / 2 - 0.20) errs.push(`v120: slot ${m[1]} clips mat border (outerZ=${outerZ.toFixed(3)} > ${(_md/2-0.20).toFixed(3)})`);
  }
  if (!_a3d.includes('highlightSlot(') || !_a3d.includes('v119-smooth-cam-tween') || !_a3d.includes('_camTween')) {
    errs.push('v120: missing highlightSlot or smooth _camTween in arena3d.js');
  }
  for (const ck of ['pFocus', 'aFocus']) {
    const cm = _a3d.match(new RegExp(`${ck}:\\s*\\{\\s*pos:\\[[^,]+,\\s*([-\\d.]+),\\s*([-\\d.]+)\\],\\s*tgt:\\[[^,]+,\\s*([-\\d.]+),\\s*([-\\d.]+)\\]`));
    if (!cm) errs.push(`v120: missing ${ck} camera preset`);
    else {
      const pitch = Math.atan2(Number(cm[1]) - Number(cm[3]), Math.abs(Number(cm[2]) - Number(cm[4]))) * 180 / Math.PI;
      if (pitch < 72) errs.push(`v120: ${ck} pitch too low/side-on (${pitch.toFixed(1)}deg < 72deg)`);
    }
  }
  const _bt = fs.readFileSync(new URL('../js/board-theme.js', import.meta.url), 'utf8');
  if (!_bt.includes('toSrgb(col * sheen) * dimMul')) errs.push('v120: board-theme.js must apply dimMul post-sRGB');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_vw.includes('v118-grouped-pickMulti') || !_vw.includes('openZoom(') || !_vw.includes('row m-foot')) errs.push('v120: missing grouped pickMulti / zoom / m-foot in view.js');
  if (_vw.includes('max-height:54vh;overflow-y:auto')) errs.push('v120: pickMulti still hardcodes max-height:54vh');
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  if (!_css.includes('v119-sheet-pin-footer')) errs.push('v120: missing pinned modal footer guard in css/app.css');
  const _ef = fs.readFileSync(new URL('../js/effects.js', import.meta.url), 'utf8');
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  if (!_ef.includes('v116-bench-pokemon-guard') || !_eg.includes('v116-setup-pokemon-guard')) errs.push('v120: missing pokemon-only board guard');
  if (!/fxPileTransfer(?:\?\.)?\(/.test(_ef)) errs.push('v120: missing fxPileTransfer call in effects.js');
  if (!/fxPileTransfer(?:\?\.)?\(/.test(_eg)) errs.push('v120: missing fxPileTransfer call in engine.js');
  if (!_eg.includes('v118-field-energy-source-tags') || !_eg.includes('v117-live-modal-timer')) errs.push('v120: missing field energy source tags or live modal timer');
}

// v123-regression-gate: modular hand-bridge 2D<->3D alignment + placeholder visibility lock (never display:none)
{
  const _hbPath = new URL('../js/hand-bridge.js', import.meta.url);
  if (!fs.existsSync(_hbPath)) errs.push('v123: missing js/hand-bridge.js module');
  else {
    const _hb = fs.readFileSync(_hbPath, 'utf8');
    if (!_hb.includes('v123-hand-bridge') || !_hb.includes('measureHandSlot(') || !_hb.includes('layoutHandStrip(') || !_hb.includes('#p-hand [data-u=')) errs.push('v123: incomplete js/hand-bridge.js exports');
  }
  const _swTxt = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  if (!_swTxt.includes('./js/hand-bridge.js')) errs.push('v123: sw.js CORE missing ./js/hand-bridge.js');
  const _css3 = fs.readFileSync(new URL('../css/arena3d.css', import.meta.url), 'utf8');
  if (/\.is-flying\s*\{[^}]*display\s*:\s*none/i.test(_css3)) errs.push('v123: .is-flying must never use display:none (collapses hand slot to 0x0)');
  if (!_css3.includes('v123-flying-placeholder') || !/\.is-flying[^}]*visibility\s*:\s*hidden/i.test(_css3)) errs.push('v123: missing visibility:hidden placeholder rule on .is-flying');
  const _a3d = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  if (!_a3d.includes('layoutHandStrip(handEl)') || _a3d.includes("!el.classList.contains('is-flying')")) errs.push('v123: layoutHand must lay out .is-flying placeholders via layoutHandStrip');
  const _rs = _a3d.indexOf('fxRevealToHand(');
  const _re = _rs >= 0 ? _a3d.indexOf('fxHandToPile(', _rs) : -1;
  const _rb = (_rs >= 0 && _re > _rs) ? _a3d.slice(_rs, _re) : '';
  if (!_rb.includes('v123-hand-bridge-reveal') || !_rb.includes('measureHandSlot(') || !_rb.includes('projectCameraFrame(')) errs.push('v123: fxRevealToHand must use hand-bridge measureHandSlot & projectCameraFrame');
  if (/addScaledVector\(up,\s*0\.65\)|handTgt\.copy\(camP\)|const preset = CAMS\[/.test(_rb)) errs.push('v123: residual upward hump or static preset camera bug in fxRevealToHand');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_vw.includes('markHandFlying(') || !_vw.includes('landHandCard(') || !_vw.includes("!c.classList.contains('is-flying')")) errs.push('v123: view.js missing hand-bridge flight lock or cleanDrag guard');
}

// v124-regression-gate: 5:7 pickMulti + top-right zoom + zero dk-hint + modular card-motion + low-deck red light
{
  const _cmPath = new URL('../js/card-motion.js', import.meta.url);
  if (!fs.existsSync(_cmPath)) errs.push('v124: missing js/card-motion.js module');
  else {
    const _cm = fs.readFileSync(_cmPath, 'utf8');
    if (!_cm.includes('v124-card-motion') || !_cm.includes('emitMonDiscard(') || !_cm.includes('emitEnergyDiscard(') || !_cm.includes('emitPvpBoardDiff(')) {
      errs.push('v124: incomplete js/card-motion.js exports');
    }
  }
  const _swTxt = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  if (!_swTxt.includes('./js/card-motion.js')) errs.push('v124: sw.js CORE missing ./js/card-motion.js');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_vw.includes('v124-pickmulti-57-card') || _vw.includes('dk-hint')) errs.push('v124: view.js must use 5:7 pickMulti cards with zoom and zero dk-hint');
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  if (!_eg.includes('emitMonDiscard(') || !_eg.includes('emitPvpBoardDiff(') || !_eg.includes('aPrizeIdx')) errs.push('v124: engine.js missing symmetric KO/PvP card-motion or aPrizeIdx');
  const _a3d = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  if (!_a3d.includes('_discardArrivalLock') || !_a3d.includes("sd === 'p' && dk <= 5")) errs.push('v124: arena3d.js missing discard arrival lock or <=5 red deck badge');
  const _ms = fs.readFileSync(new URL('../js/mobile-shell.js', import.meta.url), 'utf8');
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  if (!_ms.includes('is-low-deck') || !_css.includes('v124-low-deck-red-light')) errs.push('v124: missing <=5 low-deck red light HUD wiring');
}

// v125-regression-gate: compact horizontal-scroll pickMulti + team-p clearance + room Enter join
{
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  if (!_css.includes('v125-team-rail-clearance') || !_css.includes('v129-unified-horizontal-redbox-axis-fix')) errs.push('v129: missing v129 unified horizontal redbox CSS');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_vw.includes('v125-pm-wheel-x') || !_vw.includes('v125-rm-enter-join')) errs.push('v125: missing pm-cards wheel-x or room Enter key join');
}

// v128-regression-gate: zero-twitch horizontal picker scroll guard (drag threshold + no hover translateY)
{
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_css.includes('v128-zero-twitch-scroll-picker') || !_vw.includes('v128-scroll-click-guard')) errs.push('v128: missing zero-twitch scroll guard');
}

// v130-regression-gate: % modal width (no rotated vw bug), post-lunge disHandDraw, retreat & attack energy flights
{
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  if (!_css.includes('v130-percent-width-no-vw-bug') || !_css.includes('min(74%,640px)')) errs.push('v130: missing percent-width modal rule');
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  const _iDh = _eg.indexOf('if (atk.disHandDraw)');
  const _iLg = _eg.indexOf('await FX.lunge(');
  if (_iDh < 0 || _iLg < 0 || _iDh < _iLg) errs.push('v130: atk.disHandDraw must run AFTER await FX.lunge(');
  if (!_eg.includes('v130-retreat-energy-discard') || !_eg.includes('v130-shuf-energy-deck') || !_eg.includes('v130-pre-atk-energy-wait')) errs.push('v130: missing energy extraction animation or pre-attack wait');
}

// v131-regression-gate: animated mulligan replay, net-diff PvP bonus draw, Jewel Seeker _flying guard, AI Research anim
{
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  if (!_eg.includes('v131-mulligan-replay') || !_eg.includes('v131-net-mulligan-pvp')) errs.push('v131: missing mulligan replay or PvP net bonus draw');
  if (!_eg.includes('v131-jewel-fly-guard') || !_eg.includes("this.draw('a', 7, 1)")) errs.push('v131: missing jewel seeker _flying guard or AI research draw anim');
}

// v132-regression-gate: persistent mullNote, zero-bloat setup copy, left-to-right hand strip
{
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  const _a3 = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  const _ms = fs.readFileSync(new URL('../js/mobile-shell.js', import.meta.url), 'utf8');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  const _hs = (_css.match(/\.hand-strip\{[^}]*\}/) || [''])[0];
  if (/row-reverse|column-reverse/.test(_hs)) errs.push('v132: .hand-strip must stay left-to-right');
  if (!_eg.includes('v132-mull-note') || !_eg.includes('v132-pvp-mull-meta')) errs.push('v132: missing mullNote or PvP mull meta');
  if (_a3.includes('請先從下方手牌拖拉') || _a3.includes('可繼續拖基礎寶可夢到')) errs.push('v132: verbose setup banner remains in arena3d.js');
  if (_ms.includes('開戰揭曉') || _ms.includes('拖基礎怪上場')) errs.push('v132: redundant setup copy remains in mobile-shell.js');
  if (_vw.includes('可先拖基礎怪上戰鬥場或備戰區')) errs.push('v132: duplicate setup hint remains in view.js');
}

// v133-regression-gate: mouse drag+wheel pickers (incl. disView), live mulligan + 1-by-1 bonus draw, lr-tb 8-bench order
{
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  if (!_vw.includes('v133-mouse-drag-wheel') || !_vw.includes('this._bindScrollGuard(_dmc)')) errs.push('v133: missing mouse drag+wheel guard or disView bind');
  if (!_css.includes('v133-picker-mouse-drag-cursor')) errs.push('v133: missing grab/grabbing cursor CSS');
  if (!_eg.includes('v133-live-mulligan-round-by-round') || !_eg.includes('this.draw(\'p\', 1, 1)')) errs.push('v133: missing live mulligan or 1-by-1 bonus draw');
  if (!_eg.includes('v133-bench-order-lr-tb') || !_eg.includes('[0, 1, 3, 4, 5, 2, 6, 7]')) errs.push('v133: missing left-to-right top-to-bottom 8-bench order');
}

// v134-regression-gate: 2D/3D setup drag-to-hand parity, window pointerup, cancelDrag() cleanup on phase transitions
{
  const _a3 = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  if (!_a3.includes('v134-setup-drag-hand-parity') || !_a3.includes('cancelDrag()') || !_a3.includes('addEventListener(\'pointerup\', end)')) errs.push('v134: missing window pointerup or cancelDrag in arena3d.js');
  if (!_a3.includes('tgs.includes(\'p-hand\')') || !_a3.includes('this.E.returnSetupToHand(from)')) errs.push('v134: missing 3D setup return-to-hand parity');
  if (!_vw.includes('window.__A3D__?.cancelDrag?.()')) errs.push('v134: view.cleanDrag must invoke Arena3D.cancelDrag');
  const _csS = _eg.indexOf('  confirmSetup() {'), _csE = _eg.indexOf('  nextTurn(s) {');
  if (_csS < 0 || _csE <= _csS || !_eg.slice(_csS, _csE).includes('V.cleanDrag?.()')) errs.push('v134: confirmSetup must call V.cleanDrag');
}

// v136-regression-gate: unified cleanDrag({ keepGhost }), snap-anim cancel lock, zero stale clearDragArc drift
{
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_vw.includes('v136-unified-drag-cleanup') || !_vw.includes('_dragSnapAnim')) errs.push('v136: missing unified cleanDrag or _dragSnapAnim guard');
  const _kgCnt = (_vw.match(/this\.cleanDrag\(\{\s*keepGhost:\s*true\s*\}\)/g) || []).length;
  if (_kgCnt < 2) errs.push('v136: both bindDrag and bindBenchDrag must use cleanDrag({ keepGhost: true })');
  if (_vw.includes("hand-dock')?.classList.remove('hand-open'); window.__A3D__?.clearDragArc?.")) errs.push('v136: stale bindDrag clearDragArc line remains');
}

// v137-regression-gate: PvP Plan B mulligan trace (Firestore-safe), unified dual-entry deal & overlay cleanup
{
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  if (!_eg.includes('v137-pvp-mull-trace') || !_eg.includes('playPvpSetupDeal')) errs.push('v137: missing PvP mulligan trace or playPvpSetupDeal');
  const _pdCnt = (_eg.match(/this\.playPvpSetupDeal\(/g) || []).length;
  if (_pdCnt < 2) errs.push('v137: both applyRoomSnapshot and choosePvpFirst must call playPvpSetupDeal');
  if (!_eg.includes('mullTrace: g.mullTrace ?') || !_eg.includes('trace.push({ ids:')) errs.push('v137: mullTrace must serialize and avoid nested Firestore arrays');
  if (!_eg.includes('_clearMullBar()')) errs.push('v137: missing _clearMullBar cleanup');
}

// v138-regression-gate: visible index.html badge, <title> & ?v= must match sw.js APP_VER
{
  const _html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const _vis = [..._html.matchAll(/>v(\d+)</g)].map(m => m[1]);
  if (!_vis.length) errs.push('v138: index.html missing visible >vXXX< badge');
  for (const _v of _vis) { if (_v !== ver) errs.push('v138: index.html badge v' + _v + ' != APP_VER v' + ver); }
  const _tm = _html.match(/<title>[^<]*\bv(\d+)\b[^<]*<\/title>/i);
  if (_tm && _tm[1] !== ver) errs.push('v138: index.html <title> v' + _tm[1] + ' != APP_VER v' + ver);
  const _qm = [...new Set([..._html.matchAll(/\?v=(\d+)\b/g)].map(m => m[1]))];
  for (const _q of _qm) { if (_q !== ver) errs.push('v138: index.html ?v=' + _q + ' != APP_VER v' + ver); }
}

// v139-regression-gate: PvP coin fallback, single-track picker, touch-track guards, shared turnEndsAt, pvp-perms & rules
{
  const _sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  if (!_sw.includes('./js/pvp-perms.js')) errs.push('v139: sw.js CORE missing ./js/pvp-perms.js');
  const _pp = fs.readFileSync(new URL('../js/pvp-perms.js', import.meta.url), 'utf8');
  for (const _fn of ['isRoomHost', 'canCallCoin', 'canChooseFirst', 'canConfirmSetup', 'canExtendTimer', 'nextTurnEndsAt', 'computeRemainingSeconds', 'extendTurnEndsAt', 'projectRoomView']) {
    if (!_pp.includes('export function ' + _fn + '(')) errs.push('v139: pvp-perms.js missing export ' + _fn);
  }
  const _nt = fs.readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  const _lv = _nt.indexOf('const leaveVer =');
  const _cl = _lv >= 0 ? _nt.indexOf('this._roomData = null;', _lv) : -1;
  if (!_nt.includes('isRoomHost(') || !_nt.includes('&& !data.leftBy') || !_nt.includes('this._roomData = initData;') || _lv < 0 || _cl < 0) {
    errs.push('v139: net.js missing isRoomHost/leftBy/createRoom cache/leaveVer ordering');
  }
  const _a3 = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  if (!_a3.includes('fbTimer = setTimeout(') || !_a3.includes('cs.resolve')) errs.push('v139: arena3d.js missing fxCoinToss fallback timer or clearCoin resolve');
  const _eg = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  for (const _mk of ['./pvp-perms.js', 'turnEndsAt', '_syncClockTick()', '_scheduleBonusSync()', 'canCallCoin(', 'canChooseFirst(', 'canConfirmSetup(']) {
    if (!_eg.includes(_mk)) errs.push('v139: engine.js missing ' + _mk);
  }
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_vw.includes('v139-single-track-picker') || !_vw.includes('this._bindScrollGuard(grid, { nested: false });') || !_vw.includes("classList?.contains('ar3d-on')") || !_vw.includes('_coinSeq') || !_vw.includes('computeRemainingSeconds(')) {
    errs.push('v139: view.js missing single-track picker, ar3d-on guard, _coinSeq or turnEndsAt syncTimer');
  }
  if (_vw.includes("grid.querySelectorAll('.pm-cards').forEach(sc => this._bindScrollGuard")) {
    errs.push('v139: view.js still attaches nested touch-track inside pickMulti');
  }
  const _tt = fs.readFileSync(new URL('../js/touch-track.js', import.meta.url), 'utf8');
  if (!_tt.includes('lockAxis') || !_tt.includes('touchmove') || !_tt.includes('blur') || _tt.includes('setPointerCapture')) {
    errs.push('v139: touch-track.js missing lockAxis/touchmove/blur or still calls setPointerCapture');
  }
  const _css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  const _v139i = _css.indexOf('/* v139-single-track-picker */');
  const _v139s = _v139i >= 0 ? _css.slice(_v139i) : '';
  if (!_v139s.includes('.pm-cards.pm-cards-flat') || !_v139s.includes('width:max-content!important') || !_v139s.includes('touch-action:none!important')) {
    errs.push('v139: css/app.css missing scoped v139-single-track-picker rules');
  }
  const _fr = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  if (!_fr.includes("code.matches('^[0-9]{4}$')") || !_fr.includes('resource == null') || !_fr.includes('affectedKeys().hasAny([')) {
    errs.push('v139: firestore.rules missing room code regex, null get guard, or immutable key lock');
  }
}
{
  const _a3d140 = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  if (!_a3d140.includes('this.V.handleMonSlotTap(k,') || _a3d140.includes('this._last3dTap.k === k')) {
    errs.push('v140: arena3d.js must delegate slot tap to V.handleMonSlotTap without dual _last3dTap');
  }
  if (!_a3d140.includes("ev.type === 'pointercancel' || mv > 18")) {
    errs.push('v140: arena3d.js missing pointercancel/18px tap guard');
  }
  const _vw140 = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  for (const _mk of ['handleMonSlotTap(', 'clearPendingSlotTap(', '_resetSlotTapState(', 'this.handleMonSlotTap(v);']) {
    if (!_vw140.includes(_mk)) errs.push('v140: view.js missing ' + _mk);
  }
  if (_vw140.includes('this._lastSlotTap && this._lastSlotTap.k === v')) {
    errs.push('v140: view.js still contains immediate-openPop _lastSlotTap block');
  }
}

// v141-regression-gate: unified team-rail tap, outside guard, sameOpen no-flicker, pinned .pop-act
{
  const _ms = fs.readFileSync(new URL('../js/mobile-shell.js', import.meta.url), 'utf8');
  const _vw = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  const _a3 = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  const _c3 = fs.readFileSync(new URL('../css/arena3d.css', import.meta.url), 'utf8');
  if (!_ms.includes('/* v141-rail-unified-tap */') || !_ms.includes('V.handleMonSlotTap(k,')) errs.push('v141: mobile-shell rail must delegate to V.handleMonSlotTap');
  if (!_vw.includes('/* v141-pop-outside-guard */') || !_vw.includes('.ptcg-team-rail,.fslot,#ar-3d-host canvas')) errs.push('v141: view.js missing outside pointerdown exclusions');
  if (!_vw.includes('p.dataset.slot') || !_vw.includes('const sameOpen') || !_vw.includes('pop-act') || !_vw.includes('pop-body')) errs.push('v141: view.js missing sameOpen or pinned pop-act markup');
  if (!_a3.includes('this.V?.closePop?.(); return;') || !_a3.includes('} else {\n        this.V?._resetSlotTapState?.();') && !_a3.includes('} else {\r\n        this.V?._resetSlotTapState?.();')) errs.push('v141: arena3d.js missing empty-mat closePop');
  if (!_c3.includes('/* v141-pop-pinned-act */') || !_c3.includes('#pop .pop-act') || !_c3.includes('touch-action:manipulation')) errs.push('v141: arena3d.css missing pinned pop-act or touch-action rule');
}

// v144-regression-gate: Plan A social, rooms_pub zero-leak, polar orbit spectate, sw.js no double ?v=
{
  const _sw144 = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  if (!_sw144.includes('./js/social.js')) errs.push('v144: sw.js CORE missing ./js/social.js');
  if (/\?v=\d+['"]\s*\+\s*VQ|\?v=\d+\?v=/.test(_sw144)) errs.push('v144: sw.js contains double ?v= pattern');
  const _soc144 = fs.readFileSync(new URL('../js/social.js', import.meta.url), 'utf8');
  if (!_soc144.includes('export function projectPublicState(') || !_soc144.includes('dk: []') || !_soc144.includes('id: "_back"')) {
    errs.push('v144: js/social.js missing projectPublicState dk/prz strip');
  }
  const _net144 = fs.readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  for (const _mk of ['ensureSocialProfile(', 'listSocialState(', 'sendFriendRequest(', 'spectateRoom(', '_syncPublicGuest(']) {
    if (!_net144.includes(_mk)) errs.push('v144: js/net.js missing ' + _mk);
  }
  const _eng144 = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  if (!_eng144.includes('enterSpectateFromRoom(') || !_eng144.includes("if (this._spectating || !this.G || this.G.mode !== 'pvp') return;")) {
    errs.push('v144: js/engine.js missing spectate entry or syncPvpState guard');
  }
  const _a3d144 = fs.readFileSync(new URL('../js/arena3d.js', import.meta.url), 'utf8');
  if (!_a3d144.includes('_unitYawForSlot(') || !_a3d144.includes('setSpectateMode(') || !_a3d144.includes('id="a3d-spec-bar"')) {
    errs.push('v144: js/arena3d.js missing polar orbit spectate or yaw align');
  }
  const _vw144 = fs.readFileSync(new URL('../js/view.js', import.meta.url), 'utf8');
  if (!_vw144.includes('openSocialModal(') || !_vw144.includes('renderSpecHands(')) {
    errs.push('v144: js/view.js missing openSocialModal or renderSpecHands');
  }
  const _css144 = fs.readFileSync(new URL('../css/arena3d.css', import.meta.url), 'utf8');
  const _s144i = _css144.indexOf('/* v144-spec-hud */');
  const _s144 = _s144i >= 0 ? _css144.slice(_s144i) : '';
  if (!_s144.includes('body.spec-on #a3d-spec-bar') || !_s144.includes('body.spec-on #pop .pop-act')) {
    errs.push('v144: css/arena3d.css missing scoped v144-spec-hud rules');
  }
  const _fr144 = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  for (const _col of ['/profiles/', '/friendCodes/', '/friendships/', '/rooms_pub/']) {
    if (!_fr144.includes(_col)) errs.push('v144: firestore.rules missing ' + _col);
  }
}

if (errs.length) {
  console.error('[VALIDATE FAIL]\n - ' + errs.join('\n - '));
  process.exit(1);
}
console.log(`[VALIDATE OK] shards=${mf.shards.length} cards=${totalCards} appVer=v${ver}`);
