// Emberfall Accord — static data: the causeway map, terrain rules and every unit class.
// The Lantern Wardens hold the west bank of a drowned causeway; the Rust Husks and their
// Bell Wraith are crossing from the east. Rout the whole enemy force before they rout you.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 62;
export const BOARD_X = 18;
export const BOARD_Y = 108;

// . causeway grass   F lantern-pine wood   H high bank   ~ floodwater (impassable)
// R broken ruin      S tide shrine         B stone bridge over the flood
export const MAP = [
  '..F..~~..F..',
  '.H.R.~~.R.H.',
  '..F..~~..F..',
  '.R...~~...R.',
  '..F..BB..F..',
  '.H...BB...H.',
  '..F..~~..F..',
  '.R.H.~~.H.R.',
  '..S..~~..S..',
];

export const TERRAIN = {
  '.': { name: 'Causeway grass', cost: 1, cover: 0, note: 'Open ground. No cover.' },
  F: { name: 'Lantern-pine wood', cost: 2, cover: 20, note: 'Move cost 2. +20 cover: attackers lose 20 hit.' },
  H: { name: 'High bank', cost: 2, cover: 0, note: 'Move cost 2. +10 hit, +2 damage, +1 range for bows.' },
  '~': { name: 'Floodwater', cost: 99, cover: 0, note: 'Impassable. The river takes the careless.' },
  R: { name: 'Broken ruin', cost: 2, cover: 20, note: 'Move cost 2. +20 cover and +2 defence.' },
  S: { name: 'Tide shrine', cost: 1, cover: 10, note: 'Start a turn here to mend 5 HP. +10 cover.' },
  B: { name: 'Stone bridge', cost: 1, cover: 0, note: 'The only dry crossing. Hold it or lose it.' },
};

// range: [min, max] in Manhattan tiles. spd sets the turn order (fastest acts first).
export const CLASSES = {
  warden: {
    title: 'Warden', glyph: 'W', hp: 36, atk: 11, def: 5, mov: 4, spd: 5, range: [1, 1],
    weapon: 'ember maul', cloak: '#2e7f86', trim: '#ffd98a',
    ability: 'Shieldwall — adjacent allies take 3 less damage.',
  },
  archer: {
    title: 'Lantern Archer', glyph: 'A', hp: 24, atk: 11, def: 2, mov: 4, spd: 8, range: [2, 3],
    weapon: 'lantern bow', cloak: '#3f9e63', trim: '#ffe9a8',
    ability: 'High perch — bows reach 1 tile farther from a high bank.',
  },
  tidecaller: {
    title: 'Tidecaller', glyph: 'T', hp: 25, atk: 9, def: 2, mov: 4, spd: 7, range: [1, 2],
    weapon: 'tide sceptre', cloak: '#3a6fd8', trim: '#bfe9ff',
    ability: 'Mend — click a wounded ally in range to restore 13 HP.',
  },
  skirmisher: {
    title: 'Skirmisher', glyph: 'K', hp: 27, atk: 10, def: 3, mov: 6, spd: 10, range: [1, 1],
    weapon: 'paired hooks', cloak: '#8a5fd0', trim: '#ffd2f2',
    ability: 'Flanker — flank bonuses are doubled (+20 hit, +4 damage).',
  },
  sage: {
    title: 'Ember Sage', glyph: 'E', hp: 23, atk: 12, def: 1, mov: 4, spd: 6, range: [1, 2],
    weapon: 'ember censer', cloak: '#d97b2f', trim: '#fff0b0',
    ability: 'Ember Nova — the blast splashes half damage onto enemies beside the target.',
  },
  pikeman: {
    title: 'Pikeman', glyph: 'P', hp: 30, atk: 10, def: 4, mov: 4, spd: 6, range: [1, 2],
    weapon: 'causeway pike', cloak: '#5b8c5a', trim: '#e8ffd0',
    ability: 'Reach — strikes at 2 tiles and counters from 2 tiles.',
  },
  brute: {
    title: 'Husk Brute', glyph: 'B', hp: 34, atk: 12, def: 4, mov: 4, spd: 4, range: [1, 1],
    weapon: 'rusted anchor', cloak: '#9c3d2e', trim: '#ffb08a',
    ability: 'Heavy frame — slow, but every hit lands like a falling gate.',
  },
  rustarcher: {
    title: 'Rust Archer', glyph: 'R', hp: 22, atk: 10, def: 1, mov: 4, spd: 8, range: [2, 3],
    weapon: 'corroded bow', cloak: '#a8542f', trim: '#ffd9a0',
    ability: 'High perch — bows reach 1 tile farther from a high bank.',
  },
  acolyte: {
    title: 'Drowned Acolyte', glyph: 'D', hp: 23, atk: 8, def: 2, mov: 4, spd: 7, range: [1, 2],
    weapon: 'silt chime', cloak: '#6e4a7a', trim: '#d8c2ff',
    ability: 'Mend — restores 13 HP to a wounded husk.',
  },
  stinger: {
    title: 'Stinger', glyph: 'S', hp: 24, atk: 10, def: 2, mov: 6, spd: 11, range: [1, 1],
    weapon: 'barbed sting', cloak: '#b03a5b', trim: '#ffc2d4',
    ability: 'Flanker — flank bonuses are doubled (+20 hit, +4 damage).',
  },
  wraith: {
    title: 'The Bell Wraith', glyph: '✦', hp: 48, atk: 14, def: 4, mov: 4, spd: 9, range: [1, 2],
    weapon: 'the drowned bell', cloak: '#4a2c5a', trim: '#ffe27a',
    ability: 'Death Toll — splashes half damage onto wardens beside its target.',
  },
};

// name, class, team, x, y — wardens west, husks east, the bridge between them.
export const ROSTER = [
  ['Maren', 'warden', 'player', 3, 4],
  ['Sable', 'skirmisher', 'player', 2, 6],
  ['Ivo', 'archer', 'player', 1, 1],
  ['Nessa', 'tidecaller', 'player', 1, 4],
  ['Orin', 'sage', 'player', 1, 7],
  ['Tam', 'pikeman', 'player', 3, 3],
  ['Ghor', 'brute', 'enemy', 8, 4],
  ['Vess', 'stinger', 'enemy', 8, 3],
  ['Kett', 'rustarcher', 'enemy', 10, 1],
  ['Mire', 'acolyte', 'enemy', 10, 6],
  ['Durg', 'brute', 'enemy', 8, 5],
  ['Liss', 'stinger', 'enemy', 9, 7],
  ['The Bell Wraith', 'wraith', 'enemy', 9, 4],
];

export const HEAL_AMOUNT = 13;
export const SHRINE_HEAL = 5;
