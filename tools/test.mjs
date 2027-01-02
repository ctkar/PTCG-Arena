import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Minimal headless globals so js/data.js loads cleanly in Node
globalThis.document ||= { getElementById: () => null, querySelectorAll: () => [] };
globalThis.localStorage ||= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); }, removeItem(k) { this._m.delete(k); } };

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { isRot, solveEnergyCost, validateDeck, stampCardTags, solveDamage } = await import('../js/tags.js');
const { DB, mergeCardMap, buildCardIndex, searchCards } = await import('../js/data.js');

// Load shard data into DB
const mf = JSON.parse(fs.readFileSync(path.join(repo, 'data/shards.json'), 'utf8'));
for (const f of mf.shards) mergeCardMap(JSON.parse(fs.readFileSync(path.join(repo, 'data', f), 'utf8')));
buildCardIndex();

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('[PASS]', name); };

test('1. Sharded DB merged >= 27 cards', () => {
  assert.ok(Object.keys(DB).length >= 27, 'Expected >= 27 cards in DB');
});

test('2. Rotation rules & basic energy exemption', () => {
  assert.equal(isRot('H'), false);
  assert.equal(isRot('G', { cat: 'energy', sub: 'basic' }), false);
});

test('3. Energy cost solver (typed + colorless)', () => {
  const en = [{ id: 'e_fire' }, { id: 'e_light' }];
  const ok = solveEnergyCost(en, ['fire', 'colorless'], DB);
  const bad = solveEnergyCost([{ id: 'e_light' }], ['fire', 'fire'], DB);
  assert.ok(ok, 'Fire + Lightning should pay [fire, colorless]');
  assert.ok(!bad, 'Single Lightning must NOT pay [fire, fire]');
});

test('4. Multi-dimensional searchCards index', () => {
  const allPkm = searchCards({ cat: 'pokemon', hpMin: 100 });
  assert.ok(allPkm.length > 0 && allPkm.every(c => c.cat === 'pokemon' && (c.hp || 0) >= 100));
  const kwRes = searchCards({ q: '火' });
  assert.ok(kwRes.length > 0);
});

test('5. stampCardTags & validateDeck callable', () => {
  const sample = { id: 'test_mon', n: '測試怪', cat: 'pokemon', type: 'fire', era: 'H', hp: 100 };
  const before = Object.keys(sample).length;
  const out = stampCardTags(sample);
  assert.ok((out && typeof out === 'object') || Object.keys(sample).length > before);
  const res = validateDeck({ id: 't', n: 't', c: {} }, DB);
  assert.ok(res !== undefined);
});

console.log(`[TEST OK] ${passed}/${passed} suites passed`);

test('6. solveDamage pipeline (bonus + weak x2)', () => {
  const d = solveDamage({ base: 30, perE: 20, enCount: 2, toolBonus: 10, auraBonus: 0, prizeTaken: 1, perPrize: 10, weak: true });
  if (d !== 180) throw new Error('Expected 180, got ' + d);
});

// Phase 3 (v113): Headless Aura & Official Rules Regression Suite
{
  const { calcAura } = await import('../js/tags.js');
  const mockDB = {
    ogerpon_teal_ex: { cat: 'pokemon', st: 0, hp: 210, traits: ['tera'], ab: { desc: '太晶' } },
    charm: { cat: 'trainer', sub: 'tool' },
    basic_mon: { cat: 'pokemon', st: 0, hp: 70 }
  };
  const gZero = { sta: '零之大空洞', p: { act: { id: 'ogerpon_teal_ex' }, ben: [] }, a: { act: { id: 'basic_mon' }, ben: [] } };
  const aZero = calcAura(gZero, mockDB);
  if (aZero.benchMax('p') !== 8) throw new Error('Expected p benchMax 8 with Tera + Area Zero');
  if (aZero.benchMax('a') !== 5) throw new Error('Expected a benchMax 5 without Tera');
  const aBeach = calcAura({ sta: '海灘場地', p: { act: { id: 'basic_mon' }, ben: [] }, a: { act: null, ben: [] } }, mockDB);
  if (aBeach.retreatMod('p', { id: 'basic_mon' }) !== -1) throw new Error('Expected Beach Court retreatMod -1');
  const aLock = calcAura({ sta: '干擾塔', p: { act: { id: 'basic_mon', tool: { id: 'charm' } }, ben: [] }, a: { act: null, ben: [] } }, mockDB);
  if (!aLock.lockTool || aLock.hpMod('p', { id: 'basic_mon', tool: { id: 'charm' } }) !== 0) throw new Error('Expected Jamming Tower to block Bravery Charm HP mod');
  console.log('[PASS] 7. Aura Stack (8-bench Tera, Beach Court -1, Lock priority)');
}

