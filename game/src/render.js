// Emberfall Accord — all canvas art: the flooded causeway board, distinct unit
// silhouettes per class, move/attack overlays, the initiative turn-order bar,
// unit cards, damage forecasts, log, banners and title/end screens.
import { BOARD_X, BOARD_Y, CLASSES, COLS, ROWS, TERRAIN, TILE } from './config.js';
import { activeUnit, alive, key, tileChar } from './engine.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const PANEL_X = 780;
const PANEL_W = 482;

export const BUTTONS = [
  { id: 'wait', label: 'Wait  [Space]', x: PANEL_X, y: 430, w: 150, h: 42 },
  { id: 'undo', label: 'Undo move  [U]', x: PANEL_X + 158, y: 430, w: 158, h: 42 },
  { id: 'danger', label: 'Danger  [G]', x: PANEL_X + 324, y: 430, w: 158, h: 42 },
  { id: 'help', label: 'How to play  [H]', x: PANEL_X, y: 480, w: 150, h: 38 },
  { id: 'sound', label: 'Sound  [M]', x: PANEL_X + 158, y: 480, w: 158, h: 38 },
  { id: 'restart', label: 'Restart  [R]', x: PANEL_X + 324, y: 480, w: 158, h: 38 },
];

const hash = (x, y, i) => {
  let h = (x * 374761393 + y * 668265263 + i * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = 'rgba(16,24,38,0.92)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function text(ctx, str, x, y, size = 15, color = '#eef3ff', weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
const tileXY = (x, y) => [BOARD_X + x * TILE, BOARD_Y + y * TILE];
const center = (x, y) => [BOARD_X + (x + 0.5) * TILE, BOARD_Y + (y + 0.5) * TILE];

function drawBackground(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#0d1626');
  g.addColorStop(0.55, '#14233a');
  g.addColorStop(1, '#0a101d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 7, 1) * VIEW_W, y = hash(i, 7, 2) * 90;
    ctx.fillStyle = `rgba(255,240,200,${0.25 + 0.5 * Math.abs(Math.sin(time / 900 + i))})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // distant drowned rooftops and lanterns on both banks
  ctx.fillStyle = 'rgba(30,48,74,0.8)';
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 145, h = 26 + hash(i, 3, 4) * 30;
    ctx.beginPath();
    ctx.moveTo(x, 104); ctx.lineTo(x + 34, 104 - h); ctx.lineTo(x + 68, 104);
    ctx.closePath(); ctx.fill();
  }
}

function drawTile(ctx, x, y, time) {
  const [px, py] = tileXY(x, y);
  const ch = tileChar(x, y);
  const checker = (x + y) % 2 === 0;
  const base = {
    '.': checker ? '#3d6b4f' : '#37634a',
    F: checker ? '#2c5741' : '#28503c',
    H: checker ? '#8a7a52' : '#7f6f4a',
    '~': '#173d59',
    R: checker ? '#5d5a55' : '#54514d',
    S: '#3d6b63',
    B: '#7a6a58',
  }[ch];
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // speckles / grass tufts
  for (let i = 0; i < 7; i++) {
    const sx = px + 5 + hash(x, y, i) * (TILE - 10);
    const sy = py + 5 + hash(x, y, i + 20) * (TILE - 10);
    ctx.fillStyle = ch === '~' ? 'rgba(160,220,255,0.25)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(150,215,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 500 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy - 5, px + TILE - 6, wy);
      ctx.stroke();
    }
  } else if (ch === 'F') {
    for (const [ox, oy, s] of [[18, 40, 1], [42, 34, 0.8], [30, 50, 0.65]]) {
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(px + ox - 2, py + oy, 4, 12 * s);
      ctx.fillStyle = '#1e4630';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 30 * s);
      ctx.lineTo(px + ox - 14 * s, py + oy + 2);
      ctx.lineTo(px + ox + 14 * s, py + oy + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2c6b45';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 22 * s);
      ctx.lineTo(px + ox - 10 * s, py + oy);
      ctx.lineTo(px + ox + 10 * s, py + oy);
      ctx.closePath(); ctx.fill();
    }
    // a hanging lantern in every wood
    const lx = px + 48, ly = py + 16 + Math.sin(time / 600 + x * 2 + y) * 1.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.moveTo(lx, py + 2); ctx.lineTo(lx, ly - 5); ctx.stroke();
    ctx.fillStyle = '#ffca6a';
    ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,90,0.25)';
    ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(70,55,30,0.7)';
    ctx.lineWidth = 2.5;
    for (const r of [22, 15, 8]) {
      ctx.beginPath();
      ctx.ellipse(px + TILE / 2, py + TILE / 2 + 6, r, r * 0.55, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    text(ctx, '▲', px + TILE / 2, py + 24, 15, '#ffe9a8', 700, 'center');
  } else if (ch === 'R') {
    ctx.fillStyle = '#8d8880';
    ctx.fillRect(px + 10, py + 18, 9, 34);
    ctx.fillRect(px + 42, py + 10, 9, 42);
    ctx.fillStyle = '#a39d94';
    ctx.fillRect(px + 7, py + 13, 15, 7);
    ctx.fillRect(px + 39, py + 5, 15, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 24, py + 44, 16, 8);
    ctx.fillRect(px + 14, py + 52, 10, 6);
  } else if (ch === 'S') {
    const [cx, cy] = center(x, y);
    ctx.strokeStyle = 'rgba(140,255,225,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#9ff5dd';
    text(ctx, '✚', cx, cy + 6, 18, '#9ff5dd', 700, 'center');
    ctx.fillStyle = 'rgba(120,255,220,0.18)';
    ctx.beginPath(); ctx.arc(cx, cy, 24 + Math.sin(time / 400) * 2, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 'B') {
    ctx.fillStyle = '#8d7a62';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 2, py + 4 + i * 15, TILE - 4, 11);
    ctx.fillStyle = '#6b5a45';
    ctx.fillRect(px, py, TILE, 5);
    ctx.fillRect(px, py + TILE - 5, TILE, 5);
    ctx.fillStyle = '#ffca6a';
    ctx.beginPath(); ctx.arc(px + 8, py + 8, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + TILE - 8, py + TILE - 8, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(8,14,24,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

/** One unit, drawn as a distinct silhouette per class (cloak, weapon, headgear). */
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1, time = 0) {
  const c = CLASSES[unit.cls];
  const s = scale * (unit.cls === 'wraith' ? 1.22 : unit.cls === 'brute' ? 1.12 : 1);
  const bob = Math.sin(time / 450 + unit.bob) * 1.6 * s;
  const flash = unit.flash > 0;
  const cloak = flash ? '#ffffff' : c.cloak;
  const trim = flash ? '#ffe9a8' : c.trim;
  ctx.save();
  ctx.translate(cx + (unit.lungeX || 0), cy + bob + (unit.lungeY || 0));
  ctx.scale(s, s);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 22, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  // cloak body
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-13, 21);
  ctx.quadraticCurveTo(-15, -4, -7, -13);
  ctx.lineTo(7, -13);
  ctx.quadraticCurveTo(15, -4, 13, 21);
  ctx.quadraticCurveTo(0, 16, -13, 21);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.6; ctx.stroke();
  // sash
  ctx.strokeStyle = trim; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(9, 12); ctx.stroke();
  // head + hood/helm
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(0, -17, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cloak;
  ctx.beginPath(); ctx.arc(0, -19, 8.6, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (unit.cls === 'warden' || unit.cls === 'brute') {
    ctx.fillStyle = trim;
    ctx.fillRect(-2, -30, 4, 8);
    ctx.beginPath(); ctx.moveTo(-9, -24); ctx.lineTo(-15, -31); ctx.lineTo(-6, -27); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -24); ctx.lineTo(15, -31); ctx.lineTo(6, -27); ctx.closePath(); ctx.fill();
  }
  if (unit.cls === 'wraith') {
    // the drowned bell worn as a crown
    ctx.fillStyle = '#c9a227';
    ctx.beginPath();
    ctx.moveTo(-8, -22); ctx.quadraticCurveTo(0, -40, 8, -22); ctx.lineTo(11, -18); ctx.lineTo(-11, -18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.arc(0, -15, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // eyes
  ctx.fillStyle = unit.team === 'enemy' ? '#ff5a3c' : '#20303f';
  ctx.fillRect(-4.4, -18, 2.6, 2.6);
  ctx.fillRect(1.8, -18, 2.6, 2.6);
  // weapons — the silhouette that names the class at a glance
  ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const steel = '#cfd8e3', wood = '#7a5a3a';
  switch (unit.cls) {
    case 'warden': // tower shield + maul
      ctx.fillStyle = '#274b5e';
      rr(ctx, -24, -10, 15, 30, 5); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, '✦', -16.5, 10, 14, trim, 700, 'center');
      ctx.strokeStyle = wood; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, 8); ctx.lineTo(21, -12); ctx.stroke();
      ctx.fillStyle = steel; ctx.fillRect(15, -19, 12, 9);
      break;
    case 'archer': case 'rustarcher': // bow with a lantern arrow
      ctx.strokeStyle = wood; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(16, -2, 17, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(22.5, -16.5); ctx.lineTo(10, -2); ctx.lineTo(22.5, 12.5); ctx.stroke();
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(27, -2); ctx.stroke();
      ctx.fillStyle = '#ffca6a';
      ctx.beginPath(); ctx.arc(27, -2, 3.6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'tidecaller': case 'acolyte': // staff with a glowing orb
      ctx.strokeStyle = wood; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(15, 20); ctx.lineTo(19, -18); ctx.stroke();
      ctx.fillStyle = unit.cls === 'tidecaller' ? '#7ad9ff' : '#c9a0ff';
      ctx.beginPath(); ctx.arc(19.5, -23, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(160,230,255,0.3)';
      ctx.beginPath(); ctx.arc(19.5, -23, 11, 0, Math.PI * 2); ctx.fill();
      break;
    case 'skirmisher': case 'stinger': // paired hooks / sting blades
      ctx.strokeStyle = steel; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, 6); ctx.quadraticCurveTo(-24, -2, -20, -14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(13, 6); ctx.quadraticCurveTo(24, -2, 20, -14); ctx.stroke();
      break;
    case 'sage': // ember censer on a chain
      ctx.strokeStyle = '#9a8a6a'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(23, 8); ctx.stroke();
      ctx.fillStyle = '#ff8c3a';
      ctx.beginPath(); ctx.arc(24, 13, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23a';
      ctx.beginPath(); ctx.arc(24, 13, 3.6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'pikeman': // long pike
      ctx.strokeStyle = wood; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(14, 22); ctx.lineTo(20, -30); ctx.stroke();
      ctx.fillStyle = steel;
      ctx.beginPath(); ctx.moveTo(20, -40); ctx.lineTo(15.5, -28); ctx.lineTo(24.5, -28); ctx.closePath(); ctx.fill();
      break;
    case 'brute': // rusted anchor
      ctx.strokeStyle = '#6e4a3a'; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(14, -16); ctx.lineTo(20, 16); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, 12, 11, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(25, -8); ctx.stroke();
      break;
    case 'wraith': // bell mace
      ctx.strokeStyle = wood; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, 10); ctx.lineTo(22, -10); ctx.stroke();
      ctx.fillStyle = '#c9a227';
      ctx.beginPath();
      ctx.moveTo(16, -10); ctx.quadraticCurveTo(23, -24, 30, -10); ctx.lineTo(33, -5); ctx.lineTo(13, -5);
      ctx.closePath(); ctx.fill();
      break;
    default: break;
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit, time) {
  const [cx, cy] = center(unit.px, unit.py);
  const active = activeUnit(state) === unit && state.phase !== 'title' && state.phase !== 'over';
  // team ring
  ctx.strokeStyle = unit.team === 'player' ? '#37e0c8' : '#ff6a4d';
  ctx.lineWidth = active ? 4 : 2.4;
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 21, 8, 0, 0, Math.PI * 2); ctx.stroke();
  if (active) {
    const pulse = 26 + Math.sin(time / 220) * 3;
    ctx.strokeStyle = 'rgba(255,217,138,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 23, pulse, 10, 0, 0, Math.PI * 2); ctx.stroke();
    text(ctx, '▼', cx, cy - 44 + Math.sin(time / 250) * 3, 17, '#ffd98a', 800, 'center');
  }
  ctx.save();
  if (unit.acted && state.phase !== 'title') ctx.globalAlpha = 0.62;
  drawUnitFigure(ctx, unit, cx, cy + 2, 1, time);
  ctx.restore();
  if (unit.acted && state.phase !== 'title') text(ctx, '✓', cx + 20, cy - 26, 15, '#bfe9ff', 800, 'center');
  // health bar with numbers
  const bw = 46, bx = cx - bw / 2, by = cy + 28;
  ctx.fillStyle = 'rgba(5,10,18,0.85)';
  rr(ctx, bx - 1.5, by - 1.5, bw + 3, 11, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.55 ? '#4ade80' : frac > 0.28 ? '#fbbf24' : '#f87171';
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 8, 3); ctx.fill(); }
  text(ctx, `${unit.hp}`, cx, by + 7.5, 10.5, '#ffffff', 800, 'center');
  // class glyph badge
  ctx.fillStyle = unit.team === 'player' ? '#0e4d46' : '#5e2418';
  ctx.beginPath(); ctx.arc(cx - 22, cy - 28, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
  text(ctx, CLASSES[unit.cls].glyph, cx - 22, cy - 24.5, 11, '#ffffff', 800, 'center');
  if (unit.cls === 'wraith') text(ctx, 'THE BELL WRAITH', cx, cy - 52, 12.5, '#ffe27a', 800, 'center');
}

function drawOverlays(ctx, state, view, time) {
  const active = activeUnit(state);
  if (view.danger) {
    ctx.fillStyle = 'rgba(255,60,60,0.24)';
    for (const k of view.danger) {
      const [x, y] = k.split(',').map(Number);
      const [px, py] = tileXY(x, y);
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  if (view.reach && active && active.team === 'player' && state.phase === 'move') {
    for (const node of view.reach.values()) {
      if (node.x === active.x && node.y === active.y) continue;
      const [px, py] = tileXY(node.x, node.y);
      ctx.fillStyle = 'rgba(64,170,255,0.34)';
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(150,215,255,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // attack / mend target markers
  if (view.targets && state.phase === 'act') {
    for (const foe of view.targets.foes) {
      const [px, py] = tileXY(foe.x, foe.y);
      ctx.fillStyle = `rgba(255,64,48,${0.3 + Math.sin(time / 200) * 0.1})`;
      rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8); ctx.fill();
      ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 2.6; ctx.stroke();
      text(ctx, '⚔', px + TILE - 13, py + 19, 17, '#ffffff', 800, 'center');
    }
    for (const ally of view.targets.mend) {
      const [px, py] = tileXY(ally.x, ally.y);
      ctx.fillStyle = 'rgba(64,255,170,0.3)';
      rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8); ctx.fill();
      ctx.strokeStyle = '#3dffab'; ctx.lineWidth = 2.6; ctx.stroke();
      text(ctx, '✚', px + TILE - 13, py + 19, 17, '#eafff4', 800, 'center');
    }
  }
  // path preview to the hovered tile
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const [cx, cy] = center(p.x, p.y);
      if (i === 0) ctx.moveTo(cx, cy + 18); else ctx.lineTo(cx, cy + 18);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // hover / keyboard cursor
  const cursor = view.hoverTile || state.cursor;
  if (cursor && state.phase !== 'title') {
    const [px, py] = tileXY(cursor.x, cursor.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    const L = 14;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + dx * L, py + oy);
      ctx.lineTo(px + ox, py + oy);
      ctx.lineTo(px + ox, py + oy + dy * L);
      ctx.stroke();
    }
  }
}

function drawTurnOrder(ctx, state, time) {
  text(ctx, '⚜ EMBERFALL ACCORD', 18, 30, 24, '#ffd98a', 800);
  text(ctx, '· the drowned causeway', 310, 30, 15, '#9fb6d8', 600);
  const foes = alive(state, 'enemy').length, friends = alive(state, 'player').length;
  text(ctx, `ROUND ${state.round}    Wardens ${friends}/6   ·   Husks ${foes}/7   ·   Objective: rout every husk`,
    1262, 30, 16.5, '#eef3ff', 700, 'right');
  text(ctx, 'TURN ORDER ▸', 18, 58, 13, '#9fb6d8', 800);
  const chipW = 84, gap = 3, x0 = 112, y0 = 40;
  state.queue.forEach((unit, i) => {
    const x = x0 + i * (chipW + gap);
    if (x + chipW > 1264) return;
    const isActive = i === state.turnIndex && state.phase !== 'title' && state.phase !== 'over';
    rr(ctx, x, y0, chipW, 56, 9);
    ctx.fillStyle = unit.dead ? 'rgba(40,44,54,0.85)'
      : unit.team === 'player' ? 'rgba(14,77,70,0.92)' : 'rgba(94,36,24,0.92)';
    ctx.fill();
    ctx.strokeStyle = isActive ? '#ffd98a' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = isActive ? 3 : 1.2;
    ctx.stroke();
    if (unit.dead || unit.acted) { ctx.fillStyle = 'rgba(5,8,14,0.45)'; rr(ctx, x, y0, chipW, 56, 9); ctx.fill(); }
    ctx.save();
    ctx.beginPath(); rr(ctx, x, y0, chipW, 56, 9); ctx.clip();
    drawUnitFigure(ctx, unit, x + 17, y0 + 34, 0.58, time);
    ctx.restore();
    const name = unit.name === 'The Bell Wraith' ? 'Bell Wraith' : unit.name;
    text(ctx, name, x + 34, y0 + 21, 12, unit.dead ? '#8a93a5' : '#ffffff', 800);
    text(ctx, `${CLASSES[unit.cls].title.split(' ').pop()} ${CLASSES[unit.cls].spd}`,
      x + 32, y0 + 37, 10, '#c8d6ee', 600);
    // mini hp
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 34, y0 + 43, 42, 6);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.4 ? '#4ade80' : '#f87171';
    ctx.fillRect(x + 34, y0 + 43, 42 * Math.max(0, unit.hp / unit.maxHp), 6);
    if (isActive) text(ctx, '▶', x + chipW - 9, y0 + 16, 12, '#ffd98a', 800, 'center');
    if (unit.dead) text(ctx, '✕', x + chipW / 2, y0 + 38, 26, '#ff8a7a', 800, 'center');
  });
}

function statLine(ctx, label, value, x, y) {
  text(ctx, label, x, y, 13, '#9fb6d8', 700);
  text(ctx, value, x + 52, y, 15, '#ffffff', 800);
}

function drawActiveCard(ctx, state, view, time) {
  const unit = view.inspect || activeUnit(state);
  panel(ctx, PANEL_X, 108, PANEL_W, 158);
  if (!unit) return;
  const c = CLASSES[unit.cls];
  const isActive = unit === activeUnit(state);
  text(ctx, isActive ? (unit.team === 'player' ? '▶ YOUR MOVE' : '▶ ENEMY TURN') : 'INSPECTING',
    PANEL_X + 16, 134, 14, unit.team === 'player' ? '#37e0c8' : '#ff8a6a', 800);
  text(ctx, `${unit.name}`, PANEL_X + 118, 136, 23, '#ffffff', 800);
  text(ctx, `${c.title} · ${c.weapon}`, PANEL_X + 118, 158, 14.5, '#c8d6ee', 600);
  // portrait medallion
  ctx.fillStyle = unit.team === 'player' ? '#0e3a44' : '#44202a';
  ctx.beginPath(); ctx.arc(PANEL_X + 56, 182, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.team === 'player' ? '#37e0c8' : '#ff6a4d'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(PANEL_X + 56, 182, 42, 0, Math.PI * 2); ctx.clip();
  drawUnitFigure(ctx, unit, PANEL_X + 56, 196, 1.35, time);
  ctx.restore();
  // hp bar
  const bx = PANEL_X + 118, bw = 330;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, bx, 168, bw, 17, 5); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.55 ? '#4ade80' : frac > 0.28 ? '#fbbf24' : '#f87171';
  if (frac > 0) { rr(ctx, bx, 168, bw * frac, 17, 5); ctx.fill(); }
  text(ctx, `HP ${unit.hp} / ${unit.maxHp}`, bx + bw / 2, 181, 13.5, '#08111e', 800, 'center');
  statLine(ctx, 'ATK', `${c.atk}`, bx, 210);
  statLine(ctx, 'DEF', `${c.def}`, bx + 92, 210);
  statLine(ctx, 'MOV', `${c.mov}`, bx + 184, 210);
  statLine(ctx, 'RNG', c.range[0] === c.range[1] ? `${c.range[0]}` : `${c.range[0]}–${c.range[1]}`,
    bx + 276, 210);
  text(ctx, `SPD ${c.spd} (turn order)`, bx, 232, 13, '#9fb6d8', 700);
  const t = TERRAIN[tileChar(unit.x, unit.y)];
  text(ctx, `on ${t.name}`, PANEL_X + PANEL_W - 16, 232, 13, '#7ad9ff', 700, 'right');
  wrapText(ctx, c.ability, PANEL_X + 16, 254, PANEL_W - 32, 13.5, '#ffe9a8');
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, ly, size, color, 600);
      line = ''; ly += size + 4;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, ly, size, color, 600);
  return ly;
}

function drawForecast(ctx, state, view) {
  panel(ctx, PANEL_X, 274, PANEL_W, 148);
  const f = view.forecast;
  const active = activeUnit(state);
  if (f && active) {
    const { attacker, defender, data } = f;
    text(ctx, '⚔ DAMAGE FORECAST', PANEL_X + 16, 300, 15, '#ffd98a', 800);
    text(ctx, `${attacker.name} → ${defender.name}`, PANEL_X + 200, 300, 16, '#ffffff', 800);
    text(ctx, `${data.dmg}`, PANEL_X + 52, 356, 44, data.lethal ? '#ff5040' : '#ffffff', 800, 'center');
    text(ctx, data.lethal ? 'damage — LETHAL!' : 'damage', PANEL_X + 52, 378, 13, '#c8d6ee', 700, 'center');
    text(ctx, `Hit ${data.hit}%`, PANEL_X + 128, 332, 19, '#7ad9ff', 800);
    text(ctx, `Crit ${data.crit}% (×1.5)`, PANEL_X + 128, 358, 15.5, '#ffe27a', 700);
    text(ctx, `${defender.name} HP ${defender.hp} → ${Math.max(0, defender.hp - data.dmg)}`,
      PANEL_X + 128, 384, 15.5, '#ffffff', 700);
    if (data.splash.length) {
      text(ctx, `Splash: ${data.splash.map((u) => u.name).join(', ')} take ${Math.max(1, Math.round(data.dmg / 2))}`,
        PANEL_X + 128, 406, 13.5, '#ffb08a', 700);
    }
    let ry = 332;
    for (const reason of data.reasons.slice(0, 3)) {
      wrapText(ctx, '· ' + reason, PANEL_X + 300, ry, 168, 12.5, '#9fb6d8');
      ry += 30;
    }
    if (data.counter) {
      text(ctx, `Counter: ${data.counter.dmg} dmg at ${data.counter.hit}%`,
        PANEL_X + 300, 406, 13.5, '#ff8a6a', 800);
    } else if (!data.lethal) {
      text(ctx, 'No counterattack', PANEL_X + 300, 406, 13.5, '#8fe3b0', 700);
    }
    return;
  }
  // no forecast: show what to do next, plus the hovered tile's terrain
  text(ctx, 'ORDERS', PANEL_X + 16, 300, 15, '#ffd98a', 800);
  const lines = view.hint || [];
  lines.forEach((line, i) => text(ctx, line, PANEL_X + 16, 328 + i * 23, 15.5, '#eef3ff', 600));
  if (view.hoverTile) {
    const t = TERRAIN[tileChar(view.hoverTile.x, view.hoverTile.y)];
    text(ctx, `Tile: ${t.name}`, PANEL_X + 16, 392, 14.5, '#7ad9ff', 800);
    wrapText(ctx, t.note, PANEL_X + 16, 412, PANEL_W - 32, 13.5, '#c8d6ee');
  }
}

function drawButtonsAndLog(ctx, state, view) {
  for (const b of BUTTONS) {
    const disabled = (b.id === 'wait' && !(activeUnit(state)?.team === 'player' && (state.phase === 'move' || state.phase === 'act')))
      || (b.id === 'undo' && !state.movedFrom);
    const on = (b.id === 'danger' && view.danger) || (b.id === 'sound' && !state.muted);
    rr(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fillStyle = disabled ? 'rgba(40,50,68,0.7)' : on ? 'rgba(20,90,80,0.95)' : 'rgba(28,44,68,0.95)';
    ctx.fill();
    ctx.strokeStyle = disabled ? 'rgba(255,255,255,0.12)' : 'rgba(255,217,138,0.5)';
    ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 5.5, 14.5,
      disabled ? '#7286a3' : '#ffffff', 700, 'center');
  }
  panel(ctx, PANEL_X, 526, PANEL_W, 140, 'rgba(10,17,29,0.92)');
  text(ctx, 'BATTLE LOG', PANEL_X + 16, 550, 13.5, '#9fb6d8', 800);
  const entries = state.log.slice(-5);
  entries.forEach((entry, i) => {
    const color = entry.tone === 'good' ? '#8fe3b0' : entry.tone === 'bad' ? '#ff9a86' : '#dbe7fa';
    text(ctx, entry.text.length > 64 ? entry.text.slice(0, 63) + '…' : entry.text,
      PANEL_X + 16, 574 + i * 19, 13.5, color, 600);
  });
  // terrain legend strip under the board
  text(ctx, 'TERRAIN   🌲 wood: +20 cover, cost 2    ▲ high bank: +10 hit / +2 dmg / bow +1 range    🏛 ruin: +20 cover, +2 def    ✚ shrine: mend 5    🌊 flood: impassable',
    18, 692, 13.5, '#9fb6d8', 600);
  text(ctx, 'Click a blue tile to move · red foe to attack · green ally to mend · Arrows/WASD + Enter also play · G danger zone',
    18, 712, 13.5, '#7286a3', 600);
}

function drawEffects(ctx, state, time) {
  for (const fx of state.effects) {
    const age = (time - fx.born) / fx.life;
    if (age < 0 || age > 1) continue;
    if (fx.type === 'ring') {
      const [cx, cy] = center(fx.x, fx.y);
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = 1 - age;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, 8 + age * 44, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fx.type === 'projectile') {
      const t = age;
      const x = fx.x0 + (fx.x1 - fx.x0) * t;
      const y = fx.y0 + (fx.y1 - fx.y0) * t - Math.sin(t * Math.PI) * 46;
      ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,100,0.4)';
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    } else if (fx.type === 'sparks') {
      const [cx, cy] = center(fx.x, fx.y);
      for (let i = 0; i < 10; i++) {
        const ang = hash(fx.seed, i, 3) * Math.PI * 2;
        const d = age * (26 + hash(fx.seed, i, 4) * 30);
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = 1 - age;
        ctx.fillRect(cx + Math.cos(ang) * d - 2, cy + Math.sin(ang) * d - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
    }
  }
  for (const fl of state.floaters) {
    const age = (time - fl.born) / 1100;
    if (age < 0 || age > 1) continue;
    const [cx, cy] = center(fl.x, fl.y);
    ctx.globalAlpha = 1 - age * age;
    text(ctx, fl.text, cx, cy - 34 - age * 34, fl.big ? 27 : 21, fl.color, 800, 'center');
    ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx, state, time) {
  if (!state.banner || time > state.bannerUntil) return;
  const remain = state.bannerUntil - time;
  const alpha = remain > 1400 ? 1 : Math.min(1, remain / 350);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const bx = BOARD_X + (COLS * TILE) / 2;
  panel(ctx, bx - 235, 368, 470, 68, state.banner.enemy ? 'rgba(70,22,16,0.94)' : 'rgba(10,52,48,0.94)');
  text(ctx, state.banner.title, bx, 400, 28, '#ffffff', 800, 'center');
  if (state.banner.sub) text(ctx, state.banner.sub, bx, 423, 14, '#ffe9a8', 700, 'center');
  ctx.restore();
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(6,11,20,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 96, 700, 520, 'rgba(13,22,38,0.97)');
  text(ctx, '⚜ EMBERFALL ACCORD ⚜', 640, 168, 46, '#ffd98a', 800, 'center');
  text(ctx, 'A turn-based tactics stand on the drowned causeway', 640, 202, 19, '#c8d6ee', 600, 'center');
  // the two forces face off in the medallion row
  const heroes = state.units.filter((u) => u.team === 'player');
  const foes = state.units.filter((u) => u.team === 'enemy');
  heroes.forEach((u, i) => drawUnitFigure(ctx, u, 400 + i * 52, 262, 1.05, time));
  text(ctx, 'VS', 640, 272, 26, '#ff8a6a', 800, 'center');
  foes.forEach((u, i) => drawUnitFigure(ctx, u, 700 + i * 44, 262, 1.0, time));
  const lines = [
    'Six Lantern Wardens hold the west bank. Seven Rust Husks —',
    'and the Bell Wraith — are crossing the only bridge. Rout them all.',
    '',
    'Units act in SPEED order (see the turn-order bar). On your turn:',
    'click a blue tile to move, then a red foe to attack (check the',
    'damage forecast first) or a green ally to mend. Terrain matters:',
    'woods and ruins give cover, high banks extend bows, shrines mend,',
    'and flanking a foe with an ally makes every blow land harder.',
    '',
    'Mouse or Arrows/WASD + Enter · Space wait · U undo · G danger',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 330 + i * 24, 16.5, '#eef3ff', 600, 'center'));
  const pulse = 0.75 + Math.sin(time / 300) * 0.25;
  rr(ctx, 490, 540, 300, 52, 12);
  ctx.fillStyle = `rgba(20,120,105,${pulse})`;
  ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '▶  BEGIN THE STAND', 640, 574, 21, '#ffffff', 800, 'center');
}

function drawEnd(ctx, state, time) {
  const win = state.result === 'victory';
  ctx.fillStyle = win ? 'rgba(8,26,22,0.78)' : 'rgba(30,8,8,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 130, 600, 450, 'rgba(13,22,38,0.97)');
  text(ctx, win ? '⚜ THE CAUSEWAY HOLDS ⚜' : 'THE BELL TOLLS FOR YOU', 640, 212,
    win ? 40 : 36, win ? '#ffd98a' : '#ff8a6a', 800, 'center');
  text(ctx, win
    ? 'Every husk is broken on the stones. The lanterns still burn.'
    : 'The wardens fall, and the flood takes the bridge.',
    640, 248, 17, '#c8d6ee', 600, 'center');
  const survivors = alive(state, 'player');
  survivors.forEach((u, i) =>
    drawUnitFigure(ctx, u, 640 + (i - (survivors.length - 1) / 2) * 64, 322, 1.15, time));
  const rank = !win ? '—' : state.losses === 0 && state.round <= 6 ? 'S — Flawless Accord'
    : state.losses <= 1 ? 'A — Lanterns Unbowed' : state.losses <= 3 ? 'B — A Costly Stand' : 'C — Barely Holding';
  const rows = [
    ['Rounds fought', `${state.round}`],
    ['Husks routed', `${state.kills} / 7`],
    ['Wardens standing', `${survivors.length} / 6`],
    ['Wardens fallen', `${state.losses}`],
    ['Commander rank', rank],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 440, 392 + i * 30, 17, '#9fb6d8', 700);
    text(ctx, value, 845, 392 + i * 30, 17, '#ffffff', 800, 'right');
  });
  rr(ctx, 490, 548, 300, 48, 12);
  ctx.fillStyle = 'rgba(20,120,105,0.95)'; ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '↻  PLAY AGAIN  [R]', 640, 579, 20, '#ffffff', 800, 'center');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(6,11,20,0.8)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 240, 70, 800, 580, 'rgba(13,22,38,0.98)');
  text(ctx, 'HOW TO PLAY — EMBERFALL ACCORD', 640, 122, 28, '#ffd98a', 800, 'center');
  const lines = [
    ['Goal', 'Rout all 7 Rust Husks (the Bell Wraith included) before your 6 wardens fall.'],
    ['Turn order', 'Every round, all units act once, fastest first — the bar at the top.'],
    ['Your turn', 'Blue tiles are where the active warden can move (terrain costs apply).'],
    ['', 'Click one to move, then click a red foe to attack or a green ally to mend.'],
    ['', 'Space waits in place; U undoes a move before you act.'],
    ['Forecast', 'Hover a red foe: damage, hit %, crit, splash and the counterattack,'],
    ['', 'with every reason listed (cover, high bank, flank, Shieldwall).'],
    ['Flanking', 'Attack a foe an ally stands beside: +10 hit, +2 damage (doubled for'],
    ['', 'Sable the Skirmisher). Position is a weapon.'],
    ['Terrain', 'Wood/ruin +20 cover · high bank +10 hit, +2 dmg, bows +1 range ·'],
    ['', 'shrine mends 5 HP · floodwater is impassable · bridge is the crossing.'],
    ['Classes', 'Warden shields allies · Archer snipes 2–3 · Tidecaller mends ·'],
    ['', 'Skirmisher flanks · Ember Sage splashes · Pikeman reaches 2 tiles.'],
    ['Danger', 'Press G to see every tile the husks can threaten next turn.'],
    ['Keys', 'Arrows/WASD move the cursor, Enter confirms, H help, M sound, R restart.'],
  ];
  lines.forEach(([label, line], i) => {
    if (label) text(ctx, label, 300, 168 + i * 30, 16, '#7ad9ff', 800);
    text(ctx, line, 430, 168 + i * 30, 16, '#eef3ff', 600);
  });
  text(ctx, 'Click anywhere or press H to return to the battle', 640, 622, 15, '#9fb6d8', 700, 'center');
}

/** Draw one full frame. `view` carries overlays computed by the controller. */
export function drawScene(ctx, state, view, time) {
  drawBackground(ctx, time);
  // board frame
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  ctx.fillStyle = '#0b1524'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, time);
  drawOverlays(ctx, state, view, time);
  const sorted = alive(state).slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnitOnBoard(ctx, state, unit, time);
  drawEffects(ctx, state, time);
  ctx.restore();
  drawTurnOrder(ctx, state, time);
  drawActiveCard(ctx, state, view, time);
  drawForecast(ctx, state, view);
  drawButtonsAndLog(ctx, state, view);
  drawBanner(ctx, state, time);
  if (state.phase === 'title') drawTitle(ctx, state, time);
  if (state.phase === 'over') drawEnd(ctx, state, time);
  if (state.help) drawHelp(ctx);
}

export const tileFromPoint = (px, py) => {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && x < COLS && y >= 0 && y < ROWS ? { x, y } : null;
};
export { key as tileKey };
