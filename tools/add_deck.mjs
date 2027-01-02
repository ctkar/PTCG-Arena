import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(repo, rel), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const write = (rel, txt) => fs.writeFileSync(path.join(repo, rel), txt.replace(/\r\n/g, '\n'), 'utf8');

const arg = process.argv[2];
if (!arg) {
  console.error('Usage: node tools/add_deck.mjs <deck_json_path_or_string>');
  process.exit(1);
}
const raw = fs.existsSync(arg) ? fs.readFileSync(arg, 'utf8') : arg;
const spec = JSON.parse(raw); // { id, n, cards: [[idOrName, qty], ...] }

const mf = fs.existsSync(path.join(repo, 'data/shards.json'))
  ? JSON.parse(read('data/shards.json'))
  : { shards: ['cards_H.json', 'cards_G.json', 'cards_F.json'] };
const shardPaths = (Array.isArray(mf.shards) ? mf.shards : []).map(f => 'data/' + f);
const all = shardPaths
  .filter(f => fs.existsSync(path.join(repo, f)))
  .flatMap(f => Object.values(JSON.parse(read(f))));

const byId = new Map(all.map(c => [c.id, c]));
const norm = s => String(s || '').replace(/\s+/g, '').toLowerCase();

const cMap = {};
const missing = [];
let total = 0;
for (const [key, qty] of spec.cards) {
  const hit = byId.get(key)
    || all.find(c => norm(c.n) === norm(key))
    || all.find(c => norm(c.n).includes(norm(key)));
  if (!hit) { missing.push(`${key}x${qty}`); continue; }
  cMap[hit.id] = (cMap[hit.id] || 0) + qty;
  total += qty;
}

if (missing.length || total !== 60) {
  console.error(`[ADD_DECK ABORT] total=${total}/60 | missing=${missing.join(', ') || 'NONE'}`);
  process.exit(1);
}

let dataJs = read('js/data.js');
const newLine = `  { id: '${spec.id}', n: '${spec.n}', w: 0, l: 0, c: ${JSON.stringify(cMap)} },`;
const re = new RegExp(`^\\s*\\{\\s*id:\\s*'${spec.id}'[^\\n]*\\},?\\s*$`, 'm');
if (re.test(dataJs)) dataJs = dataJs.replace(re, newLine);
else dataJs = dataJs.replace("export const PRESETS = [\n", "export const PRESETS = [\n" + newLine + "\n");
write('js/data.js', dataJs);
console.log(`[ADD_DECK OK] ${spec.id} (${spec.n}) -> ${total}/60 cards written to js/data.js`);
