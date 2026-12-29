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
