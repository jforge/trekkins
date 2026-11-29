import { steelShare } from './sim.js';
import { TEMPLATES, compose } from './pieces.js';

const S = (x, y, w, h) => ['s', x, y, w, h];
const R = (x, y, w, h) => ['r', x, y, w, h];
const borders = [S(0, 0, 8, 180), S(312, 0, 8, 180)];

const NAMES = [
  'First Light', 'Hold Here', 'The Short Arch', 'Root Wall', 'Soft Shelf',
  'Deep Air', 'Up the Bank', 'Slant Path', 'Blow the Plug', 'Two Tools',
  'Broken Span', 'High Ledge', 'Missing Step', 'Open Water', 'The Narrow Arch',
  'Rise and Cross', 'Second Look', 'Dry Feet', 'Long Brick', 'Far Ledge',
  'Mud Gate', 'Low Door', 'Thick Roots', 'Capped Wall', 'Stone Brow',
  'Thin Seam', 'One Bore', 'Buried Gate', 'Last Bore', 'Tight Hole',
  'Short Fall', 'Catch Shelf', 'Safe Landing', 'Long Air', 'Soft Glide',
  'Lower Floor', 'The Deep Side', 'Two Drops', 'Shelf Below', 'Quiet Landing',
  'High Door', 'Bank Climb', 'False Floor', 'Up Not On', 'The High Log',
  'Steep Bank', 'Under and Up', 'Low Cut', 'Back to the Door', 'Top Step',
  'One Guard', 'Hold Then Move', 'The Pen', 'Clear the Guard', 'Stand and Leave',
  'Gate Kin', 'Wait Here', 'Move Aside', 'Single Hold', 'Last Guard',
  'Steel Face', 'Low Plug', 'Hidden Dirt', 'Under the Brow', 'Narrow Dirt',
  'The Real Seam', 'Not the Middle', 'Brow and Plug', 'Steel Hall', 'One Soft Spot',
  'Quick Path', 'Fast Hatch', 'Short Clock', 'Hurry Down', 'Few Tools',
  'Rapid Fall', 'Tight Minute', 'Bare Shelf', 'Rush Gate', 'Last Minute',
  'Two Ways', 'Up or Back', 'The Wrong Turn', 'High or Wet', 'Choose the Bank',
  'Left is Water', 'Door Above', 'Don\'t Turn', 'The Split Bank', 'Right Way Up',
  'Arch Then Bank', 'Bore and Climb', 'Hold the Last', 'Shelf and Door', 'Water and Wall',
  'Cut Then Climb', 'Guard and Gate', 'Two Hazards', 'Almost Home', 'The Last Door',
];

function pads(band, extra = 0) {
  const n = [0, 1, 1, 2, 2, 3, 3, 2, 4, 6, 8][band] + extra;
  const out = [];
  for (let i = 0; i < n; i++) out.push(S(16 + (i * 34) % 250, 2 + (i % 4) * 5, 26, 8));
  return out;
}

function bump(feet, x) {
  return R(x, feet - 3, 22, 4);
}

function walkLevel(id, band) {
  const feet = 149;
  return {
    spawn: [36, feet], exit: [250, feet],
    shapes: [...borders, R(8, feet + 1, 300, 22), bump(feet, 120 + id), ...pads(band)],
    skills: { block: 2, bridge: 2, tunnel: 2, dig: 2, glide: 2, climb: 2, mine: 1, pop: 1 },
    plan: [],
    hint: 'The floor is open. Walk them to the log door. The step is low enough to cross.',
  };
}

function blockTurn(id, band) {
  const feet = 149;
  return {
    spawn: [84, feet], exit: [28, feet],
    shapes: [...borders, R(8, feet + 1, 200, 22), ...pads(band), S(230, 40, 40, 16)],
    skills: { block: 2, bridge: 2, tunnel: 1, dig: 1, glide: 2, climb: 2, pop: 1 },
    plan: [{ skill: 'block', at: [202, feet] }],
    hint: 'The right side falls into water. Stop the first kin before the drop, and let the rest turn back.',
  };
}

