// Emberfall Accord — the rules engine: movement flood-fill, combat forecasts, the
// initiative turn order, damage resolution and the husk AI's move scoring.
// Pure logic over the state object; rendering and animation live elsewhere.
import { CLASSES, COLS, HEAL_AMOUNT, MAP, ROWS, ROSTER, SHRINE_HEAL, TERRAIN } from './config.js';

let seed = 20261214;
export function reseed(value) { seed = value >>> 0 || 1; }
export function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const tileChar = (x, y) => MAP[y][x];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function makeUnit([name, cls, team, x, y], id) {
  const c = CLASSES[cls];
  return {
    id, name, cls, team, x, y, px: x, py: y,
    hp: c.hp, maxHp: c.hp, acted: false, dead: false,
    flash: 0, lungeX: 0, lungeY: 0, bob: rand() * Math.PI * 2,
  };
}

export function freshState() {
  const units = ROSTER.map(makeUnit);
  const state = {
    units, round: 1, queue: [], turnIndex: 0, phase: 'title',
    selected: null, hover: null, cursor: { x: 3, y: 4 },
    movedFrom: null, log: [], effects: [], floaters: [],
    banner: null, bannerUntil: 0, shake: 0, kills: 0, losses: 0,
    startedAt: 0, result: null, help: false, muted: false, speed: 1,
  };
  beginRound(state, true);
  return state;
}

export const alive = (state, team) => state.units.filter((u) => !u.dead && (!team || u.team === team));
export const unitAt = (state, x, y) => state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
export const activeUnit = (state) => state.queue[state.turnIndex] || null;

/** Initiative: fastest first; wardens win ties so the player opens most rounds. */
export function beginRound(state, silent = false) {
  for (const u of state.units) u.acted = false;
  state.queue = alive(state).sort((a, b) =>
    CLASSES[b.cls].spd - CLASSES[a.cls].spd ||
    (a.team === b.team ? a.id - b.id : a.team === 'player' ? -1 : 1));
  state.turnIndex = 0;
  if (!silent) pushLog(state, `— Round ${state.round}: turn order set by speed —`);
}

export function pushLog(state, text, tone = '') {
  state.log.push({ text, tone });
  if (state.log.length > 40) state.log.shift();
}

/**
 * Dijkstra flood-fill of every tile `unit` can end its move on, honouring terrain
 * costs. Enemies block passage; allies may be passed through but not landed on.
 * Returns a Map of "x,y" -> {x, y, cost, path:[{x,y}...]} including the start tile.
 */
export function reachableTiles(state, unit) {
  const budget = CLASSES[unit.cls].mov;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const step = terrainAt(x, y).cost;
      if (step > budget) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.team !== unit.team) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const old = best.get(key(x, y));
      if (old && old.cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(key(x, y), node);
      frontier.push(node);
    }
  }
  for (const [k, node] of best) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

/** Effective [min,max] range from a tile — bows reach farther from a high bank. */
export function rangeFrom(unit, x, y) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bow = unit.cls === 'archer' || unit.cls === 'rustarcher';
  return [lo, hi + (bow && tileChar(x, y) === 'H' ? 1 : 0)];
}

export const canStrikeFrom = (unit, x, y, target) => {
  const [lo, hi] = rangeFrom(unit, x, y);
  const d = Math.abs(x - target.x) + Math.abs(y - target.y);
  return d >= lo && d <= hi;
};

/** Enemies `unit` could attack standing on (x,y); allies it could mend, if it can mend. */
export function targetsFrom(state, unit, x = unit.x, y = unit.y) {
  const foes = alive(state).filter((u) => u.team !== unit.team && canStrikeFrom(unit, x, y, u));
  const canMend = unit.cls === 'tidecaller' || unit.cls === 'acolyte';
  const mend = canMend
    ? alive(state).filter((u) => u.team === unit.team && u !== unit && u.hp < u.maxHp &&
        Math.abs(x - u.x) + Math.abs(y - u.y) <= 2)
    : [];
  return { foes, mend };
}

