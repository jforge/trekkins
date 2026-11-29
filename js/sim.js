// Trekkins world step. No DOM. Tick rate is 30 Hz.
// Terrain: 0 air, 1 dirt (can be removed), 2 steel (cannot).
// Water line is y >= 172. A fall of more than 56 pixels kills, unless the kin has glide.

export const WORLD_W = 320;
export const WORLD_H = 180;
export const WATER_Y = 172;
export const FALL_MAX = 56;
export const TICK_HZ = 30;

const W = WORLD_W;
const H = WORLD_H;

export function steelShare(shapes) {
  const M = new Uint8Array(W * H);
  for (const [t, x, y, w, h] of shapes || []) {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (i >= 0 && i < W && j >= 0 && j < H) M[j * W + i] = t === 's' ? 2 : 1;
      }
    }
  }
  let steel = 0;
  let solidN = 0;
  for (let i = 0; i < M.length; i++) {
    if (M[i]) {
      solidN++;
      if (M[i] === 2) steel++;
    }
  }
  return solidN ? steel / solidN : 0;
}

function solid(world, x, y) {
  if (x < 0 || x >= W) return true;
  if (y < 0 || y >= H) return false;
  return world.M[y * W + x] > 0;
}

function cell(world, x, y) {
  if (x < 0 || x >= W || y < 0 || y >= H) return 0;
  return world.M[y * W + x];
}

function clear(world, x, y) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  if (world.M[y * W + x] !== 1) return;
  world.M[y * W + x] = 0;
}

function brick(world, x, y) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  if (world.M[y * W + x]) return;
  world.M[y * W + x] = 1;
}

export function buildTerrain(world, shapes) {
  world.M = new Uint8Array(W * H);
  for (const [t, x, y, w, h] of shapes || []) {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (i >= 0 && i < W && j >= 0 && j < H) world.M[j * W + i] = t === 's' ? 2 : 1;
      }
    }
  }
}

function die(c) {
  c.st = 'splat';
  c.t = 0;
}

function boom(world, c) {
  const r = 6;
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r2) clear(world, c.x + dx, c.y + dy);
    }
  }
  c.st = 'gone';
}

function blockerAhead(world, c, nx) {
  return world.crew.some(b =>
    b !== c && b.st === 'block' &&
    Math.abs(b.y - c.y) < 10 &&
    Math.abs(b.x - nx) <= 3 &&
    (b.x - c.x) * c.dir > 0);
}

function fallCheck(world, c, d) {
  if (!solid(world, c.x, c.y + 1)) {
    c.st = 'fall';
    c.fd = d;
    return true;
  }
  return false;
}

function faceHasSteel(world, nx, y) {
  for (let u = 0; u <= 5; u++) {
    const yy = y - u;
    if (nx < 0 || nx >= W || yy < 0 || yy >= H) return true;
    if (world.M[yy * W + nx] === 2) return true;
  }
  return false;
}

function walk(world, c) {
  const nx = c.x + c.dir;
  if (blockerAhead(world, c, nx)) {
    c.dir = -c.dir;
    c.climbRise = 0;
    return;
  }
  let up = 0;
  while (up <= 5 && solid(world, nx, c.y - up)) up++;
  if (up > 5) {
    // Climb is a flag. A dirt face taller than one step is climbed, up to 48 pixels.
    if (c.climb && (c.climbRise || 0) < 48 && !faceHasSteel(world, nx, c.y)) {
      c.y -= 1;
      c.climbRise = (c.climbRise || 0) + 1;
      return;
    }
    c.dir = -c.dir;
    c.climbRise = 0;
    return;
  }
  c.climbRise = 0;
  c.x = nx;
  c.y -= up;
  let d = 0;
  while (d < 4 && !solid(world, c.x, c.y + 1)) {
    c.y++;
    d++;
  }
  fallCheck(world, c, d);
}

function bridge(world, c) {
  if (solid(world, c.x + c.dir * 2, c.y - 1) || solid(world, c.x + c.dir * 2, c.y - 6)) {
    c.dir = -c.dir;
    c.st = 'walk';
    return;
  }
  for (let i = 0; i < 6; i++) brick(world, c.x + c.dir * i, c.y);
  c.x += c.dir * 2;
  c.y -= 1;
  if (++c.n >= 14) c.st = 'walk';
}

