// Makes a new case on the floor plan and cast of an existing one.
// node tools/generate.mjs <base-id> <new-id> "<title>" [seed]
import { readFile, writeFile } from 'node:fs/promises';
import { board, solve, keepsHouseRule, OBJECTS, murderer, swapped } from '../src/engine.js';
const [base, id, title, seedArg = '1'] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(id || '') || !title) { console.error('Usage: node tools/generate.mjs <base-id> <new-id> "<title>" [seed]'); process.exit(1); }
const dir = new URL('../puzzles/', import.meta.url), read = async f => JSON.parse(await readFile(new URL(f, dir)));
const index = await read('index.json');
if (index.some(x => x.id === id)) { console.error(`${id} already exists.`); process.exit(1); }
const p = await read(`${base}.json`), b = board(p);
let s = +seedArg >>> 0;
const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ids = p.people.map(x => x.id), victim = p.people.find(x => x.victim).id;
const liars = p.ruleType === 'liar'; // starred people make statements, and the murderer's is false

function scene() {
  for (;;) {
    const cells = shuffle(ids).map((_, r) => r), cols = shuffle(cells), at = shuffle(cells.map(r => r * b.n + cols[r]));
    if (!at.every(b.open)) continue;
    const a = Object.fromEntries(ids.map((x, k) => [x, at[k]]));
    if (p.ruleType === 'swap') a.swap = shuffle(p.people.filter(x => x.star).map(x => x.id)).slice(0, 2).sort();
    if (ids.filter(x => b.area(a[x]) === b.area(a[victim])).length !== 2) continue;
    if (liars ? !p.people.find(x => x.id === murderer(p, a).id).star : !keepsHouseRule(p, a)) continue;
    return a;
  }
}
function trueClues(id, a) {
  const i = a[id], others = ids.filter(x => x !== id), out = [{ type: 'area', area: b.area(i) }];
  if (b.corner(i)) out.push({ type: 'corner', area: b.area(i) });
  if (b.inner(i)) out.push({ type: 'inner' });
  if (b.object(i) !== '.') { const object = b.object(i); out.push({ type: others.some(o => b.object(a[o]) === object) ? 'on' : 'onlyOn', object }); }
  for (const object of Object.keys(OBJECTS)) if (b.nextTo(i, object)) out.push({ type: others.some(o => b.nextTo(a[o], object)) ? 'near' : 'onlyNear', object });
  for (const [type, k] of [['row', b.row(i)], ['column', b.col(i)]]) if (k === 0 || k === b.n - 1) out.push({ type, edge: k ? 'last' : 'first' });
  const mates = others.filter(o => b.area(a[o]) === b.area(i));
  if (!mates.length) out.push({ type: 'alone' });
  if (mates.length === 1 && mates[0] !== victim) out.push({ type: 'aloneWith', who: mates[0] });
  for (const who of others) {
    const r = b.row(i) - b.row(a[who]), c = b.col(i) - b.col(a[who]);
    if (Math.abs(r) < 5) out.push({ type: 'rows', who, by: r });
    if (Math.abs(c) < 5) out.push({ type: 'columns', who, by: c });
    out.push({ type: 'side', who, side: c > 0 ? 'east' : 'west' });
    if (Math.abs(r) === Math.abs(c)) out.push({ type: 'diagonal', who });
  }
  return out;
}
const CLAIMS = ['area', 'corner', 'inner', 'on', 'near', 'row', 'column', 'side', 'diagonal']; // their opposite is easy to use
function claims(id, a) { // true statements, or false ones for the murderer
  const good = trueClues(id, a).map(c => c.type === 'onlyOn' ? { ...c, type: 'on' } : c.type === 'onlyNear' ? { ...c, type: 'near' } : c).filter(c => CLAIMS.includes(c.type));
  if (murderer(p, a).id !== id) return good;
  const has = o => p.objects.some(r => r.includes(o)), others = ids.filter(x => x !== id), true_ = new Set(good.map(c => JSON.stringify(c)));
  return [
    ...Object.keys(p.areaInfo).flatMap(area => [{ type: 'area', area }, { type: 'corner', area }]), { type: 'inner' },
    ...['C', 'R'].filter(has).map(object => ({ type: 'on', object })), ...Object.keys(OBJECTS).filter(has).map(object => ({ type: 'near', object })),
    ...['first', 'last'].flatMap(edge => [{ type: 'row', edge }, { type: 'column', edge }]),
    ...others.flatMap(who => [{ type: 'side', who, side: 'east' }, { type: 'side', who, side: 'west' }, { type: 'diagonal', who }]),
  ].filter(c => !true_.has(JSON.stringify(c)));
}
// 'swap' cases: clues from both times. A clue says when unless it concerns only people who never move.
function timedClues(id, a) {
  if (!a.swap) return trueClues(id, a);
  const early = Object.fromEntries(ids.map(x => [x, a[swapped(a.swap, x)]])), star = x => p.people.find(y => y.id === x).star;
  const still = c => !star(id) && !/^alone/.test(c.type) && !(c.who && star(c.who));
  const after = trueClues(id, a).map(c => still(c) ? c : { ...c, when: 'after' });
  return [...after, ...trueClues(id, early).filter(c => !still(c)).map(c => ({ ...c, when: 'before' }))];
}
const varied = q => { const n = {}; for (const x of q.people) n[x.clue.type] = (n[x.clue.type] || 0) + 1; return Object.keys(n).length >= 6 && Math.max(...Object.values(n)) <= 2; };
const choose = list => { const type = pick([...new Set(list.map(c => c.type))]); return pick(list.filter(c => c.type === type)); };
const end = Date.now() + 5 * 60e3;
while (Date.now() < end) {
  const answer = scene(), pool = Object.fromEntries(ids.filter(x => x !== victim).map(x => [x, (liars && p.people.find(y => y.id === x).star ? claims : timedClues)(x, answer)]));
  const deal = pre => ({ ...p, people: p.people.map(x => x.victim ? x : { ...x, clue: pre(x) }) });
  let q; do q = deal(x => choose(pool[x.id])); while (!varied(q));
  let size = solve(q, { limit: 30 }).length;
  for (let k = 0; k < 60 && size > 1; k++) {
    const who = pick(Object.keys(pool)), t = deal(x => x.id === who ? choose(pool[who]) : q.people.find(y => y.id === x.id).clue);
    if (!varied(t)) continue;
    const m = solve(t, { limit: 30 }).length; if (m <= size) { q = t; size = m; }
  }
  if (size !== 1) continue;
  const loose = new Set(solve(q, { limit: 60, houseRule: false }).map(x => murderer(q, x).id));
  if (loose.size < 2) continue; // the house rule must matter
  await writeFile(new URL(`${id}.json`, dir), JSON.stringify({ ...q, id, title, answer, hints: [], formerIds: undefined }, null, 1) + '\n');
  await writeFile(new URL('index.json', dir), JSON.stringify([...index, { id, title }], null, 1) + '\n');
  console.log(`Made puzzles/${id}.json. One solution; the house rule is needed.`);
  process.exit(0);
}
console.error('No puzzle found in five minutes. Try another seed.'); process.exit(1);
