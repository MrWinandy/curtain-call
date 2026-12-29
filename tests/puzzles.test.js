import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { board, clueText, keepsHouseRule, murderer, solve, clueRules, swapped } from '../src/engine.js';
const dir = new URL('../puzzles/', import.meta.url), read = async f => JSON.parse(await readFile(new URL(f, dir)));
const index = await read('index.json');
test('every puzzle file is listed', async () => {
  const files = (await readdir(dir)).filter(f => f !== 'index.json').map(f => f.replace('.json', '')).sort();
  assert.deepEqual(index.map(x => x.id).sort(), files);
});
for (const { id, title } of index) {
  const p = await read(`${id}.json`), b = board(p);
  test(`${id}: the plan is well formed`, () => {
    assert.equal(p.id, id); assert.equal(p.title, title); assert.equal(p.people.length, b.n);
    for (const g of [p.areas, p.objects]) { assert.equal(g.length, b.n); g.forEach(r => assert.equal(r.length, b.n)); }
    p.people.forEach(x => assert.match(clueText(p, x), /^(She|He) (was|claims s?he was) .+\.$/));
  });
  test(`${id}: names run A, B, C and so on, and the victim's starts with V`, () => {
    p.people.forEach(x => assert.equal(x.name[0], x.id));
    assert.equal(p.people.filter(x => !x.victim).map(x => x.id).join(''), 'ABCDEFGHIJKLMNOPQRSTU'.slice(0, b.n - 1));
    assert.equal(p.people.find(x => x.victim).id, 'V');
  });
  test(`${id}: exactly one solution, and it is the stored answer`, () => assert.deepEqual(solve(p, { limit: 2 }), [p.answer].map(a => ({ ...a }))));
  test(`${id}: the house rule is needed`, () => assert.ok(solve(p, { limit: 2, houseRule: false }).length > 1));
  test(`${id}: the answer respects the house rule, and other arrangements break it`, () => {
    assert.ok(keepsHouseRule(p, p.answer));
    assert.equal(solve(p, { houseRule: false }).filter(a => keepsHouseRule(p, a)).length, 1);
  });
  test(`${id}: there is one murderer`, () => assert.ok(murderer(p)));
  if (p.hints.length) test(`${id}: the hints place everyone correctly and name the murderer`, () => {
    const placed = {};
    for (const [, name, r, c] of p.hints.join(' ').matchAll(/(\w+): row (\d+), column (\d+)/g)) placed[p.people.find(x => x.name === name).id] = (r - 1) * b.n + (c - 1);
    const { swap, ...squares } = p.answer;
    assert.deepEqual(placed, squares);
    assert.ok(p.hints.at(-1).endsWith(`${murderer(p).name} is the murderer.`));
  });
}
test('first case: 53 solutions without the house rule', async () => {
  assert.equal(solve(await read('grand-theatre-1.json'), { houseRule: false }).length, 53);
});
for (const { id } of index) {
  const p = await read(`${id}.json`);
  if (p.ruleType !== 'swap') continue;
  const starred = p.people.filter(x => x.star).map(x => x.id), says = c => c.type === 'alone' || c.type === 'aloneWith' || starred.includes(c.who);
  test(`${id}: a clue says when, exactly if somebody who may have moved is involved`, () => p.people.forEach(x =>
    assert.equal(!!x.clue.when, !!x.victim || !!x.star || says(x.clue), x.name)));
  test(`${id}: there are clues about both times, and it is not solved by assuming nobody moved`, () => {
    for (const w of ['before', 'after']) assert.ok(p.people.some(x => !x.victim && x.clue.when === w));
    assert.equal(solve({ ...p, ruleType: 'none' }).length, 0);
  });
  test(`${id}: every clue holds at its own time`, () => {
    // Freeze each time as a case where nobody moves, and check the clues of that time there.
    const early = Object.fromEntries(p.people.map(x => [x.id, p.answer[swapped(p.answer.swap, x.id)]]));
    const holds = (when, at) => {
      const q = { ...p, ruleType: 'none', people: p.people.filter(x => x.victim || (x.clue.when || when) === when) };
      const { one, two } = clueRules(q, board(p), false, p.people.map(x => x.id));
      return one.every(([a, f]) => f(at[a])) && two.every(([a, c, f]) => f(at[a], at[c]));
    };
    assert.ok(holds('before', early)); assert.ok(holds('after', p.answer));
  });
}
