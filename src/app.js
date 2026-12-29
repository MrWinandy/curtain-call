import { board, clueText, murderer, swapped } from './engine.js';
import { OBJECT_ART, face } from './art.js';

const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
let p, b, state, past, chosen = null, noting = false, early = false; // early: the board shows the time before the swap
const empty = () => ({ pos: {}, x: {}, notes: {}, notesBefore: {}, marks: {}, swap: ['', ''], auto: false, hint: 0, renamed: true });

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
};
// Progress saved before a published case changed its characters' letters (formerIds) still uses the old ones.
function load(id) {
  const s = store.get(`case:${id}`);
  if (!s || s.renamed || !p.formerIds) return s;
  const now = x => p.formerIds[x] || x;
  s.pos = Object.fromEntries(Object.entries(s.pos || {}).map(([x, i]) => [now(x), i]));
  s.notes = Object.fromEntries(Object.entries(s.notes || {}).map(([i, t]) => [i, [...t].map(now).sort().join('')]));
  return s;
}
const save = () => store.set(`case:${p.id}`, state);
const remember = () => { past.push(JSON.stringify(state)); if (past.length > 200) past.shift(); };
const person = id => p.people.find(x => x.id === id);
// In 'swap' cases state.pos holds the squares after the swap. A pair counts once both names are chosen.
const pair = () => state.swap[0] && state.swap[1] ? state.swap : null;
const shown = id => early ? swapped(pair(), id) : id; // whose later square to use for a person in the view on screen
const notesFor = id => early && person(id).star ? state.notesBefore : state.notes; // only starred people may move
const notesAt = i => p.people.map(x => x.id).filter(id => (notesFor(id)[i] || '').includes(id)).join('');

function drawMap() {
  const n = b.n, S = 60, at = (r, c) => { const a = p.areas[r]?.[c]; return a === '~' ? undefined : a; }; // water is outside every area
  const rug = (r, c, r2, c2) => p.objects[r2]?.[c2] === 'R' && at(r2, c2) === at(r, c);
  let floor = '', things = '', walls = '';
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) {
    if (c < n && at(r, c) !== at(r - 1, c)) walls += `M${c * S} ${r * S}h${S}`;
    if (r < n && at(r, c) !== at(r, c - 1)) walls += `M${c * S} ${r * S}v${S}`;
    if (r === n || c === n) continue;
    if (!at(r, c)) { floor += `<g transform="translate(${c * S} ${r * S})">${OBJECT_ART['~']}</g>`; continue; }
    floor += `<rect x="${c * S}" y="${r * S}" width="${S}" height="${S}" fill="${p.areaInfo[at(r, c)].colour}" stroke="#2d0a1444"/>`;
    const o = p.objects[r][c];
    if (o === 'R') {
      const l = rug(r, c, r, c - 1) ? 0 : 6, t = rug(r, c, r - 1, c) ? 0 : 6;
      const e = rug(r, c, r, c + 1) ? 0 : 6, d = rug(r, c, r + 1, c) ? 0 : 6;
      things += `<g transform="translate(${c * S} ${r * S})"><rect x="${l}" y="${t}" width="${S - l - e}" height="${S - t - d}" fill="#1f6f86"/><path d="M30 14 46 30 30 46 14 30z" fill="none" stroke="#ffc93c" stroke-width="3"/></g>`;
    } else if (o !== '.') things += `<g transform="translate(${c * S} ${r * S})">${OBJECT_ART[o]}</g>`;
  }
  let text = '';
  if (p.ruleType === 'balance') { // the middle column belongs to neither side
    const x = (n - 1) / 2 * S;
    text += `<path d="M${x} 0v${n * S}M${x + S} 0v${n * S}" stroke="#74102a" stroke-width="4" stroke-dasharray="4 11" stroke-linecap="round"/>`;
  }
  for (const [t, x, y] of p.marks || []) text += `<text x="${x * S}" y="${y * S}" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">${t}</text>`;
  for (const a of Object.values(p.areaInfo)) {
    const t = (a.star ? '★ ' : '') + a.name, w = t.length * 9.2 + 14, [x, y] = a.label;
    text += `<rect x="${x * S - w / 2}" y="${y * S - 21}" width="${w}" height="21" rx="6" fill="#fff" stroke="#2d0a14" stroke-width="2"/><text x="${x * S}" y="${y * S - 5}" text-anchor="middle" font-size="16" font-weight="800" fill="#2d0a14">${t}</text>`;
  }
  for (let i = 0; i < n; i++) text += `<g text-anchor="middle" font-size="16" font-weight="800" fill="#74102a"><text x="${i * S + 30}" y="-8">${i + 1}</text><text x="-14" y="${i * S + 36}">${i + 1}</text></g>`;
  const full = n * S + 30;
  $('map').setAttribute('viewBox', `-26 -26 ${full} ${full}`);
  $('map').innerHTML = `${floor}${things}<path d="${walls}" stroke="#2d0a14" stroke-width="6" stroke-linecap="square"/>${text}`;
  const off = `${2600 / full}%`, size = `${n * S * 100 / full}%`;
  Object.assign($('cells').style, { left: off, top: off, width: size, height: size, gridTemplate: `repeat(${n},1fr)/repeat(${n},1fr)` });
  $('cells').innerHTML = Array.from({ length: n * n }, (_, i) => `<button id="c${i}" data-i="${i}"></button>`).join('');
}

