// Emberfall Accord — the controller: input (mouse + keyboard), activation flow
// through the initiative queue, move/attack/mend animation, the husk AI's turns,
// banners, sound triggers and screenshot/autotest staging hooks.
import { BOARD_X, BOARD_Y, CLASSES, TILE } from './config.js';
import {
  activeUnit, alive, beginRound, checkEnd, forecast, freshState, key, planEnemyTurn,
  pushLog, reachableTiles, resolveAttack, resolveMend, shrineTick, targetsFrom,
  threatTiles, unitAt,
} from './engine.js';
import { BUTTONS, VIEW_H, VIEW_W, drawScene, tileFromPoint } from './render.js';
import { setMuted, sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

let state = freshState();
const view = {
  reach: null, targets: null, hoverTile: null, forecast: null,
  hint: [], inspect: null, danger: null, path: null,
};
let busy = false;
let lastTeam = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms / state.speed));
const centerPx = (u) => [BOARD_X + (u.x + 0.5) * TILE, BOARD_Y + (u.y + 0.5) * TILE];

function banner(title, sub, enemy = false) {
  state.banner = { title, sub, enemy };
  state.bannerUntil = performance.now() + 1400 / state.speed;
}

function refreshHints() {
  const unit = activeUnit(state);
  if (!unit || unit.team !== 'player') {
    view.hint = unit ? [`${unit.name} (${CLASSES[unit.cls].title}) is acting…`,
      'Watch the turn-order bar: wardens act when their chip lights up.'] : [];
    return;
  }
  if (state.phase === 'move') {
    view.hint = [
      `${unit.name}'s turn — MOV ${CLASSES[unit.cls].mov}, range ${CLASSES[unit.cls].range.join('–')}.`,
      'Click a blue tile to move (dotted line = path),',
      'a red foe already in range to strike at once,',
      'or press Space to wait here. Hover foes for forecasts.',
    ];
  } else if (state.phase === 'act') {
    const foes = view.targets?.foes.length || 0;
    const mend = view.targets?.mend.length || 0;
    view.hint = [
      foes ? `${foes} foe${foes > 1 ? 's' : ''} in range — hover for the forecast, click to strike.`
        : 'No foe in range from here.',
      mend ? 'A green ally can be mended instead.' : 'Flank with an ally beside the foe for +hit/+damage.',
      'Space = wait · U = undo the move.',
    ];
  }
}

function clearOverlays() {
  view.reach = null; view.targets = null; view.forecast = null; view.path = null;
}

/** Start the next unit's activation, rolling into a new round when the queue ends. */
async function beginActivation() {
  if (state.phase === 'over' || state.phase === 'title') return;
  while (state.turnIndex < state.queue.length && activeUnit(state).dead) state.turnIndex++;
  if (state.turnIndex >= state.queue.length) {
    state.round++;
    beginRound(state);
    banner(`ROUND ${state.round}`, 'Turn order re-set by speed — fastest first');
    sfx.turn();
    await sleep(650);
  }
  const unit = activeUnit(state);
  if (!unit) return;
  state.cursor = { x: unit.x, y: unit.y };
  state.movedFrom = null;
  clearOverlays();
  view.inspect = null;
  const healed = shrineTick(state, unit);
  if (healed) addFloater(unit, `+${healed}`, '#7dffd4');
  if (unit.team !== lastTeam) {
    if (lastTeam !== null) {
      banner(unit.team === 'player' ? 'WARDENS’ TURN' : 'HUSKS’ TURN',
        unit.team === 'player' ? 'Hold the bridge — check forecasts before you strike'
          : 'The rust husks advance…', unit.team === 'enemy');
      if (unit.team === 'enemy') sfx.bell(); else sfx.turn();
      await sleep(600);
    }
    lastTeam = unit.team;
  }
  if (unit.team === 'player') {
    state.phase = 'move';
    view.reach = reachableTiles(state, unit);
    view.targets = targetsFrom(state, unit);
    refreshHints();
    statusEl.textContent = `${unit.name}'s turn. Round ${state.round}.`;
  } else {
    state.phase = 'anim';
    refreshHints();
    await runEnemyActivation(unit);
  }
}

async function finishActivation(unit) {
  unit.acted = true;
  state.turnIndex++;
  clearOverlays();
  const end = checkEnd(state);
  if (end) return endGame(end);
  await sleep(180);
  return beginActivation();
}

