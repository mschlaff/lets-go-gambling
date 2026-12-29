// Crapless craps rules engine: every total but 7 is a point. No screen code in here. All money is integer cents.
const POINTS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
const ODDS = { 2: [6, 1], 3: [3, 1], 11: [3, 1], 12: [6, 1], 4: [2, 1], 5: [3, 2], 6: [6, 5], 8: [6, 5], 9: [3, 2], 10: [2, 1] };
const PLACE = { 2: [11, 2], 3: [11, 4], 11: [11, 4], 12: [11, 2], 4: [9, 5], 5: [7, 5], 6: [7, 6], 8: [7, 6], 9: [7, 5], 10: [9, 5] };
const ODDS_MAX = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 }; // 3-4-5x odds, so a full odds win is always 6x the line
const MAX_BET = 100000;
const LOW = [2, 3, 4, 5, 6], HIGH = [8, 9, 10, 11, 12];
const newTable = () => ({ point: 0, working: false, hits: [], bets: {} });
const split = k => { const m = /^([a-zA-Z]+?)(\d*)$/.exec(k); return [m[1], +m[2]]; };

// How much more may go on bet k right now, and why not if zero.
function room(S, k) {
  const [name, n] = split(k), B = S.bets, no = why => ({ max: 0, why });
  let cap = MAX_BET;
  if (name === 'pass') {
    if (S.point) return no('The Pass Line opens on the come-out roll');
  } else if (name === 'passOdds') {
    if (!S.point) return no('Odds open once a point is set');
    if (!B.pass) return no('Odds need a Pass Line bet');
    cap = B.pass * ODDS_MAX[S.point];
  } else if (name === 'come') {
    if (!S.point || n) return no('Come bets open once a point is set');
  } else if (name === 'comeOdds') {
    if (!B['come' + n]) return no('Odds need a Come bet on that number');
    cap = B['come' + n] * ODDS_MAX[n];
  } else if (name === 'low' || name === 'high' || name === 'all') {
    if (S.hits.length) return no('Low, All and High open after a seven');
  }
  const max = cap - (B[k] || 0);
  return max > 0 ? { max } : no('Bet is at the maximum');
}

// Contract bets stay up until they win or lose.
function canRemove(S, k) {
  const [name, n] = split(k);
  if (name === 'low' || name === 'high' || name === 'all') return !S.hits.length;
  if (name === 'pass') return !S.point;
  return !(name === 'come' && n);
}

// Settle one roll. Returns the next table, cents owed to the player, and what happened to each bet.
function resolve(S, a, b) {
  const t = a + b, seven = t === 7, hard = a === b, craps = t === 2 || t === 3 || t === 12;
  const hits = seven ? [] : [...new Set([...S.hits, t])];
  const bets = { ...S.bets }, events = [];
  let paid = 0;
  const win = (k, [n, d], keep, vig = () => 0) => {
    const gross = bets[k] * n / d, pay = Math.floor(gross - vig(bets[k], gross) + 1e-9);
    paid += pay + (keep ? 0 : bets[k]);
    if (!keep) delete bets[k];
    events.push({ k, type: 'win', pay });
  };
  const lose = k => { events.push({ k, type: 'lose', pay: -bets[k] }); delete bets[k]; };
  const back = k => { events.push({ k, type: 'back', pay: 0 }); paid += bets[k]; delete bets[k]; };
  const oneRoll = (k, odds) => odds ? win(k, odds, true) : lose(k);

  for (const k of Object.keys(S.bets)) {
    const [name, n] = split(k), P = S.point;
    switch (name) {
      case 'pass': case 'come': {
        const pt = name === 'pass' ? P : n;
        if (pt) { if (t === pt) win(k, [1, 1]); else if (seven) lose(k); }
        else if (seven) win(k, [1, 1]);
        break;
      }
      case 'passOdds': if (t === P) win(k, ODDS[P]); else if (seven) lose(k); break;
      case 'comeOdds':
        if (!S.working) { if (t === n || seven) back(k); }
        else if (t === n) win(k, ODDS[n]); else if (seven) lose(k);
        break;
      case 'place': case 'buy':
        if (!S.working) break;
        if (seven) lose(k);
        else if (t === n) {
          if (name === 'buy') win(k, ODDS[n], true, stake => stake * .05);
          else win(k, PLACE[n], true);
        }
        break;
      case 'hard':
        if (!S.working) break;
        if (seven || (t === n && !hard)) lose(k); else if (t === n) win(k, n === 4 || n === 10 ? [7, 1] : [9, 1], true);
        break;
      case 'field': oneRoll(k, t === 2 || t === 12 ? [2, 1] : [3, 4, 9, 10, 11].includes(t) && [1, 1]); break;
      case 'seven': oneRoll(k, seven && [4, 1]); break;
      case 'craps': case 'c': oneRoll(k, craps && [7, 1]); break;
      case 'e': oneRoll(k, t === 11 && [15, 1]); break;
      case 'ce': oneRoll(k, craps ? [3, 1] : t === 11 && [7, 1]); break;
      case 'num': oneRoll(k, t === n && (n === 2 || n === 12 ? [30, 1] : [15, 1])); break;
      // Horn is four equal bets: the winner's pay less the three losers.
      case 'horn': oneRoll(k, t === 2 || t === 12 ? [27, 4] : (t === 3 || t === 11) && [3, 1]); break;
      case 'hop': oneRoll(k, n === Math.min(a, b) * 10 + Math.max(a, b) && (hard ? [30, 1] : [15, 1])); break;
      case 'low': case 'high': case 'all': {
        const need = name === 'low' ? LOW : name === 'high' ? HIGH : [...LOW, ...HIGH];
        if (seven) lose(k); else if (need.every(x => hits.includes(x))) win(k, name === 'all' ? [175, 1] : [34, 1]);
      }
    }
  }
  if (!seven && bets.come) {
    bets['come' + t] = bets.come; delete bets.come; events.push({ k: 'come', type: 'move', pay: 0 });
  }
  const point = S.point ? (t === S.point || seven ? 0 : S.point) : seven ? 0 : t;
  // Place, Buy, Hardways and Come odds switch off for the come-out and back on with the point.
  const working = !!point === !!S.point ? S.working : !!point;
  return { table: { point, working, hits, bets }, paid, events };
}
if (typeof module !== 'undefined') module.exports = { newTable, room, canRemove, resolve, POINTS };