function tunnel(world, c) {
  if (fallCheck(world, c, 0)) return;
  let any = false;
  let stone = false;
  for (let k = 1; k <= 10 && !any; k++) {
    for (let j = c.y - 7; j <= c.y; j++) {
      const xx = c.x + c.dir * k;
      if (solid(world, xx, j)) {
        any = true;
        stone = k <= 4 && (xx < 0 || xx >= W || j < 0 || j >= H || cell(world, xx, j) === 2);
        break;
      }
    }
  }
  if (!any || stone) {
    c.st = 'walk';
    return;
  }
  for (let k = 1; k <= 4; k++) {
    for (let j = c.y - 7; j <= c.y; j++) clear(world, c.x + c.dir * k, j);
  }
  c.x += c.dir;
}

function dig(world, c) {
  const row = c.y + 1;
  if (row < H && cell(world, c.x, row) === 2) {
    c.st = 'walk';
    return;
  }
  for (let i = -3; i <= 3; i++) clear(world, c.x + i, row);
  c.y++;
  let any = false;
  for (let i = -3; i <= 3; i++) if (solid(world, c.x + i, c.y + 1)) any = true;
  if (!any) {
    c.st = 'fall';
    c.fd = 0;
  }
}

// One stroke: one pixel down and two forward. Stops at steel, at open air, or after 16 strokes.
function mine(world, c) {
  if (!solid(world, c.x, c.y + 1)) {
    c.st = 'fall';
    c.fd = 0;
    return;
  }
  if (c.n >= 16) {
    c.st = 'walk';
    return;
  }
  const dir = c.dir;
  const destY = c.y + 1;
  let steel = false;
  let dirt = false;
  for (let k = 1; k <= 2; k++) {
    const x = c.x + dir * k;
    for (let j = destY - 7; j <= destY; j++) {
      if (x < 0 || x >= W) {
        steel = true;
        continue;
      }
      const v = cell(world, x, j);
      if (v === 2) steel = true;
      else if (v === 1) dirt = true;
    }
  }
  if (steel || !dirt) {
    c.st = 'walk';
    return;
  }
  for (let k = 1; k <= 2; k++) {
    const x = c.x + dir * k;
    for (let j = destY - 7; j <= destY; j++) clear(world, x, j);
  }
  c.x += dir * 2;
  c.y += 1;
  c.n++;
  if (c.n >= 16) c.st = 'walk';
}

function step(world, c) {
  c.t++;
  if (c.pop != null && c.st !== 'splat' && c.st !== 'home' && --c.pop <= 0) {
    if (c.boom) boom(world, c);
    else die(c);
    return;
  }
  switch (c.st) {
    case 'fall': {
      const sp = c.glide ? 1 : 2;
      for (let k = 0; k < sp; k++) {
        if (solid(world, c.x, c.y + 1)) {
          if (c.fd > FALL_MAX && !c.glide) die(c);
          else c.st = 'walk';
          c.fd = 0;
          break;
        }
        c.y++;
        c.fd++;
      }
      break;
    }
    case 'walk': walk(world, c); break;
    case 'block': fallCheck(world, c, 0); break;
    case 'bridge': if (c.t % 6 === 0) bridge(world, c); break;
    case 'tunnel': if (c.t % 2 === 0) tunnel(world, c); break;
    case 'dig': if (c.t % 4 === 0) dig(world, c); break;
    case 'mine': if (c.t % 4 === 0) mine(world, c); break;
    case 'pop': fallCheck(world, c, 0); break;
    case 'home': if (c.t > 20) { c.st = 'gone'; world.home++; } break;
    case 'splat': if (c.t > 12) c.st = 'gone'; break;
    default: break;
  }
  if (c.st === 'gone' || c.st === 'splat' || c.st === 'home') return;
  if (c.y >= WATER_Y) {
    c.st = 'gone';
    return;
  }
  const ex = world.exit[0];
  const ey = world.exit[1];
  if ((c.st === 'walk' || c.st === 'fall') && Math.abs(c.x - ex) <= 2 && Math.abs(c.y - ey) <= 3) {
    c.st = 'home';
    c.t = 0;
    c.x = ex;
  }
}