function endGame(result) {
  state.phase = 'over';
  state.result = result;
  clearOverlays();
  if (result === 'victory') { sfx.victory(); pushLog(state, 'Victory — the causeway holds!', 'good'); }
  else { sfx.defeat(); pushLog(state, 'Defeat — the bell tolls.', 'bad'); }
  statusEl.textContent = result === 'victory' ? 'Victory.' : 'Defeat.';
}

function addFloater(unit, textValue, color, big = false) {
  state.floaters.push({ x: unit.x, y: unit.y, text: textValue, color, big, born: performance.now() });
}
function addEffect(fx) {
  state.effects.push({ born: performance.now(), life: 620 / state.speed, seed: Math.random() * 1e6, ...fx });
}

/** Slide a unit along its path tile by tile. */
async function animatePath(unit, path) {
  if (!path || path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps);
      await sleep(16);
    }
    unit.x = to.x; unit.y = to.y; unit.px = to.x; unit.py = to.y;
  }
}

/**
 * Play combat events with HP changes applied as each blow lands (the engine has
 * already rolled the dice; we rewind HP first so bars move with the animation).
 */
async function playEvents(events, snapshot) {
  for (const ev of events) {
    if (ev.type === 'strike' || ev.type === 'counter') {
      const { attacker, defender } = ev;
      if (ev.ranged || Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1) {
        const [x0, y0] = centerPx(attacker), [x1, y1] = centerPx(defender);
        addEffect({ type: 'projectile', x0, y0: y0 - 14, x1, y1: y1 - 14,
          color: attacker.cls === 'sage' || attacker.cls === 'wraith' ? '#ff9a3a' : '#ffd98a' });
        if (attacker.cls === 'wraith') sfx.bell(); else sfx.bow();
        await sleep(430);
      } else {
        const dx = Math.sign(defender.x - attacker.x) * 13;
        const dy = Math.sign(defender.y - attacker.y) * 13;
        attacker.lungeX = dx; attacker.lungeY = dy;
        sfx.strike();
        await sleep(170);
        attacker.lungeX = 0; attacker.lungeY = 0;
      }
    } else if (ev.type === 'damage') {
      const u = ev.unit;
      u.hp = Math.max(0, u.hp - ev.amount);
      u.flash = 1;
      state.shake = Math.max(state.shake, ev.amount >= 12 ? 7 : 4);
      addFloater(u, `-${ev.amount}`, u.team === 'enemy' ? '#ffd23a' : '#ff7a5c', ev.amount >= 14);
      addEffect({ type: 'sparks', x: u.x, y: u.y, color: '#ffd98a' });
      if (ev.amount >= 14) sfx.crit();
      await sleep(330);
    } else if (ev.type === 'miss') {
      addFloater(ev.unit, 'MISS', '#bfe9ff');
      sfx.miss();
      await sleep(330);
    } else if (ev.type === 'mend') {
      ev.unit.hp = Math.min(ev.unit.maxHp, ev.unit.hp + ev.amount);
      addFloater(ev.unit, `+${ev.amount}`, '#7dffb0', true);
      addEffect({ type: 'ring', x: ev.unit.x, y: ev.unit.y, color: '#3dffab' });
      sfx.mend();
      await sleep(430);
    } else if (ev.type === 'death') {
      ev.unit.dead = true;
      addFloater(ev.unit, 'FALLEN', '#ff5040', true);
      addEffect({ type: 'ring', x: ev.unit.x, y: ev.unit.y, color: '#ff5040' });
      addEffect({ type: 'sparks', x: ev.unit.x, y: ev.unit.y, color: '#ff8a6a' });
      sfx.death();
      await sleep(480);
    }
  }
  // settle exactly on the engine's outcome
  for (const u of state.units) {
    const snap = snapshot.get(u.id);
    if (snap) { u.hp = snap.hp; u.dead = snap.dead; }
  }
}

function snapshotUnits() {
  return new Map(state.units.map((u) => [u.id, { hp: u.hp, dead: u.dead }]));
}
function rewindUnits(before) {
  for (const u of state.units) {
    const snap = before.get(u.id);
    u.hp = snap.hp; u.dead = snap.dead;
  }
}