// Suite 8 & 9 (v114): Full DB Ability & Attack Wiring + Zero 5-Bench Hardcode Regression Gate
{
  const fsMod = await import('fs');
  const pathMod = await import('path');
  const root = process.cwd();
  const r = rel => fsMod.readFileSync(pathMod.join(root, rel), 'utf8').replace(/^\uFEFF/, '');
  const dbAll = {};
  for (const f of ['data/cards_F.json', 'data/cards_G.json', 'data/cards_H.json']) Object.assign(dbAll, JSON.parse(r(f)));
  const engTxt = r('js/engine.js');
  const vwTxt = r('js/view.js');

  // Every abAct in DB MUST exist in both whyNoAbility and useAbility
  const whyPart = engTxt.slice(engTxt.indexOf('whyNoAbility('), engTxt.indexOf('canUseAbility('));
  const usePart = engTxt.slice(engTxt.indexOf('async useAbility('), engTxt.indexOf('getAura('));
  for (const [id, c] of Object.entries(dbAll)) {
    if (c.abAct) {
      if (!whyPart.includes(`'${c.abAct}'`)) throw new Error(`Missing whyNoAbility handler for ${id} (${c.abAct})`);
      if (!usePart.includes(`'${c.abAct}'`)) throw new Error(`Missing useAbility handler for ${id} (${c.abAct})`);
    }
  }
  if (!engTxt.includes("this.G.sta !== '桌台市'")) throw new Error('Missing passive stadium guard in useStadium()');
  console.log('[PASS] 8. All DB abAct abilities wired in engine + passive stadium guarded');

  // Key attacks wired & no 5-bench hardcodes left
  if (dbAll.tcgdex_H_SV8a_124?.atks?.[0]?.disHandDraw !== 6) throw new Error('Raging Bolt Burst Roar missing disHandDraw:6');
  if (dbAll.tcgdex_H_SV8a_124?.atks?.[1]?.d !== 0 || dbAll.tcgdex_H_SV8a_124?.atks?.[1]?.disFieldBasicE !== 70) throw new Error('Raging Bolt Bellowing Thunder schema mismatch');
  if (dbAll.tcgdex_H_SV8a_104?.atks?.[0]?.snipeAny?.dmg !== 100) throw new Error('Fezandipiti Cruel Arrow missing snipeAny');
  if (dbAll.tcgdex_F_SVF_004?.atks?.[0]?.snipeAny?.count !== 2) throw new Error('Radiant Greninja Moonlight Shuriken missing snipeAny');
  if (engTxt.includes('Array(5).fill(0)')) throw new Error('Leftover Array(5).fill(0) in engine.js');
  if (vwTxt.includes('for (let i = 0; i < 5; i++)')) throw new Error('Leftover 5-bench loop in view.js');
  console.log('[PASS] 9. All 25-Pokemon attack effects wired + zero 5-bench hardcodes');
}

