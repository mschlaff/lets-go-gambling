// node test.js: exact house edge of every bet against published figures, plus sequence checks.
const assert = require('assert'), R = require('./game/rules.js');
function edge(k, point = 0) {
  const stake = 1200000, start = { ...R.newTable(), point, working: !!point || true, bets: { [k]: stake } };
  const nodes = new Map(), key = s => JSON.stringify([s.point, s.hits.slice().sort(), s.bets]);
  const track = /^(low|all|high)$/.test(k);
  const visit = s => {
    if (!track) s = { ...s, hits: [] };
    const id = key(s); if (nodes.has(id)) return id;
    const node = { v: 0, c: 0, next: {} }; nodes.set(id, node);
    for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) {
      const r = R.resolve({ ...s, working: true }, a, b), e = r.events.find(e => e.type !== 'move');
      if (e) node.c += e.pay / 36; else { const n = visit(r.table); node.next[n] = (node.next[n] || 0) + 1 / 36; }
    }
    return id;
  };
  const root = visit(start);
  for (let i = 0; i < 600; i++) for (const n of nodes.values()) { let v = n.c; for (const j in n.next) v += n.next[j] * nodes.get(j).v; n.v = v; }
  return -100 * nodes.get(root).v / stake;
}
const want = { pass: 5.382, place2: 7.143, place3: 6.25, place4: 6.667, place5: 4, place6: 1.515, buy2: .714, buy3: 1.25, buy4: 1.667, buy5: 2, buy6: 2.273,
  hard4: 11.111, hard6: 9.091, field: 5.556, seven: 16.667, craps: 11.111, c: 11.111, e: 11.111, ce: 11.111, num2: 13.889, num3: 11.111, horn: 12.5, hop12: 11.111, hop33: 13.889, low: 7.76, high: 7.76, all: 7.46 };
for (const k in want) assert(Math.abs(edge(k) - want[k]) < .01, `${k}: ${edge(k)} want ${want[k]}`);
assert(Math.abs(edge('come', 6) - want.pass) < .01, 'come');
for (const p of R.POINTS) assert(Math.abs(edge('passOdds', p)) < .01 && Math.abs(edge('comeOdds' + p, p)) < .01, 'odds ' + p);

// Come bet repeats: old one on 6 pays while the new one takes its place.
let r = R.resolve({ point: 5, working: true, hits: [], bets: { come: 1000, come6: 500, comeOdds6: 1000 } }, 2, 4);
assert.deepEqual([r.paid, r.table.bets], [1000 + 2200, { come6: 1000 }]);
// Come-out seven: place stays up, come loses, its odds come back.
r = R.resolve({ point: 0, working: false, hits: [4], bets: { place6: 600, come4: 500, comeOdds4: 500, pass: 500 } }, 3, 4);
assert.deepEqual([r.paid, r.table.bets, r.table.hits], [1500, { place6: 600 }, []]);
// Crapless: 2, 3, 11 and 12 on the come-out become the point, and Pass pays when they repeat.
for (const [a, b] of [[1, 1], [1, 2], [5, 6], [6, 6]]) {
  r = R.resolve({ ...R.newTable(), bets: { pass: 500 } }, a, b);
  assert.deepEqual([r.paid, r.table.point, r.table.bets], [0, a + b, { pass: 500 }]);
  assert.equal(R.resolve(r.table, a, b).paid, 1000);
}
// Point turns bets on; seven-out turns them off.
assert.equal(R.resolve(R.newTable(), 4, 4).table.working, true);
assert.equal(R.resolve({ ...R.newTable(), point: 8, working: true }, 3, 4).table.working, false);
// Limits and contract bets.
assert.equal(R.room({ ...R.newTable(), point: 4, bets: { pass: 500 } }, 'passOdds').max, 1500);
assert.equal(R.room({ ...R.newTable(), point: 4 }, 'pass').max, 0);
assert(!R.canRemove({ ...R.newTable(), point: 4, bets: { pass: 500 } }, 'pass'));
console.log('ok:', Object.keys(want).length, 'house edges and all sequences match');
