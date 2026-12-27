// Puzzle rules, with no screen code: used by the game, the tests and the generator.
export const OBJECTS = { T: 'table', S: 'shelf', K: 'crate', L: 'plant', B: 'barrel', M: 'mirror', N: 'microphone' }; // blocked squares
const SEAT = { C: 'chair', R: 'rug' }; // squares a person may use, besides '.'

export function board(p) {
  const n = p.areas.length;
  const row = i => Math.floor(i / n), col = i => i % n;
  const area = i => p.areas[row(i)][col(i)], object = i => p.objects[row(i)][col(i)];
  const around = i => [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => {
    const r = row(i) + a, c = col(i) + b;
    return r >= 0 && c >= 0 && r < n && c < n && p.areas[r][c] === area(i) ? r * n + c : -1; // -1 is a wall
  });
  const open = i => '.CR'.includes(object(i));
  return {
    n, row, col, area, object, open,
    cells: [...Array(n * n).keys()].filter(open),
    nextTo: (i, o) => around(i).some(j => j >= 0 && object(j) === o),
    corner: i => { const w = around(i).map(j => j < 0); return w.some((x, k) => x && w[(k + 1) % 4]); },
    inner: i => around(i).every(j => j >= 0),
  };
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (k, unit) => `${WORDS[k]} ${unit}${k === 1 ? '' : 's'}`;

// The words and the logic of a clue come from the same data, so they cannot disagree.
export function clueText(p, person) {
  const c = person.clue, name = id => p.people.find(x => x.id === id).name, d = Math.abs(c.by);
  const say = {
    victim: () => 'alone with the murderer',
    area: () => p.areaInfo[c.area].where,
    corner: () => `in a corner of ${c.area ? p.areaInfo[c.area].the : 'an area'}`,
    inner: () => 'not next to a wall',
    on: () => `on a ${SEAT[c.object]}`,
    onlyOn: () => `the only person on a ${SEAT[c.object]}`,
    near: () => `next to a ${OBJECTS[c.object]}`,
    onlyNear: () => `the only person next to a ${OBJECTS[c.object]}`,
    row: () => `in the ${c.edge} row`,
    column: () => `in the ${c.edge} column`,
    alone: () => 'alone',
    aloneWith: () => `alone with ${name(c.who)}`,
    rows: () => `exactly ${count(d, 'row')} ${c.by > 0 ? 'south' : 'north'} of ${name(c.who)}`,
    columns: () => `exactly ${count(d, 'column')} ${c.by > 0 ? 'east' : 'west'} of ${name(c.who)}`,
    side: () => `${c.side} of ${name(c.who)}`,
    diagonal: () => `on the same diagonal as ${name(c.who)}`,
  }[c.type]();
  const they = person.she ? 'she' : 'he', They = person.she ? 'She' : 'He';
  return p.ruleType === 'liar' && person.star ? `${They} claims ${they} was ${say}.` : `${They} was ${say}.`;
}

// one: tests on one person's square. two: tests on a pair of squares.
// liar: the person whose statement is false, in cases with the 'liar' house rule.
function rules(p, b, houseRule, liar) {
  const one = [], two = [], ids = p.people.map(x => x.id);
  for (const { id, star, clue: c } of p.people) {
    const others = ids.filter(x => x !== id);
    const only = f => { one.push([id, f]); others.forEach(o => one.push([o, i => !f(i)])); };
    const apart = list => list.forEach(o => two.push([id, o, (i, j) => b.area(i) !== b.area(j)]));
    if (houseRule && star && !p.ruleType) one.push([id, i => !!p.areaInfo[b.area(i)].star]);
    const before = [one.length, two.length];
    const edge = c.edge === 'first' ? 0 : b.n - 1;
    ({
      victim() {},
      area() { one.push([id, i => b.area(i) === c.area]); },
      corner() { one.push([id, i => b.corner(i) && (!c.area || b.area(i) === c.area)]); },
      inner() { one.push([id, b.inner]); },
      on() { one.push([id, i => b.object(i) === c.object]); },
      onlyOn() { only(i => b.object(i) === c.object); },
      near() { one.push([id, i => b.nextTo(i, c.object)]); },
      onlyNear() { only(i => b.nextTo(i, c.object)); },
      row() { one.push([id, i => b.row(i) === edge]); },
      column() { one.push([id, i => b.col(i) === edge]); },
      alone() { apart(others); },
      aloneWith() { two.push([id, c.who, (i, j) => b.area(i) === b.area(j)]); apart(others.filter(o => o !== c.who)); },
      rows() { two.push([id, c.who, (i, j) => b.row(i) - b.row(j) === c.by]); },
      columns() { two.push([id, c.who, (i, j) => b.col(i) - b.col(j) === c.by]); },
      side() { two.push([id, c.who, (i, j) => c.side === 'east' ? b.col(i) > b.col(j) : b.col(i) < b.col(j)]); },
      diagonal() { two.push([id, c.who, (i, j) => Math.abs(b.row(i) - b.row(j)) === Math.abs(b.col(i) - b.col(j))]); },
    })[c.type]();
    if (id !== liar) continue;
    const lie = [one.splice(before[0]), two.splice(before[1])];
    if (lie.flat().length !== 1) throw new Error(`A "${c.type}" clue cannot be a lie: its opposite is not a single test.`);
    lie[0].forEach(([w, f]) => one.push([w, i => !f(i)]));
    lie[1].forEach(([w, o, f]) => two.push([w, o, (i, j) => !f(i, j)]));
  }
  if (houseRule && liar) { // the liar is the murderer, so nobody else was with the victim
    const victim = p.people.find(x => x.victim).id;
    for (const o of ids) if (o !== victim) two.push([o, victim, (i, j) => (b.area(i) === b.area(j)) === (o === liar)]);
  }
  return { one, two };
}

// 'liar' house rule: is this person's statement false in a complete arrangement?
function lied(p, b, person, at) {
  const { one, two } = rules({ ...p, people: [person] }, b, false);
  return !(one.every(([w, f]) => f(at[w])) && two.every(([w, o, f]) => f(at[w], at[o])));
}

// 'balance' house rule: as many starred people west of the middle column as east of it.
// Returns how far apart the two sides are, for the people placed so far.
function tilt(p, b, at) {
  const middle = (b.n - 1) / 2;
  return Math.abs(p.people.filter(x => x.star && at[x.id] !== undefined).reduce((t, x) => t + Math.sign(b.col(at[x.id]) - middle), 0));
}

/** Does a complete arrangement respect the house rule? */
export function keepsHouseRule(p, at) {
  const b = board(p);
  if (p.ruleType === 'balance') return tilt(p, b, at) === 0;
  if (p.ruleType === 'liar') {
    const liars = p.people.filter(x => x.star && lied(p, b, x, at));
    return liars.length === 1 && liars[0].id === murderer(p, at).id;
  }
  return p.people.every(x => !x.star || p.areaInfo[b.area(at[x.id])].star);
}

/** Every solution, up to `limit`, as { personId: squareIndex }. */
export function solve(p, { limit = Infinity, houseRule = true, liar } = {}) {
  if (p.ruleType === 'liar' && !liar) // one starred person lied: try each in turn
    return p.people.filter(x => x.star).flatMap(x => solve(p, { limit, houseRule, liar: x.id })).slice(0, limit);
  const b = board(p), { one, two } = rules(p, b, houseRule, liar), found = [];
  const victim = p.people.find(x => x.victim).id, ids = p.people.map(x => x.id);
  const start = Object.fromEntries(ids.map(id => [id, b.cells.filter(i => one.every(([w, f]) => w !== id || f(i)))]));
  const links = Object.fromEntries(ids.map(id => [id, two.flatMap(([a, c, f]) =>
    a === id ? [[c, f]] : c === id ? [[a, (i, j) => f(j, i)]] : [])]));
  const every = [...Array(b.n).keys()];
  (function step(left, at) {
    if (found.length >= limit) return;
    const todo = Object.keys(left);
    if (at[victim] !== undefined) {
      const mates = ids.filter(x => x !== victim && at[x] !== undefined && b.area(at[x]) === b.area(at[victim])).length;
      if (mates > 1 || (!todo.length && mates !== 1)) return;
    }
    if (houseRule && p.ruleType === 'balance' && tilt(p, b, at) > p.people.filter(x => x.star && at[x.id] === undefined).length) return;
    if (!todo.length) { found.push(at); return; }
    // each unused row and column still needs somebody
    const rs = new Set(Object.values(at).map(b.row)), cs = new Set(Object.values(at).map(b.col));
    for (const id of todo) for (const i of left[id]) { rs.add(b.row(i)); cs.add(b.col(i)); }
    if (!every.every(k => rs.has(k) && cs.has(k))) return;
    const id = todo.reduce((x, y) => (left[y].length < left[x].length ? y : x));
    for (const i of left[id]) {
      const next = {};
      let ok = true;
      for (const o of todo) {
        if (o === id) continue;
        const tests = links[id].filter(l => l[0] === o);
        next[o] = left[o].filter(j => b.row(i) !== b.row(j) && b.col(i) !== b.col(j) && tests.every(l => l[1](i, j)));
        if (!next[o].length) { ok = false; break; }
      }
      if (ok) step(next, { ...at, [id]: i });
    }
  })(start, {});
  return found;
}

export function murderer(p, answer = p.answer) {
  const b = board(p), v = p.people.find(x => x.victim).id;
  return p.people.find(x => x.id !== v && b.area(answer[x.id]) === b.area(answer[v]));
}