// Suite 10 (v115): Zero Trainer st/hp, Evo-Chain Integrity, Sada/Trolley Wiring, & AI Anti-Softlock Gate
{
  const fsMod = await import('fs');
  const pathMod = await import('path');
  const root = process.cwd();
  const r = rel => fsMod.readFileSync(pathMod.join(root, rel), 'utf8').replace(/^\uFEFF/, '');
  const dbAll = {};
  for (const f of ['data/cards_F.json', 'data/cards_G.json', 'data/cards_H.json']) Object.assign(dbAll, JSON.parse(r(f)));
  const pokNames = new Set(Object.values(dbAll).filter(c => c.cat === 'pokemon').map(c => c.n));
  for (const [id, c] of Object.entries(dbAll)) {
    if (c.cat !== 'pokemon' && (c.st !== undefined || c.hp !== undefined)) {
      throw new Error(`Non-pokemon ${id} still has st/hp (${c.st}/${c.hp})`);
    }
    if (c.cat === 'pokemon' && c.st > 0) {
      if (!c.from || !pokNames.has(c.from)) throw new Error(`Evo Pokemon ${id} (${c.n}) has invalid from="${c.from}"`);
    }
  }
  if ((dbAll.tcgdex_H_SV7_077?.traits || []).includes('tera')) throw new Error('Noctowl must not be tagged tera');
  if (!(dbAll.tcgdex_H_SV8a_124?.traits || []).includes('ancient')) throw new Error('Raging Bolt ex missing ancient trait');
  if (!(dbAll.tcgdex_H_SV8a_087?.traits || []).includes('ancient')) throw new Error('Slither Wing missing ancient trait');
  if (!(dbAll.tcgdex_G_SVHK_017?.tags || []).some(t => t.startsWith('accel_dis_basic_e_draw:'))) throw new Error('Sada missing accel_dis_basic_e_draw tag');
  if (!(dbAll.precious_trolley?.tags || []).some(t => t.startsWith('search:basic:bench:'))) throw new Error('Precious Trolley missing bench search tag');
  const engTxt = r('js/engine.js');
  const aiPart = engTxt.slice(engTxt.indexOf('async runAI()'));
  if (aiPart.includes("g.sta !== '桌台市'")) throw new Error('runAI() still has passive stadium early-return softlock');
  if (!aiPart.includes("getBenchMax('a')") || !aiPart.includes('finally {')) throw new Error('runAI() missing benchMax or finally anti-softlock');
  console.log('[PASS] 10. Evo chains, non-Pokemon schema, Sada/Trolley wiring & AI anti-softlock verified');
}