async function doAttack(attacker, defender) {
  const before = snapshotUnits();
  const events = resolveAttack(state, attacker, defender);
  const after = snapshotUnits();
  rewindUnits(before);
  await playEvents(events, after);
}

async function doMend(healer, target) {
  const before = snapshotUnits();
  const events = resolveMend(state, healer, target);
  const after = snapshotUnits();
  rewindUnits(before);
  await playEvents(events, after);
}

/** One husk activation: plan with the AI, move, then strike / mend / wait. */
async function runEnemyActivation(unit) {
  busy = true;
  await sleep(420);
  const plan = planEnemyTurn(state, unit);
  await animatePath(unit, plan.path);
  if (plan.attack && !plan.attack.dead) {
    view.forecast = { attacker: unit, defender: plan.attack, data: forecast(state, unit, plan.attack) };
    await sleep(520);
    view.forecast = null;
    await doAttack(unit, plan.attack);
  } else if (plan.mend) {
    await doMend(unit, plan.mend);
  } else {
    pushLog(state, `${unit.name} advances toward the bridge.`);
    await sleep(220);
  }
  busy = false;
  await finishActivation(unit);
}

async function playerMoveTo(node) {
  const unit = activeUnit(state);
  busy = true;
  state.phase = 'anim';
  state.movedFrom = { x: unit.x, y: unit.y };
  clearOverlays();
  await animatePath(unit, node.path);
  busy = false;
  state.phase = 'act';
  view.targets = targetsFrom(state, unit);
  refreshHints();
}

async function playerActOn(target) {
  const unit = activeUnit(state);
  busy = true;
  state.phase = 'anim';
  clearOverlays();
  if (target.team === 'enemy') await doAttack(unit, target);
  else await doMend(unit, target);
  busy = false;
  await finishActivation(unit);
}

async function playerWait() {
  const unit = activeUnit(state);
  if (!unit || unit.team !== 'player' || busy) return;
  pushLog(state, `${unit.name} waits, lantern raised.`);
  sfx.select();
  await finishActivation(unit);
}

function undoMove() {
  const unit = activeUnit(state);
  if (!unit || !state.movedFrom || state.phase !== 'act' || busy) return;
  unit.x = state.movedFrom.x; unit.y = state.movedFrom.y;
  unit.px = unit.x; unit.py = unit.y;
  state.movedFrom = null;
  state.phase = 'move';
  view.reach = reachableTiles(state, unit);
  view.targets = targetsFrom(state, unit);
  refreshHints();
  sfx.select();
}

function toggleDanger() {
  if (view.danger) { view.danger = null; return; }
  const danger = new Set();
  for (const foe of alive(state, 'enemy')) {
    for (const k of threatTiles(state, foe)) danger.add(k);
  }
  view.danger = danger;
  sfx.select();
}

export function startGame() {
  const muted = state.muted;
  state = freshState();
  state.muted = muted;
  state.phase = 'move';
  state.startedAt = performance.now();
  lastTeam = null;
  busy = false;
  view.danger = null;
  pushLog(state, 'The husks are crossing. Hold the causeway!');
  beginActivation();
}

// ---- input -----------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return [
    (event.clientX - rect.left) * (VIEW_W / rect.width),
    (event.clientY - rect.top) * (VIEW_H / rect.height),
  ];
}

function updateHover(tile) {
  view.hoverTile = tile;
  view.forecast = null;
  view.path = null;
  view.inspect = null;
  if (!tile) return;
  state.cursor = { ...tile };
  const hovered = unitAt(state, tile.x, tile.y);
  const unit = activeUnit(state);
  if (hovered && hovered !== unit) view.inspect = hovered;
  if (unit && unit.team === 'player' && (state.phase === 'move' || state.phase === 'act')) {
    if (state.phase === 'move' && view.reach?.has(key(tile.x, tile.y))) {
      view.path = view.reach.get(key(tile.x, tile.y)).path;
    }
    const targets = view.targets || targetsFrom(state, unit);
    if (hovered && targets.foes.includes(hovered)) {
      view.forecast = { attacker: unit, defender: hovered, data: forecast(state, unit, hovered) };
      view.inspect = null;
    }
  }
}

