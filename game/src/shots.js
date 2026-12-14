// Emberfall Accord — screenshot staging (?shot=cover|enemy|mend|victory).
// Each scene sets up a real mid-battle position through the same engine helpers
// the game uses — reachable tiles, targets and forecasts are computed, not faked —
// so the screenshots are honest renders of play.
import { beginRound, pushLog } from './engine.js';

function place(state, name, x, y, hp = null) {
  const unit = state.units.find((u) => u.name === name);
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}

function activate(state, name) {
  beginRound(state, true);
  const idx = state.queue.findIndex((u) => u.name === name);
  state.queue.forEach((u, i) => { u.acted = i < idx; });
  state.turnIndex = idx;
  state.cursor = { x: state.queue[idx].x, y: state.queue[idx].y };
  return state.queue[idx];
}

function midBattle(state) {
  // Round 2 on the bridge: wardens have pushed to the crossing, husks meet them.
  place(state, 'Maren', 6, 4, 29);
  place(state, 'Sable', 5, 5, 24);
  place(state, 'Ivo', 3, 1, 24);
  place(state, 'Nessa', 3, 5, 21);
  place(state, 'Orin', 3, 7, 23);
  place(state, 'Tam', 4, 3, 26);
  place(state, 'Ghor', 6, 5, 27);
  place(state, 'Vess', 7, 3, 19);
  place(state, 'Kett', 10, 1, 22);
  place(state, 'Mire', 9, 6, 23);
  place(state, 'Durg', 7, 5, 31);
  place(state, 'Liss', 8, 6, 17);
  place(state, 'The Bell Wraith', 8, 4, 41);
  state.round = 2;
  state.log = [];
  pushLog(state, '— Round 2: turn order set by speed —');
  pushLog(state, 'Liss darts in and stings Tam for 4.', 'bad');
  pushLog(state, 'Ivo looses a lantern arrow at Vess for 5.', 'good');
  pushLog(state, 'Maren takes the bridgehead, shield raised.');
}

export function stageShot(name, state, view, helpers) {
  const { reachableTiles, targetsFrom, forecast, toggleDanger } = helpers;
  state.phase = 'move';
  if (name === 'enemy') {
    midBattle(state);
    place(state, 'Maren', 6, 4, 22);
    place(state, 'Ghor', 7, 4, 18);
    place(state, 'Sable', 5, 5, 15);
    const wraith = activate(state, 'The Bell Wraith');
    state.phase = 'anim';
    state.banner = { title: 'HUSKS’ TURN', sub: 'The Bell Wraith tolls — Death Toll splashes beside its target', enemy: true };
    state.bannerUntil = performance.now() + 60000;
    const maren = state.units.find((u) => u.name === 'Maren');
    view.forecast = { attacker: wraith, defender: maren, data: forecast(state, wraith, maren) };
    view.hoverTile = { x: maren.x, y: maren.y };
    toggleDanger();
    state.effects.push(
      { type: 'ring', x: maren.x, y: maren.y, color: '#ff9a3a', born: performance.now() - 180, life: 900, seed: 7 },
      { type: 'sparks', x: 6, y: 5, color: '#ffb08a', born: performance.now() - 120, life: 800, seed: 11 },
    );
    state.floaters.push({ x: 6, y: 5, text: '-6 splash', color: '#ffb08a', big: false, born: performance.now() - 150 });
    pushLog(state, 'The Bell Wraith tolls over the bridge…', 'bad');
    view.hint = ['The Bell Wraith is acting…'];
    return;
  }
  if (name === 'mend') {
    midBattle(state);
    state.round = 4;
    place(state, 'Maren', 4, 5, 11);
    place(state, 'Nessa', 4, 6, 18);
    place(state, 'Ghor', 5, 6, 14);
    place(state, 'Sable', 6, 3, 9);
    place(state, 'Tam', 5, 4, 13);
    state.kills = 2;
    const nessa = activate(state, 'Nessa');
    // killed earlier this round, so their turn-order chips show the ✕
    place(state, 'Vess', 7, 3, 0).dead = true;
    place(state, 'Liss', 8, 6, 0).dead = true;
    state.phase = 'act';
    state.movedFrom = { x: 3, y: 6 };
    view.targets = targetsFrom(state, nessa);
    view.hoverTile = { x: 4, y: 5 };
    state.effects.push(
      { type: 'ring', x: 4, y: 5, color: '#3dffab', born: performance.now() - 200, life: 1000, seed: 3 },
    );
    state.log = [];
    pushLog(state, '— Round 4: turn order set by speed —');
    pushLog(state, 'Sable hooks Vess down — husk routed!', 'good');
    pushLog(state, 'Ghor’s anchor cracks Maren for 7.', 'bad');
    pushLog(state, 'Nessa raises the tide sceptre…');
    return;
  }
  if (name === 'victory') {
    midBattle(state);
    state.round = 5;
    for (const foe of state.units.filter((u) => u.team === 'enemy')) {
      foe.hp = 0; foe.dead = true;
    }
    place(state, 'Orin', 4, 7, 0).dead = true;
    place(state, 'Maren', 6, 4, 19);
    place(state, 'Sable', 7, 4, 16);
    place(state, 'Tam', 6, 3, 22);
    place(state, 'Ivo', 5, 3, 20);
    place(state, 'Nessa', 5, 5, 21);
    state.kills = 7;
    state.losses = 1;
    activate(state, 'Sable');
    state.phase = 'over';
    state.result = 'victory';
    state.log = [];
    pushLog(state, 'Sable’s hooks silence the Bell Wraith!', 'good');
    pushLog(state, 'Victory — the causeway holds!', 'good');
    return;
  }
  // cover: Sable to move, blue reach tiles + path, forecast on the flanked brute
  midBattle(state);
  const sable = activate(state, 'Sable');
  state.phase = 'move';
  view.reach = reachableTiles(state, sable);
  view.targets = targetsFrom(state, sable);
  const ghor = state.units.find((u) => u.name === 'Ghor');
  view.forecast = { attacker: sable, defender: ghor, data: forecast(state, sable, ghor) };
  view.hoverTile = { x: ghor.x, y: ghor.y };
  const flankTile = view.reach.get('7,4');
  if (flankTile) view.path = flankTile.path;
}