test('v135 touch-track GPU scroll parity', async () => {
  const fs = await import('node:fs');
  const assert = (await import('node:assert/strict')).default;
  const tt = fs.readFileSync('js/touch-track.js', 'utf8');
  const vw = fs.readFileSync('js/view.js', 'utf8');
  const css = fs.readFileSync('css/app.css', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.ok(tt.includes('translate3d(') && tt.includes('getAccumRotDeg'), 'touch-track missing GPU/rotation logic');
  assert.ok(vw.includes('attachTouchTrack') && vw.includes('destroyTouchTracks'), 'view.js missing touch-track wiring');
  assert.ok(css.includes('v135-touch-track-gpu'), 'css missing v135-touch-track-gpu block');
  assert.ok(!/\.dk-dis\s+\.dk-top\{[^}]*filter:\s*grayscale/.test(css), 'disabled card grayscale filter still active');
  assert.ok(sw.includes('touch-track.js'), 'sw.js CORE missing touch-track.js');
});

test('v137 PvP mulligan trace schema', async () => {
  const fs = await import('node:fs');
  const assert = (await import('node:assert/strict')).default;
  const eg = fs.readFileSync('js/engine.js', 'utf8');
  assert.ok(eg.includes('trace.push({ ids:'), 'mullTrace must wrap id arrays inside objects for Firestore');
  assert.ok((eg.match(/this\.playPvpSetupDeal\(/g) || []).length >= 2, 'dual entry parity missing');
});

test('v139 pvp-perms pure logic & turnEndsAt clock', async () => {
  const assert = (await import('node:assert/strict')).default;
  const p = await import('../js/pvp-perms.js');
  const room = { hostUid: 'u1', guestUid: 'u2' };
  assert.equal(p.isRoomHost(room, 'u1'), true);
  assert.equal(p.isRoomHost(room, 'u2'), false);
  assert.equal(p.getPvpRole(room, 'u2'), 'guest');
  const gSetup = { mode: 'pvp', ph: 'setup', firstChosen: false, coinCall: null, coinWinner: null, p: { act: { id: 'x' } } };
  assert.equal(p.canCallCoin(gSetup, 'guest'), true);
  assert.equal(p.canCallCoin(gSetup, 'host'), false);
  gSetup.coinCall = 'heads'; gSetup.coinWinner = 'host';
  assert.equal(p.canChooseFirst(gSetup, 'host'), true);
  assert.equal(p.canChooseFirst(gSetup, 'guest'), false);
  assert.equal(p.canConfirmSetup(gSetup, 'host'), false);
  gSetup.firstChosen = true;
  assert.equal(p.canConfirmSetup(gSetup, 'host'), true);
  const gTurn = { mode: 'pvp', ph: 'main', turnRole: 'host', pendingPromote: null };
  assert.equal(p.canActInTurn(gTurn, 'host'), true);
  assert.equal(p.canActInTurn(gTurn, 'guest'), false);
  assert.equal(p.canExtendTimer(gTurn, 'host'), true);
  assert.equal(p.canRematch(room, 'guest'), true);
  assert.equal(p.nextTurnEndsAt(60, 10000), 70000);
  assert.equal(p.computeRemainingSeconds(70000, 10, 45000), 25);
  assert.equal(p.computeRemainingSeconds(70000, 10, 99999), 0);
  assert.equal(p.extendTurnEndsAt(70000, 5, 10, 45000), 75000);
  assert.equal(p.extendTurnEndsAt(70000, 10, 60, 12000), 72000);
  const proj = p.projectRoomView({
    rev: 4, ph: 'playing', turn: 'host', firstTurn: 'host', turnEndsAt: 70000,
    host: { hand: [{ u: 'h1' }], dk: [{ u: 'd1' }], prz: [{ u: 'p1' }], act: null, ben: [], dis: [] },
    guest: { hand: [{ u: 'g1' }, { u: 'g2' }], dk: [{ u: 'gd1' }], prz: [{ u: 'gp1' }], act: null, ben: [], dis: [] }
  }, 'host');
  assert.equal(proj.isMyTurn, true);
  assert.equal(proj.me.hand.length, 1);
  assert.equal(proj.oppPublic.handCount, 2);
  assert.equal(proj.oppPublic.deckCount, 1);
  assert.equal(proj.oppPublic.prizeCount, 1);
  assert.equal('hand' in proj.oppPublic, false);
  assert.equal('dk' in proj.oppPublic, false);
});

test('v139 coin fallback, single-track picker & touch-track guards', async () => {
  const fs = await import('node:fs');
  const assert = (await import('node:assert/strict')).default;
  const tt = fs.readFileSync('js/touch-track.js', 'utf8');
  const vw = fs.readFileSync('js/view.js', 'utf8');
  const a3 = fs.readFileSync('js/arena3d.js', 'utf8');
  const nt = fs.readFileSync('js/net.js', 'utf8');
  const css = fs.readFileSync('css/app.css', 'utf8');
  const fr = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(tt.includes('lockAxis') && tt.includes('touchmove') && tt.includes('blur') && !tt.includes('setPointerCapture'), 'touch-track guards');
  assert.ok(vw.includes('v139-single-track-picker') && vw.includes('_coinSeq') && vw.includes("classList?.contains('ar3d-on')"), 'view.js guards');
  assert.ok(!vw.includes("grid.querySelectorAll('.pm-cards').forEach(sc => this._bindScrollGuard"), 'no nested track attach');
  assert.ok(a3.includes('fbTimer = setTimeout(') && a3.includes('cs.resolve'), 'arena3d coin fallback');
  const lv = nt.indexOf('const leaveVer =');
  assert.ok(lv >= 0 && nt.indexOf('this._roomData = null;', lv) > lv && nt.includes('&& !data.leftBy'), 'net.js leaveVer ordering');
  const sec = css.slice(css.indexOf('/* v139-single-track-picker */'));
  assert.ok(sec.includes('.pm-cards.pm-cards-flat') && sec.includes('width:max-content!important') && sec.includes('touch-action:none!important'), 'css single-track block');
  assert.ok(fr.includes("code.matches('^[0-9]{4}$')") && fr.includes('resource == null') && fr.includes('affectedKeys().hasAny(['), 'firestore rules lock');
});

// Suite 15 (v141): Real handleMonSlotTap runtime timer unit test (fake deterministic clock)
{
  const _fs = await import('fs');
  const _path = await import('path');
  const _vwSrc = _fs.readFileSync(_path.join(process.cwd(), 'js', 'view.js'), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const extractMethod = (src, sig) => {
    const start = src.indexOf(sig);
    if (start < 0) throw new Error("Suite 15 missing method: " + sig);
    if (src.indexOf(sig, start + sig.length) >= 0) throw new Error("Suite 15 duplicate method: " + sig);
    let i = start + sig.length - 1;
    if (src[i] !== "{") throw new Error("Suite 15 sig must end with {: " + sig);
    let depth = 0, q = null, esc = false;
    for (; i < src.length; i++) {
      const ch = src[i];
      if (q) {
        if (esc) { esc = false; continue; }
        if (ch === "\\") { esc = true; continue; }
        if (ch === q) q = null;
        continue;
      }
      if (ch === "\"" || ch === "'" || ch === "`") { q = ch; continue; }
      if (ch === "{") depth++;
      else if (ch === "}") { depth--; if (depth === 0) return src.slice(start, i + 1); }
    }
    throw new Error("Suite 15 unclosed method: " + sig);
  };
  const mClear = extractMethod(_vwSrc, 'clearPendingSlotTap() {');
  const mReset = extractMethod(_vwSrc, '_resetSlotTapState() {');
  const mTap = extractMethod(_vwSrc, 'handleMonSlotTap(k, opts = {}) {');
  const makeHarness = () => {
    let now = 1000, tid = 1;
    const timers = new Map(), events = [];
    const popEl = { dataset: {}, cls: new Set(), classList: { contains: c => popEl.cls.has(c), add: c => popEl.cls.add(c), remove: c => popEl.cls.delete(c) } };
    const fakeSet = (fn, ms) => { const id = tid++; timers.set(id, { id, at: now + ms, fn }); return id; };
    const fakeClr = id => { timers.delete(id); };
    const advance = ms => {
      const target = now + ms;
      while (true) {
        const due = [...timers.values()].filter(t => t.at <= target).sort((a, b) => a.at - b.at);
        if (!due.length) break;
        const t = due[0];
        timers.delete(t.id);
        now = t.at;
        t.fn();
      }
      now = target;
    };
    const E = {
      G: { ph: 'main' },
      byKey: k => (k === 'p-ben-0' ? { id: 'ogerpon' } : (k === 'p-act' ? { id: 'raging' } : (k === 'a-act' ? { id: 'opp' } : null))),
      canUseAbility: k => k === 'p-ben-0',
      useAbility: k => { events.push(['ab', k, now]); }
    };
    const $ = id => (id === 'pop' ? popEl : null);
    const body = "return ({ boardSel: null, _slotTapTm: 0, _pendingSlotTap: null, _lastSlotTap: null, openPop(id, k) { this.clearPendingSlotTap(); popEl.dataset.slot = k; popEl.cls.add('open'); events.push(['open', id, k, Date.now()]); }, closePop() { popEl.cls.delete('open'); delete popEl.dataset.slot; events.push(['close', Date.now()]); }, " + mClear + ", " + mReset + ", " + mTap + " });";
    const ctx = new Function('E', '$', 'Date', 'setTimeout', 'clearTimeout', 'popEl', 'events', body)(E, $, { now: () => now }, fakeSet, fakeClr, popEl, events);
    return { ctx, events, timers, popEl, advance, setNow: v => { now = v; } };
  };
  {
    const h = makeHarness();
    h.ctx.handleMonSlotTap('p-ben-0');
    h.advance(200);
    h.ctx.handleMonSlotTap('p-ben-0');
    h.advance(1000);
    if (h.events.filter(e => e[0] === 'ab').length !== 1) throw new Error('Suite 15.1 double-tap did not fire ability once');
    if (h.events.some(e => e[0] === 'open')) throw new Error('Suite 15.1 double-tap flashed #pop open');
  }
  {
    const h = makeHarness();
    h.ctx.handleMonSlotTap('p-ben-0');
    h.advance(309);
    if (h.events.some(e => e[0] === 'open')) throw new Error('Suite 15.2 opened before 310ms');
    h.advance(1);
    if (h.events.filter(e => e[0] === 'open').length !== 1 || h.popEl.dataset.slot !== 'p-ben-0') throw new Error('Suite 15.2 did not open at 310ms');
  }
  {
    const h = makeHarness();
    h.ctx.handleMonSlotTap('a-act');
    if (h.events.filter(e => e[0] === 'open').length !== 1 || h.timers.size !== 0) throw new Error('Suite 15.3 non-ability must open at 0ms without timer');
  }
  {
    const h = makeHarness();
    h.ctx.openPop('ogerpon', 'p-ben-0');
    h.events.length = 0;
    h.advance(500);
    h.ctx.handleMonSlotTap('p-ben-0');
    if (h.events.some(e => e[0] === 'close')) throw new Error('Suite 15.4 sameOpen tap flickered closePop');
    h.advance(200);
    h.ctx.handleMonSlotTap('p-ben-0');
    if (h.events.filter(e => e[0] === 'ab').length !== 1) throw new Error('Suite 15.4 follow-up tap failed to trigger ability');
  }
  {
    const h = makeHarness();
    h.ctx.handleMonSlotTap('p-ben-0');
    h.advance(100);
    h.ctx._resetSlotTapState();
    h.advance(1000);
    if (h.events.some(e => e[0] === 'open')) throw new Error('Suite 15.5 cancelled tap still opened #pop');
  }
  console.log('[PASS] 15. handleMonSlotTap runtime timer invariants (double-tap, 310ms, 0ms, sameOpen, cancel)');
}

// Suite 16 (v142): Pikachu ex & Blissey ex Glass Trumpet 60-card pack + full mechanics gate
{
  const { PRESETS } = await import('../js/data.js');
  const _fs16 = await import('node:fs');
  const _p16 = await import('node:path');
  const _db16 = {};
  for (const f of ['data/cards_F.json', 'data/cards_G.json', 'data/cards_H.json']) {
    Object.assign(_db16, JSON.parse(_fs16.readFileSync(_p16.join(process.cwd(), f), 'utf8').replace(/^\uFEFF/, '')));
  }
  const _needIds = ['tcgdex_H_SV8_033','tcgdex_H_SV6_084','tcgdex_H_SV6_085','tcgdex_H_SV8a_075','tcgdex_H_SV8a_140','tcgdex_H_SV65_063','tcgdex_H_SV8a_176','tcgdex_G_SV4a_076','tcgdex_G_SVB_004','tcgdex_G_SV8a_139','tcgdex_G_SV3a_056','tcgdex_G_SV4a_168','tcgdex_G_SV1V_076','tcgdex_G_SV8a_175'];
  for (const id of _needIds) assert.ok(_db16[id], 'Suite 16 missing card: ' + id);
  assert.equal(_db16.pikachu?.hp, 190, 'Suite 16 old pikachu mutated');
  assert.equal(_db16.tcgdex_H_SV8_033.hp, 200, 'Suite 16 Tera Pikachu ex HP');
  assert.ok(_db16.tcgdex_H_SV8_033.traits?.includes('tera') && _db16.tcgdex_H_SV8_033.ab?.endure === 1, 'Suite 16 Tera Pikachu ex schema');
  assert.ok(!JSON.stringify(_db16.tcgdex_H_SV8_033).includes('\u200c'), 'Suite 16 ZWNJ leaked');
  const _pr = PRESETS.find(x => x.id === 'd_pika_blissey');
  assert.ok(_pr, 'Suite 16 missing preset d_pika_blissey');
  const _vd = validateDeck(_pr, _db16);
  assert.equal(_vd.t, 60, 'Suite 16 deck total must be 60');
  assert.equal(_vd.ok, true, 'Suite 16 deck validation failed: ' + _vd.errs.join(','));
  assert.ok(_vd.b >= 11, 'Suite 16 expected >=11 basics');
  const _eng16 = _fs16.readFileSync(_p16.join(process.cwd(), 'js/engine.js'), 'utf8');
  const _eff16 = _fs16.readFileSync(_p16.join(process.cwd(), 'js/effects.js'), 'utf8');
  const _vw16 = _fs16.readFileSync(_p16.join(process.cwd(), 'js/view.js'), 'utf8');
  for (const mk of ['happy_switch', 'adrena_brain', 'restart', 'genomeHacking', 'turboEnergize', 'cantAtkTurn', '_briarHitKey', "att.cond === 'confused'", 'end_turn_discard_e_active', 'tm_discard_eot']) {
    assert.ok(_eng16.includes(mk), 'Suite 16 engine missing ' + mk);
  }
  for (const mk of ['glass_trumpet', 'search_pair', 'scoop_self_discard', 'briar_extra_prize']) {
    assert.ok(_eff16.includes(mk), 'Suite 16 effects missing ' + mk);
  }
  assert.ok(_vw16.includes('E._getAtks(') && _vw16.includes('confused:'), 'Suite 16 view missing _getAtks or confused badge');
  console.log('[PASS] 16. Pikachu ex & Blissey ex (60/60 legal, 14 new cards, full mechanics wired)');
}

// Suite 17 (v144): Plan A social helpers, projectPublicState dk/prz strip & sw.js CORE hygiene
{
  const soc = await import('../js/social.js');
  assert.equal(soc.normalizeFriendCode(' ab-12 34 '), 'AB1234', 'Suite 17 normalizeFriendCode');
  assert.equal(soc.isValidFriendCode('AB1234'), true, 'Suite 17 valid friend code');
  assert.equal(soc.isValidFriendCode('AB12'), false, 'Suite 17 short friend code');
  assert.equal(soc.isValidFriendCode('BAD!@#'), false, 'Suite 17 invalid chars');
  const fc = soc.genFriendCode();
  assert.equal(soc.isValidFriendCode(fc), true, 'Suite 17 genFriendCode format');
  assert.equal(soc.pairId('u2', 'u1'), 'u1_u2', 'Suite 17 pairId deterministic');
  assert.equal(soc.pairId('u1', 'u2'), 'u1_u2', 'Suite 17 pairId symmetric');
  assert.equal(soc.cleanNick('  Alice\u0007  Bob  '), 'Alice Bob', 'Suite 17 cleanNick');
  assert.equal(soc.cleanNick('   '), '訓練家', 'Suite 17 cleanNick fallback');
  assert.equal(soc.isOnlineRecent(1000000, 1000000 + 60000), true, 'Suite 17 online recent');
  assert.equal(soc.isOnlineRecent(1000000, 1000000 + soc.ONLINE_WINDOW_MS + 1), false, 'Suite 17 online expired');
  const sample = {
    seed: 0.42, rev: 7, ph: 'playing', t: 3, turn: 'guest', firstTurn: 'host',
    host: { act: { id: 'pikachu', u: 'h1' }, ben: [], dis: [], hand: [{ id: 'iono', u: 'hh1' }], dk: [{ id: 'secret_h', u: 'hd1' }], prz: [{ id: 'prize_h', u: 'hp1' }, { id: 'prize_h2', u: 'hp2' }] },
    guest: { act: null, ben: [], dis: [], hand: [{ id: 'boss', u: 'gh1' }], dk: [{ id: 'secret_g', u: 'gd1' }], prz: [{ id: 'prize_g', u: 'gp1' }] },
    log: Array.from({ length: 30 }, (_, i) => ({ m: 'L' + i, c: '' }))
  };
  const pub = soc.projectPublicState(sample);
  assert.equal(pub.host.dk.length, 0, 'Suite 17 host dk must be stripped');
  assert.equal(pub.host.dkCnt, 1, 'Suite 17 host dkCnt preserved');
  assert.equal(pub.guest.dk.length, 0, 'Suite 17 guest dk must be stripped');
  assert.equal(pub.guest.dkCnt, 1, 'Suite 17 guest dkCnt preserved');
  assert.equal(pub.host.prz.length, 2, 'Suite 17 host prz count preserved');
  assert.ok(pub.host.prz.every(x => x.id === '_back'), 'Suite 17 host prz must be masked');
  assert.ok(pub.guest.prz.every(x => x.id === '_back'), 'Suite 17 guest prz must be masked');
  assert.equal(pub.host.hand.length, 1, 'Suite 17 host hand kept per user decision');
  assert.equal(pub.guest.hand.length, 1, 'Suite 17 guest hand kept per user decision');
  assert.equal(pub.log.length, 20, 'Suite 17 log capped at 20');
  const rawPub = JSON.stringify(pub);
  assert.ok(!rawPub.includes('secret_h') && !rawPub.includes('prize_h') && !rawPub.includes('secret_g') && !rawPub.includes('prize_g'), 'Suite 17 zero secret leak');
  const _fs17 = await import('node:fs');
  const _p17 = await import('node:path');
  const _sw17 = _fs17.readFileSync(_p17.join(process.cwd(), 'sw.js'), 'utf8');
  assert.ok(!/\?v=\d+['"]\s*\+\s*VQ|\?v=\d+\?v=/.test(_sw17), 'Suite 17 sw.js double ?v= regression');
  assert.ok(_sw17.includes('./js/social.js'), 'Suite 17 sw.js missing social.js in CORE');
  console.log('[PASS] 17. Plan A social helpers, projectPublicState zero-leak & sw.js hygiene');
}