function draw() {
  const at = Object.fromEntries(Object.entries(state.pos).map(([id, i]) => [i, shown(id)])), used = Object.values(state.pos);
  for (let i = 0; i < b.n * b.n; i++) {
    const cell = $('c' + i), id = at[i];
    const auto = state.auto && b.open(i) && used.some(j => b.row(j) === b.row(i) || b.col(j) === b.col(i));
    cell.innerHTML = id ? `<b class="${person(id).victim ? 'v' : ''}">${id}</b>` : state.x[i] ? '<i>✕</i>' : auto ? '<i class="a">✕</i>' : notesAt(i) ? `<u>${notesAt(i)}</u>` : '';
    cell.disabled = !b.open(i);
    cell.ariaLabel = `Row ${b.row(i) + 1}, column ${b.col(i) + 1}${id ? ', ' + person(id).name : state.x[i] ? ', crossed out' : ''}`;
  }
  for (const { id } of p.people) {
    $('p' + id).ariaPressed = chosen === id;
    $('p' + id).classList.toggle('in', id in state.pos);
  }
  for (const { id, name } of suspects()) { // 'liar' cases: what the player thinks of each statement
    const m = state.marks[id];
    $('s' + id).textContent = `${name}: ${m === 'lie' ? '✕ lied' : m === 'true' ? '✓ true' : '?'}`;
    $('s' + id).ariaPressed = !!m;
    $('p' + id).classList.toggle('lie', m === 'lie');
  }
  if (p.ruleType === 'swap') {
    $('tBefore').ariaPressed = early; $('tAfter').ariaPressed = !early;
    $('cells').closest('.board').classList.toggle('early', early);
    ['s0', 's1'].forEach((s, k) => { $(s).value = state.swap[k]; for (const o of $(s).options) o.disabled = !!o.value && o.value === state.swap[1 - k]; });
  }
  $('mPlace').ariaPressed = !noting; $('mNote').ariaPressed = noting; $('auto').checked = state.auto;
}

const suspects = () => p.ruleType === 'liar' ? p.people.filter(x => x.star) : [];
const full = () => p.people.every(x => x.id in state.pos);
function verdict() {
  if (p.ruleType === 'swap' && !pair()) return say('Everyone is placed. Now choose the two who changed places.');
  const right = p.people.every(x => state.pos[x.id] === p.answer[x.id]) && (!p.answer.swap || p.answer.swap.every(id => state.swap.includes(id)));
  if (!right) return say('Everyone is placed, but something does not fit the clues yet.');
  early = false; draw(); // end on the time of the murder
  const m = murderer(p), v = p.people.find(x => x.victim);
  const lie = p.ruleType === 'liar' ? `, and ${m.she ? 'her' : 'his'} statement was the lie` : '';
  say(`Case closed. ${m.name} was alone ${p.areaInfo[b.area(p.answer[v.id])].where} with ${v.name}: ${m.she ? 'she' : 'he'} is the murderer${lie}.`);
}