/** Every tile `unit` threatens next turn (move + range) — the danger overlay. */
export function threatTiles(state, unit) {
  const out = new Set();
  for (const node of reachableTiles(state, unit).values()) {
    const [lo, hi] = rangeFrom(unit, node.x, node.y);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - node.x) + Math.abs(y - node.y);
      if (d >= lo && d <= hi) out.add(key(x, y));
    }
  }
  return out;
}

const isFlanker = (unit) => unit.cls === 'skirmisher' || unit.cls === 'stinger';
const splashes = (unit) => unit.cls === 'sage' || unit.cls === 'wraith';

/**
 * The full forecast for attacker -> defender from the attacker's current tile:
 * damage, hit and crit chances, why (cover, high bank, flank, shieldwall),
 * splash victims and the counterattack the defender would answer with.
 */
export function forecast(state, attacker, defender) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const reasons = [];
  let hit = 90, dmg = a.atk - d.def;
  const cover = terrainAt(defender.x, defender.y).cover;
  if (cover) { hit -= cover; reasons.push(`${terrainAt(defender.x, defender.y).name} cover −${cover} hit`); }
  if (tileChar(defender.x, defender.y) === 'R') { dmg -= 2; reasons.push('Ruin walls −2 damage'); }
  if (tileChar(attacker.x, attacker.y) === 'H') { hit += 10; dmg += 2; reasons.push('High bank +10 hit, +2 damage'); }
  const flanked = alive(state).some((u) =>
    u.team === attacker.team && u !== attacker && dist(u, defender) === 1);
  if (flanked) {
    const mult = isFlanker(attacker) ? 2 : 1;
    hit += 10 * mult; dmg += 2 * mult;
    reasons.push(`Flanked by an ally +${10 * mult} hit, +${2 * mult} damage`);
  }
  const shielded = defender.team === 'player' && alive(state).some((u) =>
    u.cls === 'warden' && u !== defender && dist(u, defender) === 1);
  if (shielded) { dmg -= 3; reasons.push("Maren's Shieldwall −3 damage"); }
  hit = Math.max(35, Math.min(100, hit));
  dmg = Math.max(1, dmg);
  const crit = 10;
  const splash = splashes(attacker)
    ? alive(state).filter((u) => u.team !== attacker.team && u !== defender && dist(u, defender) === 1)
    : [];
  let counter = null;
  if (defender.hp > dmg && canStrikeFrom(defender, defender.x, defender.y, attacker)) {
    const raw = Math.max(1, Math.round((d.atk - a.def) * 0.6));
    counter = { dmg: raw, hit: Math.max(35, Math.min(100, 85 - terrainAt(attacker.x, attacker.y).cover)) };
  }
  return { dmg, hit, crit, reasons, splash, counter, lethal: dmg >= defender.hp };
}

function applyDamage(state, target, amount, source, events) {
  target.hp -= amount;
  target.flash = 1;
  events.push({ type: 'damage', unit: target, amount, source });
  if (target.hp <= 0 && !target.dead) {
    target.hp = 0; target.dead = true;
    if (target.team === 'enemy') state.kills++; else state.losses++;
    events.push({ type: 'death', unit: target });
    pushLog(state, `${target.name} (${CLASSES[target.cls].title}) falls!`, target.team === 'enemy' ? 'good' : 'bad');
  }
}

/**
 * Resolve an attack (and splash + counter) with dice. Returns animation events;
 * the caller plays them. `force` pins the rolls for screenshot staging.
 */