function bridgeStair(id, band, dy = 0) {
  const feet = 149 + dy;
  const sx = 40;
  const farFeet = feet - 14;
  return {
    spawn: [sx, feet], exit: [sx + 78, farFeet],
    shapes: [
      ...borders,
      R(8, feet + 1, 36, 22),
      R(sx + 26, farFeet + 1, 150, 48),
      R(sx + 200, farFeet + 1, 40, 20),
      ...pads(band),
    ],
    skills: { bridge: 1, glide: 2, climb: 2, dig: 2, block: 2, pop: 1, tunnel: 1, mine: 1 },
    plan: [{ skill: 'bridge', lead: true }],
    hint: 'Lay a rising bridge from the hatch. The far gap is a decoy. The door is on the first high ledge.',
  };
}

function tunnelLevel(id, band, face, feet = 149) {
  const thick = 10 + (id % 5);
  return {
    spawn: [40, feet], exit: [face + thick + 70, feet],
    shapes: [
      ...borders,
      R(8, feet + 1, face - 8, 22),
      R(face, feet - 28, thick, 28 + 22),
      S(face, feet - 46, thick, 16),
      R(face + thick, feet + 1, 300 - (face + thick), 22),
      ...pads(band),
    ],
    skills: { tunnel: Math.max(1, 5 - (id % 5)), dig: 1, climb: 1, bridge: 1 },
    plan: [{ skill: 'tunnel', at: [face + 2, feet] }],
    hint: 'Bore the dirt at foot height. The stone cap stops a bore that starts too high.',
  };
}

function digLevel(band, digX = 130) {
  const top = 79;
  return {
    spawn: [36, top], exit: [200, 129],
    shapes: [
      ...borders,
      R(8, 80, 220, 14),
      S(228, 60, 8, 112),
      R(8, 130, 250, 42),
      R(250, 80, 18, 8),
      ...pads(band),
    ],
    skills: { dig: 2, glide: 2, climb: 1, bridge: 1 },
    plan: [{ skill: 'dig', at: [digX, top] }],
    hint: 'Dig the middle of the upper floor. A deeper hole sits off that line. The shelf below is close enough.',
  };
}

function glideLevel(band, endX = 108) {
  return {
    spawn: [30, 39], exit: [endX + 60, 139],
    shapes: [
      ...borders,
      R(8, 40, endX - 8, 12),
      R(8, 140, 280, 32),
      ...pads(band),
    ],
    skills: { glide: 8, dig: 1, bridge: 1 },
    plan: Array.from({ length: 6 }, () => ({ skill: 'glide', at: [endX - 36, 39] })),
    hint: 'The drop is too far without a glide. Mark each kin before the edge.',
  };
}

function climbPit(band, wall = 180) {
  const feet = 149;
  return {
    spawn: [96, feet], exit: [wall + 48, 109],
    shapes: [
      ...borders,
      R(50, feet + 1, wall - 50, 22),
      R(wall, 110, 14, feet + 23 - 110),
      R(wall, 110, 300 - wall, 14),
      ...pads(band),
    ],
    skills: { climb: 8, tunnel: 1, dig: 1 },
    plan: Array.from({ length: 6 }, () => ({ skill: 'climb', at: [wall - 30, feet] })),
    hint: 'Climb the dirt bank. If a kin turns back, the left side is water.',
  };
}

function mineLevel(band) {
  return {
    spawn: [30, 89], exit: [230, 109],
    shapes: [
      ...borders,
      R(8, 90, 130, 82),
      R(138, 110, 160, 62),
      S(40, 40, 30, 10),
      ...pads(band),
    ],
    skills: { mine: 2, climb: 2, dig: 1, bridge: 1 },
    plan: [{ skill: 'mine', at: [120, 89] }],
    hint: 'Cut a slanted shaft through the dirt. The lower hall leads to the door.',
  };
}

function shortFall(band, endX = 108) {
  return {
    spawn: [30, 79], exit: [endX + 70, 129],
    shapes: [
      ...borders,
      R(8, 80, endX - 8, 14),
      R(endX, 130, 180, 42),
      ...pads(band, 1),
    ],
    skills: { glide: 1, dig: 1 },
    plan: [],
    hint: 'Step off the short edge. The longer drop beside the landing is not the path.',
  };
}