$('ppl').onclick = e => {
  const id = e.target.closest('button')?.dataset.p; if (!id) return;
  chosen = chosen === id ? null : id; draw();
  if (chosen) say(noting ? 'Choose squares to note this person in.' : 'Now choose a square.');
};
$('claims').onclick = e => {
  const id = e.target.closest('button')?.dataset.s; if (!id) return;
  remember();
  const next = { undefined: 'lie', lie: 'true' }[state.marks[id]];
  if (next) state.marks[id] = next; else delete state.marks[id];
  save(); draw();
};
$('cells').onclick = e => {
  const cell = e.target.closest('button'); if (!cell) return;
  const i = +cell.dataset.i, here = p.people.find(x => state.pos[shown(x.id)] === i)?.id;
  if (noting && !chosen) return say('Choose a person first, then the squares where they could be.');
  remember();
  if (noting) {
    const notes = notesFor(chosen), s = new Set(notes[i] || ''); s.has(chosen) ? s.delete(chosen) : s.add(chosen);
    notes[i] = [...s].sort().join('');
  } else if (chosen) {
    if (here) delete state.pos[shown(here)];
    if (here !== chosen) { state.pos[shown(chosen)] = i; delete state.x[i]; }
    chosen = null;
  } else if (here) delete state.pos[shown(here)];
  else if (state.x[i]) delete state.x[i];
  else state.x[i] = 1;
  save(); draw(); if (!noting && full()) verdict();
};
const view = before => { early = before; draw(); say(before ? `The board now shows everyone before ${p.event}.` : `The board now shows everyone after ${p.event}, when the murder happened.`); };
$('tBefore').onclick = () => view(true);
$('tAfter').onclick = () => view(false);
$('s0').onchange = $('s1').onchange = () => {
  remember();
  const was = Object.fromEntries(p.people.filter(x => shown(x.id) in state.pos).map(x => [x.id, state.pos[shown(x.id)]]));
  state.swap = [$('s0').value, $('s1').value];
  // keep the people on screen where they are: it is the other view that changes
  state.pos = Object.fromEntries(Object.entries(was).map(([id, i]) => [shown(id), i]));
  save(); draw();
  if (full() && pair()) verdict();
  else if (pair()) say(`${person(state.swap[0]).name} and ${person(state.swap[1]).name} now trade squares between the two views.`);
};
$('mPlace').onclick = () => { noting = false; draw(); };
$('mNote').onclick = () => { noting = true; draw(); say('Choose a person, then every square where they could be.'); };
$('undo').onclick = () => { if (!past.length) return say('Nothing to undo.'); state = JSON.parse(past.pop()); save(); draw(); };
$('clear').onclick = () => { remember(); state = { ...empty(), auto: state.auto }; chosen = null; save(); draw(); say('Board cleared. Undo brings it back.'); };
$('auto').onchange = e => { state.auto = e.target.checked; save(); draw(); };
$('check').onclick = () => {
  if (full()) return verdict();
  const ids = Object.keys(state.pos), good = ids.filter(id => state.pos[id] === p.answer[id]).length;
  say(ids.length ? `${good} of the ${ids.length} people placed so far ${good === 1 ? 'is' : 'are'} in the right square.` : 'Nobody is placed yet.');
};
// Puzzles without written hints reveal one person at a time.
const hints = () => p.hints?.length ? p.hints : p.people.map(x => `${x.name}: row ${b.row(p.answer[x.id]) + 1}, column ${b.col(p.answer[x.id]) + 1}.`);
$('hint').onclick = () => {
  const h = hints(), k = Math.min(state.hint, h.length - 1);
  say(`Hint ${k + 1} of ${h.length}: ${h[k]}`); state.hint = k + 1; save();
};

async function open(id) {
  p = await (await fetch(`puzzles/${id}.json`)).json(); b = board(p);
  state = { ...empty(), ...load(id) }; past = []; chosen = null; noting = false; early = false;
  store.set('last', id);
  $('title').textContent = p.title; $('intro').textContent = p.intro; $('rule').textContent = p.rule;
  $('ppl').innerHTML = p.people.map(x => `<button id="p${x.id}" data-p="${x.id}" class="${x.victim ? 'vic' : ''}">${face(x)}<span><strong>${x.name}${x.star ? ' ★' : ''}</strong>${x.victim ? 'The victim. ' : ''}${clueText(p, x)}</span></button>`).join('');
  $('claims').innerHTML = suspects().length ? '<span>Who lied?</span>' + suspects().map(x => `<button id="s${x.id}" data-s="${x.id}"></button>`).join('') : '';
  $('sol').innerHTML = hints().map(h => `<li>${h}</li>`).join(''); $('sol').closest('details').open = false;
  $('times').hidden = $('swaps').hidden = $('swapHelp').hidden = p.ruleType !== 'swap';
  $('cells').closest('.board').classList.remove('early');
  if (p.ruleType === 'swap') {
    $('tBefore').textContent = `Before ${p.event}`; $('tAfter').textContent = `After ${p.event}`;
    for (const s of ['s0', 's1']) $(s).innerHTML = '<option value="">Who?</option>' + p.people.filter(x => x.star).map(x => `<option value="${x.id}">${x.name}</option>`).join('');
  }
  drawMap(); draw(); say('Choose a person, then a square. With nobody chosen, a square gets a cross.');
}

const list = await (await fetch('puzzles/index.json')).json();
$('pick').innerHTML = list.map(x => `<option value="${x.id}">${x.title}</option>`).join('');
$('pick').onchange = e => open(e.target.value);
const last = store.get('last');
$('pick').value = list.some(x => x.id === last) ? last : list[0].id;
await open($('pick').value);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