export function resolveAttack(state, attacker, defender, force = null) {
  const f = forecast(state, attacker, defender);
  const events = [{ type: 'strike', attacker, defender, ranged: dist(attacker, defender) > 1 }];
  const roll = force?.hit ?? rand() * 100;
  if (roll > f.hit) {
    events.push({ type: 'miss', unit: defender, why: f.reasons[0] || 'the blow goes wide' });
    pushLog(state, `${attacker.name} misses ${defender.name} (${f.hit}% — ${f.reasons[0] || 'wide'}).`);
  } else {
    const crit = (force?.crit ?? rand() * 100) < f.crit;
    const amount = crit ? Math.round(f.dmg * 1.5) : f.dmg;
    applyDamage(state, defender, amount, attacker, events);
    pushLog(state, `${attacker.name} hits ${defender.name} for ${amount}${crit ? ' — CRITICAL!' : ''}.`,
      attacker.team === 'player' ? 'good' : 'bad');
    for (const victim of f.splash) {
      if (!victim.dead) {
        applyDamage(state, victim, Math.max(1, Math.round(amount / 2)), attacker, events);
        pushLog(state, `  …the blast splashes ${victim.name}.`);
      }
    }
  }
  if (!defender.dead && f.counter && !attacker.dead) {
    events.push({ type: 'counter', attacker: defender, defender: attacker });
    if ((force?.counter ?? rand() * 100) <= f.counter.hit) {
      applyDamage(state, attacker, f.counter.dmg, defender, events);
      pushLog(state, `${defender.name} counters ${attacker.name} for ${f.counter.dmg}.`);
    } else {
      events.push({ type: 'miss', unit: attacker, why: 'counter dodged' });
      pushLog(state, `${defender.name}'s counter misses ${attacker.name}.`);
    }
  }
  return events;
}

export function resolveMend(state, healer, target) {
  const amount = Math.min(HEAL_AMOUNT, target.maxHp - target.hp);
  target.hp += amount;
  pushLog(state, `${healer.name} mends ${target.name} for ${amount} HP.`, healer.team === 'player' ? 'good' : 'bad');
  return [{ type: 'mend', unit: target, amount, healer }];
}

/** Shrine mending at the start of a unit's activation. */
export function shrineTick(state, unit) {
  if (tileChar(unit.x, unit.y) === 'S' && unit.hp < unit.maxHp && !unit.dead) {
    const amount = Math.min(SHRINE_HEAL, unit.maxHp - unit.hp);
    unit.hp += amount;
    pushLog(state, `The tide shrine mends ${unit.name} for ${amount} HP.`);
    return amount;
  }
  return 0;
}

export function checkEnd(state) {
  if (alive(state, 'enemy').length === 0) return 'victory';
  if (alive(state, 'player').length === 0) return 'defeat';
  return null;
}

/**
 * The husk AI: score every reachable tile × every target (or mend), preferring
 * kills, expected damage, cover and high ground, and avoiding tiles where many
 * wardens threaten it. With nothing in reach it advances on the nearest warden,
 * crossing the bridge rather than milling on its own bank.
 */
export function planEnemyTurn(state, unit) {
  const reach = reachableTiles(state, unit);
  const wardens = alive(state, 'player');
  const threat = new Map();
  for (const w of wardens) for (const k of threatTiles(state, w)) threat.set(k, (threat.get(k) || 0) + 1);

  let best = null;
  const consider = (score, plan) => { if (!best || score > best.score) best = { score, ...plan }; };

  for (const node of reach.values()) {
    const ghost = { ...unit, x: node.x, y: node.y };
    const tileBonus = terrainAt(node.x, node.y).cover * 0.06 + (tileChar(node.x, node.y) === 'H' ? 1.2 : 0);
    const exposure = (threat.get(key(node.x, node.y)) || 0) * (unit.hp < unit.maxHp * 0.4 ? 2.2 : 1.1);
    const { foes, mend } = targetsFrom(state, unit, node.x, node.y);
    for (const target of foes) {
      const f = forecast(state, ghost, target);
      let score = f.dmg * f.hit / 100 + tileBonus - exposure;
      if (f.lethal) score += 14;
      if (target.cls === 'tidecaller' || target.cls === 'sage') score += 2.5;
      score += f.splash.length * 3;
      if (f.counter) score -= f.counter.dmg * f.counter.hit / 200;
      consider(score, { path: node.path, attack: target });
    }
    for (const ally of mend) {
      const missing = ally.maxHp - ally.hp;
      if (missing >= 6) consider(missing * 0.85 + tileBonus - exposure, { path: node.path, mend: ally });
    }
    if (!foes.length) {
      const nearest = Math.min(...wardens.map((w) => Math.abs(node.x - w.x) + Math.abs(node.y - w.y)));
      consider(-nearest * 1.6 + tileBonus - exposure * 0.5 + (tileChar(node.x, node.y) === 'B' ? 1 : 0),
        { path: node.path });
    }
  }
  return best || { path: [{ x: unit.x, y: unit.y }] };
}