function plugPop(band, px = 150) {
  const feet = 149;
  const stop = px - 12;
  return {
    spawn: [40, feet], exit: [250, feet],
    shapes: [
      ...borders,
      S(8, feet + 1, 300, 22),
      R(stop + 1, feet - 29, 5, 30),
      R(70, 30, 10, 16),
      ...pads(band),
    ],
    skills: { pop: 2, block: 1, dig: 1, tunnel: 1 },
    plan: [{ skill: 'pop', at: [px, feet] }],
    hint: 'Blow the dirt plug. The stone floor stays. One kin is spent.',
  };
}

function blockPop(band, stop = 120) {
  const feet = 149;
  return {
    spawn: [40, feet], exit: [230, feet],
    shapes: [
      ...borders,
      S(8, feet + 1, 300, 22),
      R(stop + 1, feet - 29, 5, 30),
      R(64, 24, 14, 12),
      ...pads(band),
    ],
    skills: { block: 1, pop: 1, dig: 1 },
    plan: [
      { skill: 'block', at: [stop + 12, feet] },
      { skill: 'pop', at: [stop, feet] },
    ],
    hint: 'Hold the crowd with one kin, then pop that kin. The blast opens the dirt plug and frees the path.',
  };
}

function seam(band, face = 168) {
  const feet = 149;
  const thick = 12;
  return {
    spawn: [42, feet], exit: [face + thick + 60, feet],
    shapes: [
      ...borders,
      S(8, feet + 1, 300, 22),
      S(face, 30, thick, feet - 7 - 30),
      R(face, feet - 7, thick, 8),
      S(face, feet + 1, thick, 20),
      S(40, 48, 70, 18),
      ...pads(band, 2),
    ],
    skills: { tunnel: 1, dig: 1, pop: 1 },
    plan: [{ skill: 'tunnel', at: [face + 2, feet] }],
    hint: 'The stone face is a decoy. The dirt plug is low, under the brow. Bore that plug.',
  };
}

function bridgeThenClimb(band, climbs = 8) {
  const feet = 149;
  const sx = 40;
  const farFeet = feet - 14;
  const wall = 210;
  return {
    spawn: [sx, feet], exit: [wall + 40, farFeet - 36],
    shapes: [
      ...borders,
      R(8, feet + 1, 36, 22),
      R(sx + 26, farFeet + 1, wall - (sx + 26), 40),
      R(wall, farFeet - 36, 12, 48),
      R(wall, farFeet - 36, 90, 12),
      ...pads(band, 4),
    ],
    skills: { bridge: 1, climb: climbs },
    plan: [
      { skill: 'bridge', lead: true },
      ...Array.from({ length: climbs }, () => ({ skill: 'climb', at: [wall - 28, farFeet] })),
    ],
    hint: 'Bridge to the ledge, then climb. The flat run under the ledge ends in water.',
  };
}

function tunnelThenClimb(band, climbs = 8) {
  const feet = 149;
  const face = 150;
  const thick = 12;
  const wall = 240;
  return {
    spawn: [40, feet], exit: [wall + 36, 109],
    shapes: [
      ...borders,
      R(8, feet + 1, face - 8, 22),
      R(face, feet - 26, thick, 48),
      S(face, feet - 44, thick, 16),
      R(face + thick, feet + 1, wall - (face + thick), 22),
      R(wall, 110, 12, feet + 23 - 110),
      R(wall, 110, 70, 14),
      ...pads(band, 4),
    ],
    skills: { tunnel: 1, climb: climbs },
    plan: [
      { skill: 'tunnel', at: [face + 2, feet] },
      ...Array.from({ length: climbs }, () => ({ skill: 'climb', at: [wall - 28, feet] })),
    ],
    hint: 'Bore the dirt wall, then climb to the high door. The stone cap is the wrong height.',
  };
}