function canAssign(world, c, s) {
  if (!c || !world.skills[s]) return false;
  if (c.pop != null) return false;
  if (c.st === 'home' || c.st === 'splat' || c.st === 'gone') return false;
  if (c.st === 'block' && s !== 'pop') return false;
  if (s === 'glide') return !c.glide;
  if (s === 'climb') return !c.climb;
  if (s === 'pop' && c.st === 'block') return true;
  if (c.st === 'fall' || c.st === s) return false;
  return true;
}

function assign(world, c, s) {
  if (!canAssign(world, c, s)) return false;
  if (s === 'glide') c.glide = true;
  else if (s === 'climb') c.climb = true;
  else if (s === 'pop' && c.st === 'block') {
    c.boom = true;
    c.pop = 75;
  } else if (s === 'pop') {
    c.boom = true;
    c.pop = 75;
    c.st = 'pop';
    c.t = 0;
    c.n = 0;
  } else {
    c.st = s;
    c.t = 0;
    c.n = 0;
    c.climbRise = 0;
  }
  world.skills[s]--;
  return true;
}

export function createWorld(level) {
  const world = {
    level,
    M: null,
    crew: [],
    skills: { ...(level.skills || {}) },
    rate: level.rate,
    spawnT: 20,
    out: 0,
    home: 0,
    ticks: 0,
    exit: level.exit,
    nuke: false,
    done: false,
    result: null,
  };
  buildTerrain(world, level.shapes);
  return world;
}

export function stepWorld(world) {
  if (world.done) return world.result;
  const level = world.level;
  if (!world.nuke && world.out < level.total && --world.spawnT <= 0) {
    world.spawnT = 4 + (100 - world.rate);
    world.crew.push({
      x: level.spawn[0],
      y: level.spawn[1],
      dir: 1,
      st: 'fall',
      fd: 0,
      t: 0,
      n: 0,
      glide: false,
      climb: false,
      climbRise: 0,
      boom: false,
      pop: null,
    });
    world.out++;
  }
  for (const c of world.crew) step(world, c);
  world.crew = world.crew.filter(c => c.st !== 'gone');
  world.ticks++;
  const timedOut = world.ticks >= level.time * 30;
  const resolved = world.out >= level.total && world.crew.length === 0;
  // Enough kin are home. Do not wait out the clock or a settled blocker.
  if (world.home >= level.need || timedOut || resolved) {
    const win = world.home >= level.need;
    world.done = true;
    world.result = { done: true, win, home: world.home, need: level.need, out: world.out };
    return world.result;
  }
  return world;
}

export function assignLead(world, skill) {
  let best = null;
  let score = -Infinity;
  for (const c of world.crew) {
    if (c.st !== 'walk' && c.st !== 'fall') continue;
    const s = c.x * c.dir;
    if (!best || s > score || (s === score && c.x > best.x)) {
      score = s;
      best = c;
    }
  }
  if (!best) return false;
  return assign(world, best, skill);
}

export function assignAt(world, skill, x, y) {
  let best = null;
  let bd = 12;
  for (const c of world.crew) {
    if (!canAssign(world, c, skill)) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d <= bd) {
      bd = d;
      best = c;
    }
  }
  if (!best) return false;
  return assign(world, best, skill);
}

export function armNuke(world) {
  world.nuke = true;
  world.crew.forEach((c, i) => {
    if (c.pop == null && c.st !== 'home' && c.st !== 'splat' && c.st !== 'gone') c.pop = 75 + i;
  });
}

export function homeCount(world) { return world.home; }
export function skillCounts(world) { return { ...world.skills }; }
export function tickOf(world) { return world.ticks; }
export function listKin(world) {
  return world.crew.map(c => ({ x: c.x, y: c.y, st: c.st, dir: c.dir }));
}

// Harness for the old self-test. Does not spawn and does not end the cave.
export function testBed(shapes, crew, exit = [-50, -50]) {
  const world = createWorld({
    id: 0,
    name: 'test',
    hint: '',
    band: 0,
    total: 0,
    need: 99,
    rate: 1,
    time: 100000,
    spawn: [-20, -20],
    exit,
    skills: {},
    shapes,
    plan: [],
  });
  world.crew = crew;
  return world;
}

export function stepOne(world, c) { step(world, c); }
export function setShapes(world, shapes) { buildTerrain(world, shapes); }