async function clickTile(tile) {
  if (busy || state.help) return;
  if (state.phase === 'title') return startGame();
  if (state.phase === 'over') return startGame();
  const unit = activeUnit(state);
  if (!unit || unit.team !== 'player') return;
  const clicked = unitAt(state, tile.x, tile.y);
  const targets = view.targets || targetsFrom(state, unit);
  if (clicked && (targets.foes.includes(clicked) || targets.mend.includes(clicked))) {
    return playerActOn(clicked);
  }
  if (clicked === unit) return playerWait();
  if (state.phase === 'move' && view.reach?.has(key(tile.x, tile.y))) {
    const node = view.reach.get(key(tile.x, tile.y));
    if (node.x === unit.x && node.y === unit.y) return playerWait();
    return playerMoveTo(node);
  }
  sfx.miss();
}

canvas.addEventListener('mousemove', (event) => {
  const [px, py] = canvasPoint(event);
  updateHover(tileFromPoint(px, py));
});
canvas.addEventListener('mouseleave', () => updateHover(null));
canvas.addEventListener('click', (event) => {
  unlockAudio();
  const [px, py] = canvasPoint(event);
  if (state.help) { state.help = false; return; }
  for (const b of BUTTONS) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === 'wait') playerWait();
      else if (b.id === 'undo') undoMove();
      else if (b.id === 'danger') toggleDanger();
      else if (b.id === 'help') state.help = true;
      else if (b.id === 'sound') { state.muted = !state.muted; setMuted(state.muted); }
      else if (b.id === 'restart') startGame();
      return;
    }
  }
  const tile = tileFromPoint(px, py);
  if (tile) clickTile(tile);
  else if (state.phase === 'title' || state.phase === 'over') startGame();
});
canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  undoMove();
});

window.addEventListener('keydown', (event) => {
  unlockAudio();
  const k = event.key.toLowerCase();
  if (state.help) { state.help = false; return; }
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) { event.preventDefault(); return startGame(); }
  if (state.phase === 'over' && (k === 'r' || k === 'enter')) return startGame();
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (k === 'g') return toggleDanger();
  if (dirs[k]) {
    event.preventDefault();
    const [dx, dy] = dirs[k];
    const tile = {
      x: Math.max(0, Math.min(11, state.cursor.x + dx)),
      y: Math.max(0, Math.min(8, state.cursor.y + dy)),
    };
    updateHover(tile);
  } else if (k === 'enter') clickTile({ ...state.cursor });
  else if (k === ' ') { event.preventDefault(); playerWait(); }
  else if (k === 'u' || k === 'escape') undoMove();
  else if (k === 'h') state.help = true;
  else if (k === 'm') { state.muted = !state.muted; setMuted(state.muted); }
  else if (k === 'r') startGame();
});

// ---- frame loop --------------------------------------------------------------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastFrame);
  lastFrame = now;
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 260);
  state.shake = Math.max(0, state.shake - dt / 28);
  state.effects = state.effects.filter((fx) => now - fx.born < fx.life + 60);
  state.floaters = state.floaters.filter((fl) => now - fl.born < 1150);
  drawScene(ctx, state, view, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- staging: screenshots and the headless autotest -------------------------
const shot = params.get('shot');
if (shot) {
  stageShot(shot, state, view, { reachableTiles, targetsFrom, forecast, toggleDanger });
  refreshHints();
} else if (params.has('autotest')) {
  // Play a full round headlessly: wardens wait, husks take their AI turns,
  // then report through the status line for the test harness to read.
  state.speed = 24;
  startGame();
  (async () => {
    for (let i = 0; i < 400 && state.round < 2 && state.phase !== 'over'; i++) {
      const unit = activeUnit(state);
      if (!busy && unit?.team === 'player' && (state.phase === 'move' || state.phase === 'act')) {
        await playerWait();
      } else {
        await sleep(120);
      }
    }
    const hurt = state.units.filter((u) => u.hp < u.maxHp).map((u) => `${u.name}:${u.hp}`).join(' ');
    statusEl.textContent = `AUTOTEST round=${state.round} phase=${state.phase} ` +
      `wardens=${alive(state, 'player').length} husks=${alive(state, 'enemy').length} hurt=[${hurt}]`;
    document.title = statusEl.textContent;
  })();
}

window.__emberfall = { get state() { return state; }, view, startGame, playerWait };