function lastDoor() {
  const feet = 149;
  const stop = 100;
  const sx = 168;
  const face = 214;
  const thick = 12;
  const wall = 262;
  const farFeet = feet - 14;
  return {
    spawn: [36, feet], exit: [wall + 28, 99],
    shapes: [
      ...borders,
      S(8, feet + 1, sx + 2 - 8, 22),
      R(stop + 1, feet - 29, 5, 30),
      R(sx + 5, feet + 1, face - (sx + 5), 22),
      S(sx + 4, feet - 20, 6, 14),
      R(face, feet - 26, thick, 48),
      S(face, feet - 46, thick, 18),
      R(face + thick, feet + 1, wall - (face + thick), 22),
      R(wall, 100, 12, feet + 23 - 100),
      R(wall, 100, 48, 12),
      S(20, 8, 200, 10),
      S(30, 20, 120, 8),
    ],
    skills: { block: 1, pop: 1, bridge: 1, tunnel: 1, climb: 8 },
    plan: [
      { skill: 'block', at: [stop + 12, feet] },
      { skill: 'pop', at: [stop, feet] },
      { skill: 'bridge', at: [sx + 12, feet] },
      { skill: 'tunnel', at: [face + 2, feet] },
      ...Array.from({ length: 7 }, () => ({ skill: 'climb', at: [wall - 26, feet] })),
    ],
    hint: 'Pop the guard to open the plug, bridge the water, bore under the stone lintel, then climb to the high door.',
  };
}

function pack(id, total, need, rate, time, body, spare = {}) {
  const band = Math.ceil(id / 10);
  const skills = { ...body.skills };
  for (const [k, v] of Object.entries(spare)) skills[k] = (skills[k] || 0) + v;
  return {
    id,
    name: NAMES[id - 1],
    hint: body.hint,
    band,
    total,
    need,
    rate,
    time,
    spawn: body.spawn,
    exit: body.exit,
    skills,
    shapes: body.shapes,
    plan: body.plan,
  };
}

const SLOW = 104 - 250;
const FAST_IDS = new Set([32, 37, 42, 45, 82, 85, 88]);

const PIECE_ROWS = [
  ['gap', 'wall'], ['gap', 'shelf'], ['gap', 'climb'], ['wide', 'wall'], ['wide', 'shelf'],
  ['gap', 'mine'], ['wide', 'mine'], ['gap', 'plug'], ['wide', 'plug'], ['gap', 'cap'],
  ['wall', 'gap'], ['wall', 'shelf'], ['wall', 'fall'], ['cap', 'gap'], ['cap', 'shelf'],
  ['wall', 'plug'], ['cap', 'plug'], ['wall', 'mine'], ['cap', 'climb'], ['wall', 'fork'],
  ['gap', 'fall'], ['fall', 'wall'], ['wide', 'fall'], ['shelf', 'gap'], ['shelf', 'fall'],
  ['shelf', 'wall'], ['fall', 'climb'], ['wide', 'climb'], ['shelf', 'plug'], ['gap', 'fork'],
  ['shelf', 'climb'], ['climb', 'wall'], ['mine', 'gap'], ['mine', 'wall'], ['climb', 'mine'],
  ['mine', 'climb'], ['shelf', 'fork'], ['mine', 'plug'], ['mine', 'fork'], ['mine', 'fall'],
  ['hold', 'gap'], ['hold', 'wall'], ['hold', 'fall'], ['hold', 'shelf'], ['hold', 'mine'],
  ['hold', 'climb'], ['hold', 'plug'], ['hold', 'cap'], ['hold', 'fork'], ['hold', 'wide'],
  ['cap', 'fork'], ['plug', 'gap'], ['plug', 'wall'], ['plug', 'fall'], ['plug', 'mine'],
  ['plug', 'climb'], ['cap', 'fall'], ['cap', 'mine'], ['plug', 'fork'], ['cap', 'wide'],
  ['wall', 'climb'], ['wall', 'wide'], ['wall', 'cap'], ['shelf', 'mine'], ['mine', 'shelf'],
  ['mine', 'wide'], ['plug', 'shelf'], ['plug', 'cap'], ['plug', 'wide'], ['wide', 'cap'],
  ['wide', 'gap'], ['fork', 'wall'], ['shelf', 'wide'], ['shelf', 'cap'], ['fork', 'mine'],
  ['mine', 'cap'], ['cap', 'wall'], ['fork', 'cap'], ['wide', 'fork'], ['wall', 'gap', 'mine'],
  ['gap', 'wide'], ['wall', 'cap', 'mine'], ['gap', 'shelf', 'mine'], ['shelf', 'wall', 'mine'],
  ['shelf', 'cap', 'mine'], ['gap', 'wall', 'mine'], ['gap', 'wall', 'cap'], ['mine', 'cap', 'wall'],
  ['wide', 'shelf', 'mine'], ['cap', 'mine', 'wall'],
];

