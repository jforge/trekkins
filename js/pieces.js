// Piece templates. Feet F=100. Floor top is 101. Width 72. Local x is 0..w.

export const F = 100;
export const PIECE_W = 72;
const CREW = 6;

function stairs(x, yLow, yHigh, stepW = 4) {
  const out = [];
  const n = (yLow - yHigh) / 5;
  if (!Number.isInteger(n) || n < 0) throw new Error('stairs ' + yLow + ' ' + yHigh);
  for (let i = 1; i <= n; i++) {
    const nf = yLow - 5 * i;
    const sy = nf + 1;
    out.push(['r', x + (i - 1) * stepW, sy, stepW, 171 - sy]);
  }
  return out;
}

function many(skill, n, at, phase = 'job') {
  return Array.from({ length: n }, () => ({ skill, at: [...at], phase }));
}

const gap = {
  w: PIECE_W,
  spawn: [8, F],
  exit: [66, F],
  shapes: [
    ['s', 0, 101, 20, 36],
    ['s', 42, 87, 22, 18],
    ['s', 56, 101, 16, 36],
  ],
  plan: [{ skill: 'bridge', at: [24, F], phase: 'job' }],
  skills: { bridge: 1 },
};

// Two bridges. Second deck is inside the piece so the drop back to F=100 is too.
const wide = {
  w: PIECE_W,
  spawn: [4, F],
  exit: [68, F],
  shapes: [
    ['s', 0, 101, 10, 30],
    ['s', 32, 87, 8, 12],
    ['s', 60, 73, 4, 28],
    ['s', 56, 101, 16, 24],
  ],
  plan: [
    { skill: 'bridge', at: [16, F], phase: 'job' },
    { skill: 'bridge', at: [44, 86], phase: 'job' },
  ],
  skills: { bridge: 2 },
};

const wall = {
  w: PIECE_W,
  spawn: [10, F],
  exit: [64, F],
  shapes: [
    ['s', 0, 101, 72, 24],
    ['r', 32, 40, 12, 61],
  ],
  plan: [{ skill: 'tunnel', at: [31, F], after: [30, F], afterR: 5, phase: 'job' }],
  skills: { tunnel: 1 },
};

const cap = {
  w: PIECE_W,
  spawn: [10, F],
  exit: [64, F],
  shapes: [
    ['s', 0, 101, 72, 24],
    ['s', 32, 46, 12, 47],
    ['r', 32, 93, 12, 8],
  ],
  plan: [{ skill: 'tunnel', at: [31, F], after: [30, F], afterR: 5, phase: 'job' }],
  skills: { tunnel: 1 },
};

const fallStairs = stairs(44, 160, F, 2);
const fall = {
  w: PIECE_W,
  spawn: [6, F],
  exit: [68, F],
  shapes: [
    ['s', 0, 101, 12, 14],
    ['r', 8, 161, 40, 10],
    ...fallStairs,
    ['s', 66, 101, 6, 20],
  ],
  plan: many('glide', CREW, [6, F]),
  skills: { glide: CREW },
};

// Dig shaft. Steel pin (h=4, paint-dropped) stops a tunnel. Steel rib stops a mine.
// Wall blocks the upper walk. Stairs bring feet back to F.
const shelfStairs = stairs(36, 145, F, 4);
const shelf = {
  w: PIECE_W,
  spawn: [8, F],
  exit: [68, F],
  shapes: [
    ['s', 0, 101, 26, 16],
    ['r', 26, 101, 8, 30],
    ['s', 26, 93, 4, 4],
    ['s', 32, 96, 2, 4],
    ['s', 34, 40, 6, 62],
    ['s', 18, 146, 22, 16],
    ...shelfStairs,
  ],
  plan: [{ skill: 'dig', at: [30, F], after: [30, F], afterR: 1, phase: 'job' }],
  skills: { dig: 1 },
};

const mine = {
  w: PIECE_W,
  spawn: [8, F],
  exit: [66, F],
  shapes: [],
  plan: [{ skill: 'mine', at: [38, F], phase: 'job' }],
  skills: { mine: 1 },
};
{
  const sx = 26, n = 10;
  const endX = sx + 2 * n, endY = F + n;
  mine.shapes = [
    ['s', 0, 101, sx + 1, 20],
    ['r', sx + 1, 60, endX - sx, (endY + 1) - 60],
    ['s', sx + 1, F - 12, 8, 6],
    ['s', endX - 4, endY + 1, 30, 18],
    ...stairs(endX + 6, endY, F, 4),
    ['s', endX + 12, 101, PIECE_W - (endX + 12), 24],
  ];
}

const climb = {
  w: PIECE_W,
  spawn: [8, F],
  exit: [66, F],
  shapes: [
    ['s', 0, 101, 26, 20],
    ['r', 26, 71, 8, 30],
    ['s', 34, 88, 8, 14],
    ['s', 26, 48, 12, 22],
    ['r', 26, 71, 30, 8],
    ['s', 50, 101, 22, 24],
  ],
  plan: many('climb', CREW, [18, F]),
  skills: { climb: CREW },
};

const plug = {
  w: PIECE_W,
  spawn: [10, F],
  exit: [64, F],
  shapes: [
    ['s', 0, 101, 72, 22],
    ['s', 36, 40, 2, 55],
    ['r', 36, 95, 2, 6],
  ],
  plan: [{ skill: 'pop', at: [35, F], after: [34, F], afterR: 2, phase: 'job' }],
  skills: { pop: 1 },
};

const fork = {
  w: PIECE_W,
  spawn: [8, F],
  exit: [66, F],
  shapes: [
    ['s', 0, 101, 16, 20],
    ['r', 16, 71, 8, 30],
    ['s', 24, 88, 6, 14],
    ['s', 16, 48, 12, 22],
    ['r', 16, 71, 40, 8],
    ['s', 52, 101, 20, 24],
  ],
  plan: many('climb', CREW, [10, F]),
  skills: { climb: CREW },
};

// Left wall keeps the paced crowd off the border gap. Path to the right is a gap.
const hold = {
  w: PIECE_W,
  spawn: [10, F],
  exit: [68, F],
  shapes: [
    ['s', 0, 40, 4, 62],
    ['s', 0, 101, 40, 20],
    ['s', 58, 87, 8, 10],
    ['s', 64, 101, 8, 20],
  ],
  plan: [
    { skill: 'block', at: [16, F], after: [32, F], afterR: 3, phase: 'block' },
    { skill: 'bridge', at: [40, F], phase: 'middle' },
    { skill: 'pop', at: [16, F], after: [58, 86], afterR: 4, phase: 'pop' },
  ],
  skills: { block: 1, bridge: 1, pop: 1 },
};

export const TEMPLATES = { gap, wide, wall, cap, fall, shelf, mine, climb, plug, fork, hold };

export function compose(names) {
  let x = 16;
  const shapes = [];
  for (const name of names) {
    const t = TEMPLATES[name];
    if (!t) throw new Error('missing ' + name);
    for (const [ty, lx, y, w, h] of t.shapes) shapes.push([ty, lx + x, y, w, h]);
    x += t.w;
  }
  return shapes;
}