function shiftStep(step, dx) {
  const a = { skill: step.skill, at: [step.at[0] + dx, step.at[1]], phase: step.phase };
  if (step.after) {
    a.after = [step.after[0] + dx, step.after[1]];
    a.afterR = step.afterR;
  }
  return a;
}

function chainBody(names, order) {
  const buckets = { before: [], block: [], after: [], middle: [], pop: [] };
  let seen = false;
  let x = 16;
  let spawn;
  let exit;
  for (const name of names) {
    const t = TEMPLATES[name];
    if (!spawn) spawn = [t.spawn[0] + x, t.spawn[1]];
    exit = [t.exit[0] + x, t.exit[1]];
    for (const step of t.plan) {
      const a = shiftStep(step, x);
      if (name === 'hold') {
        seen = true;
        buckets[step.phase].push(a);
      } else if (!seen) buckets.before.push(a);
      else buckets.after.push(a);
    }
    x += t.w;
  }
  const plan = order === 'open'
    ? [...buckets.before, ...buckets.block, ...buckets.middle, ...buckets.pop, ...buckets.after]
    : [...buckets.before, ...buckets.block, ...buckets.after, ...buckets.middle, ...buckets.pop];
  const skills = {};
  for (const a of plan) skills[a.skill] = (skills[a.skill] || 0) + 1;
  return {
    spawn,
    exit,
    shapes: [...borders, ...compose(names)],
    skills,
    plan,
    hint: 'Do each job in order. The door opens when enough kin are home.',
  };
}

function caveSpec(id) {
  const names = PIECE_ROWS[id - 11];
  const per = names.some(n => n === 'fall' || n === 'climb' || n === 'fork');
  const plug = names.includes('plug');
  const hold = names.includes('hold');
  let total = 6;
  let need = 6;
  let rate = SLOW;
  let order = 'spec';
  if (hold) {
    order = 'open';
    rate = 86;
    if (plug) need = 4;
    else if (per) { total = 7; need = 6; }
    else need = 5;
  } else if (plug) {
    total = 7;
    need = 6;
  } else if (FAST_IDS.has(id)) {
    rate = 90;
  }
  if (!hold && id < 51 && !per) need = 2;
  if (id === 74 || id === 75) need = 5;
  let time = 160;
  if (id >= 51 && id <= 70) time = 130;
  else if (id >= 71) time = 80;
  return { names, total, need, rate, time, order };
}

function build(id) {
  if (id === 1) return pack(1, 8, 4, 42, 300, walkLevel(1, 1));
  if (id === 2) return pack(2, 8, 4, 44, 240, blockTurn(2, 1));
  if (id === 3) return pack(3, 8, 4, 46, 240, bridgeStair(3, 1));
  if (id === 4) return pack(4, 8, 5, 48, 220, tunnelLevel(4, 1, 156));
  if (id === 5) return pack(5, 8, 4, 45, 220, digLevel(1));
  if (id === 6) return pack(6, 8, 4, 50, 220, { ...glideLevel(1, 104), skills: { glide: 8, dig: 2, climb: 2 } });
  if (id === 7) return pack(7, 8, 4, 52, 220, { ...climbPit(1, 176), skills: { climb: 8, tunnel: 2, mine: 2 } });
  if (id === 8) return pack(8, 8, 4, 47, 220, mineLevel(1));
  if (id === 9) return pack(9, 8, 5, 43, 200, plugPop(1, 148));
  if (id === 10) return pack(10, 8, 5, 54, 200, blockPop(1, 118));
  const spec = caveSpec(id);
  return pack(id, spec.total, spec.need, spec.rate, spec.time, chainBody(spec.names, spec.order));
}

export const LEVELS = Array.from({ length: 100 }, (_, n) => build(n + 1));

export function score(level) {
  const charges = Object.values(level.skills || {}).reduce((sum, n) => sum + n, 0);
  const share = steelShare(level.shapes);
  let s = (level.need / level.total) * 100;
  s += Math.max(0, 12 - charges) * 3;
  if (level.time < 150) s += 15;
  if (level.time < 90) s += 15;
  s += share * 20;
  return s;
}
