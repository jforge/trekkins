import {
  createWorld, stepWorld, assignLead, assignAt, homeCount, skillCounts, tickOf, listKin,
  testBed, stepOne, setShapes, WORLD_W as W,
} from '../js/sim.js';
import { LEVELS, score } from '../js/levels.js';
import { TEMPLATES } from '../js/pieces.js';
import { makeCode, readCode } from '../js/codes.js';

function fail(msg) {
  console.error('FAIL', msg);
  process.exit(1);
}

function play(level, watch) {
  const world = createWorld(level);
  const plan = level.plan || [];
  let i = 0;
  const seen = plan.map(() => false);
  const limit = level.time * 30 + 2;
  let guard = 0;
  while (guard++ <= limit) {
    if (!world.done && i < plan.length) {
      const a = plan[i];
      const wait = a.minTick != null && tickOf(world) < a.minTick;
      if (!wait) {
        if (!a.after) seen[i] = true;
        else if (world.crew.some(c => c.st !== 'splat' && c.st !== 'gone' && Math.hypot(c.x - a.after[0], c.y - a.after[1]) <= (a.afterR ?? 8))) {
          seen[i] = true;
        }
        if (seen[i]) {
          const hit = a.lead ? assignLead(world, a.skill) : assignAt(world, a.skill, a.at[0], a.at[1]);
          if (hit) i++;
        }
      }
    }
    const result = stepWorld(world);
    if (watch) markBodies(watch, world);
    if (result && result.done) return { result, used: i, world };
  }
  return {
    result: { done: true, win: false, home: homeCount(world), need: level.need, out: world.out },
    used: i,
    world,
  };
}

function oldSelfTest() {
  const ok = [];
  const kin = (x, y, st = 'walk', dir = 1) => ({ x, y, dir, st, fd: 0, t: 0, n: 0, glide: false });
  const run = (world, c, n) => { for (let i = 0; i < n; i++) stepOne(world, c); };
  const shapes = [['r', 0, 100, W, 10], ['r', 50, 80, 8, 20]];
  let world = testBed(shapes, []);
  let c = kin(40, 99);
  world.crew = [c];
  run(world, c, 15);
  ok.push(c.dir === -1);
  c = kin(100, 20, 'fall');
  world.crew = [c];
  run(world, c, 60);
  ok.push(c.st === 'splat' || c.st === 'gone');
  c = kin(100, 20, 'fall');
  c.glide = true;
  world.crew = [c];
  run(world, c, 100);
  ok.push(c.st === 'walk' && c.y === 99);
  c = kin(20, 99, 'bridge');
  world.crew = [c];
  run(world, c, 14 * 6 + 1);
  ok.push(c.st === 'walk' && c.y === 85);
  setShapes(world, shapes);
  c = kin(40, 99, 'tunnel');
  world.crew = [c];
  run(world, c, 60);
  ok.push(c.x > 58);
  c = kin(120, 99, 'dig');
  world.crew = [c];
  run(world, c, 60);
  ok.push(c.y > 105 && c.st !== 'dig');
  const b = kin(80, 99, 'block');
  const w = kin(70, 99);
  world.crew = [b, w];
  run(world, w, 15);
  ok.push(w.x < 80 && w.dir === -1);
  if (!ok.every(Boolean)) fail('self-test ' + ok.map(Number).join(''));
}

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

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

const BORDERS = [['s', 0, 0, 8, 180], ['s', 312, 0, 8, 180]];
const JOBS = ['bridge', 'tunnel', 'dig', 'glide', 'climb', 'mine', 'pop', 'block'];
const SLOW = 104 - 250;

function concatShapes(names) {
  let x = 16;
  const shapes = [];
  for (const name of names) {
    const t = TEMPLATES[name];
    for (const [ty, lx, y, w, h] of t.shapes) shapes.push([ty, lx + x, y, w, h]);
    x += t.w;
  }
  return shapes;
}

function sameShape(a, b) {
  return a.length === b.length && a.every((s, i) => s.every((v, k) => v === b[i][k]));
}

function withoutBorders(shapes) {
  const out = [];
  let left = false;
  let right = false;
  for (const s of shapes) {
    if (!left && s[0] === 's' && s[1] === 0 && s[2] === 0 && s[3] === 8 && s[4] === 180) {
      left = true;
      continue;
    }
    if (!right && s[0] === 's' && s[1] === 312 && s[2] === 0 && s[3] === 8 && s[4] === 180) {
      right = true;
      continue;
    }
    out.push(s);
  }
  return { out, left, right };
}

function maskOf(shapes) {
  const M = new Uint8Array(320 * 180);
  for (const [, x, y, w, h] of shapes) {
    if (h <= 5 || y + h <= 40) continue;
    for (let j = Math.max(0, y); j < y + h && j < 180; j++) {
      for (let i = Math.max(0, x); i < x + w && i < 320; i++) M[j * 320 + i] = 1;
    }
  }
  return M;
}

function nearSolid(M, x, y) {
  for (let dy = -2; dy <= 2; dy++) {
    const yy = y + dy;
    if (yy < 0 || yy >= 180) continue;
    for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx;
      if (xx < 0 || xx >= 320) continue;
      if (M[yy * 320 + xx]) return true;
    }
  }
  return false;
}

function samePaint(a, b) {
  return samePaintMasks(maskOf(a), maskOf(b));
}

function samePaintMasks(A, B) {
  for (let i = 0; i < A.length; i++) {
    if (!A[i]) continue;
    if (!nearSolid(B, i % 320, (i / 320) | 0)) return false;
  }
  for (let i = 0; i < B.length; i++) {
    if (!B[i]) continue;
    if (!nearSolid(A, i % 320, (i / 320) | 0)) return false;
  }
  return true;
}

function holds(s, x, y) {
  return x >= s[1] && x < s[1] + s[3] && y >= s[2] && y < s[2] + s[4];
}

// Cave paint only. A kept rect counts when it holds a standing cell, or a kin
// body (x, y-7..y) comes within Chebyshev 2. Home counts. Splat and gone do not.
function watchOf(shapes, spawn, exit) {
  const rects = [];
  const on = [];
  const sx = spawn[0];
  const sy = spawn[1] + 1;
  const ex = exit[0];
  const ey = exit[1] + 1;
  for (const s of shapes) {
    if (s[4] < 6 || s[2] + s[4] <= 40) continue;
    rects.push(s);
    on.push(holds(s, sx, sy) || holds(s, ex, ey));
  }
  let left = 0;
  for (const v of on) if (!v) left++;
  return { rects, on, left };
}

function markBodies(watch, world) {
  if (watch.left === 0) return;
  const rects = watch.rects;
  const on = watch.on;
  for (const c of world.crew) {
    if (c.st === 'splat' || c.st === 'gone') continue;
    const x0 = c.x - 2;
    const x1 = c.x + 2;
    const y0 = c.y - 9;
    const y1 = c.y + 2;
    for (let i = 0; i < rects.length; i++) {
      if (on[i]) continue;
      const s = rects[i];
      if (s[1] > x1 || s[1] + s[3] - 1 < x0 || s[2] > y1 || s[2] + s[4] - 1 < y0) continue;
      on[i] = true;
      watch.left--;
      if (watch.left === 0) return;
    }
  }
}

function countedShapes(level) {
  const watch = watchOf(withoutBorders(level.shapes).out, level.spawn, level.exit);
  const got = play(level, watch);
  if (!got.result || !got.result.win) {
    fail('paint play home=' + (got.result && got.result.home));
  }
  return watch.rects.filter((_, i) => watch.on[i]);
}

function paintFixtures() {
  const floor = [['r', 20, 100, 40, 20]];
  const slide = [['r', 22, 100, 40, 20]];
  if (!samePaint(floor, slide)) fail('paint slide 2');
  const split = [['r', 20, 100, 20, 20], ['r', 40, 100, 20, 20]];
  if (!samePaint(floor, split)) fail('paint split rect');
  if (!samePaint(floor, [...slide, ['s', 16, 2, 40, 8]])) fail('paint sky bar');
  if (!samePaint(floor, [...slide, ['r', 30, 95, 10, 5]])) fail('paint bump 5');
  const wall = [...floor, ['r', 40, 60, 8, 20]];
  if (samePaint(floor, wall)) fail('paint kept wall');
  paintSpeck();
}

function paintSpeck() {
  const t = TEMPLATES.gap;
  const plain = pieceLevel('gap', t.plan, { ...t.skills }, 6, 6, SLOW);
  const dirty = pieceLevel('gap', t.plan, { ...t.skills }, 6, 6, SLOW);
  const speck = ['r', 44, 100, 4, 6];
  dirty.shapes = [...dirty.shapes, speck];
  const bareDirty = withoutBorders(dirty.shapes).out;
  if (!bareDirty.some(s => s[1] === 44 && s[2] === 100 && s[3] === 4 && s[4] === 6)) fail('paint speck missing');
  if (samePaint(withoutBorders(plain.shapes).out, bareDirty)) fail('paint speck invisible');
  const a = countedShapes(plain);
  const b = countedShapes(dirty);
  if (b.some(s => s[1] === 44 && s[2] === 100 && s[3] === 4 && s[4] === 6)) fail('paint speck counted');
  if (!samePaint(a, b)) fail('paint speck');
  const slide = a.map(s => [s[0], s[1] + 2, s[2], s[3], s[4]]);
  if (!samePaint(a, slide)) fail('paint used slide 2');
}

function rectGap(a, b) {
  const ax2 = a[1] + a[3];
  const ay2 = a[2] + a[4];
  const bx2 = b[1] + b[3];
  const by2 = b[2] + b[4];
  const dx = a[1] > bx2 ? a[1] - bx2 : b[1] > ax2 ? b[1] - ax2 : 0;
  const dy = a[2] > by2 ? a[2] - by2 : b[2] > ay2 ? b[2] - ay2 : 0;
  return Math.max(dx, dy);
}

function pathConnected(t) {
  const kept = t.shapes.filter(s => s[4] >= 6 && s[2] + s[4] > 40);
  const bandTop = t.spawn[1] - 8;
  const bandBot = t.spawn[1] + 24;
  const on = kept.map(s => s[2] < bandBot && s[2] + s[4] > bandTop);
  let grew = true;
  while (grew) {
    grew = false;
    for (let i = 0; i < kept.length; i++) {
      if (on[i]) continue;
      for (let j = 0; j < kept.length; j++) {
        if (on[j] && rectGap(kept[i], kept[j]) <= 2) {
          on[i] = true;
          grew = true;
          break;
        }
      }
    }
  }
  return on.every(Boolean);
}

function shiftPlan(plan, dx) {
  return plan.map(a => {
    const s = { ...a, at: a.at ? [a.at[0] + dx, a.at[1]] : a.at };
    if (a.after) s.after = [a.after[0] + dx, a.after[1]];
    return s;
  });
}

function pieceLevel(name, plan, skills, total, need, rate) {
  const t = TEMPLATES[name];
  const shapes = [
    ...BORDERS,
    ...t.shapes.map(([ty, x, y, w, h]) => [ty, x + 16, y, w, h]),
  ];
  return {
    id: 0, name, hint: '', band: 0, total, need, rate, time: 160,
    spawn: [t.spawn[0] + 16, t.spawn[1]],
    exit: [t.exit[0] + 16, t.exit[1]],
    skills,
    shapes,
    plan: shiftPlan(plan, 16),
  };
}

function counts(plan) {
  const s = {};
  for (const a of plan) s[a.skill] = (s[a.skill] || 0) + 1;
  return s;
}

function ownSkip(name, skill, n) {
  const plan = TEMPLATES[name].plan;
  return plan.length === n && plan.every(a => a.skill === skill);
}

paintFixtures();

if (LEVELS.length !== 100) fail('cave count ' + LEVELS.length);
for (let n = 1; n <= 100; n++) {
  if (LEVELS[n - 1].id !== n) fail('id ' + n);
  const raw = JSON.stringify(LEVELS[n - 1]).toLowerCase();
  if (raw.includes('lemming')) fail('lemming in cave ' + n);
  const lv = LEVELS[n - 1];
  if (lv.total < 6 || lv.total > 20) fail('crowd ' + n);
  if (n >= 51 && (lv.total < 6 || lv.total > 12)) fail('late crowd ' + n);
  if (n === 1 && lv.time < 240) fail('level 1 time');
  if ((lv.plan || []).length === 0 && n !== 1) fail('empty plan ' + n);
  if (n === 1 && (lv.plan || []).length !== 0) fail('cave 1 plan');
  if (n >= 51 && n <= 70 && lv.time > 140) fail('time 51 ' + n);
  if (n >= 71 && n <= 80 && lv.time >= 90) fail('time 71 ' + n);
  if (n >= 81 && n <= 90 && lv.time > 120) fail('time 81 ' + n);
  if (n >= 91 && n <= 99 && lv.time > 110) fail('time 91 ' + n);
  if (n === 100 && lv.time > 180) fail('time 100');
  if (n === 100 && lv.name !== 'The Last Door') fail('last name');
}

for (let n = 1; n <= 100; n++) {
  const code = makeCode(n);
  if (!/^[ABCDEFGHJKLMNPQR]{4}$/.test(code)) fail('alphabet ' + n + ' ' + code);
  const back = readCode(code);
  if (back.kind !== 'level' || back.level !== n) fail('round trip ' + n);
  const bad = code.slice(0, 3) + (code[3] === 'A' ? 'B' : 'A');
  if (readCode(bad).kind !== 'bad') fail('checksum ' + n);
}
for (const word of ['STEPPAST', 'ALLHOME', 'SOFTSTONE', 'OPENALL']) {
  const spaced = word.slice(0, 4) + ' ' + word.slice(4);
  const got = readCode(spaced.toLowerCase());
  if (got.kind !== 'word' || got.word !== word) fail('word ' + word);
  if (readCode(word).kind === 'level') fail('word as level ' + word);
}
if (readCode('ZZZZ').kind !== 'bad') fail('bad letters');

oldSelfTest();

const seenLists = new Set();
for (const [name, t] of Object.entries(TEMPLATES)) {
  if (t.w > 72) fail('width ' + name);
  if (!pathConnected(t)) fail('path ' + name);
  for (const [ty, x, y, w, h] of t.shapes) {
    if (x < 0 || x + w > t.w || y < 0 || h <= 0 || w <= 0) fail('oob ' + name);
    if (ty !== 'r' && ty !== 's') fail('type ' + name);
  }
  if (t.spawn[1] + 1 !== 101 || t.exit[1] !== t.spawn[1]) fail('feet ' + name);
  const own = counts(t.plan);
  for (const [k, v] of Object.entries(t.skills)) {
    if (own[k] !== v) fail('skill count ' + name + ' ' + k);
  }
  const total = name === 'plug' || name === 'hold' ? 6 : 6;
  const need = name === 'plug' || name === 'hold' ? 5 : 6;
  const rate = name === 'hold' ? 86 : SLOW;
  const win = play(pieceLevel(name, t.plan, { ...t.skills }, total, need, rate));
  if (!win.result.win || win.used !== t.plan.length) {
    fail(`piece ${name} home=${win.result.home}/${need} used=${win.used}/${t.plan.length}`);
  }
  for (const skill of JOBS) {
    const n = skill === 'glide' || skill === 'climb' ? 6 : 1;
    if (ownSkip(name, skill, n)) continue;
    const at = skill === 'glide' || skill === 'climb' ? [...t.spawn] : [...t.plan[0].at];
    const plan = Array.from({ length: n }, () => ({ skill, at: [...at], phase: 'job' }));
    const got = play(pieceLevel(name, plan, { [skill]: n }, total, need, rate));
    if (got.result.home >= need || got.used < 1) {
      fail(`piece ${name} job ${skill} home=${got.result.home} used=${got.used}`);
    }
  }
  if (name === 'wide') {
    const one = [{ skill: 'bridge', at: [...t.plan[0].at], phase: 'job' }];
    const got = play(pieceLevel(name, one, { bridge: 1 }, 6, 6, SLOW));
    if (got.result.home >= 6 || got.used < 1) fail('wide one bridge ' + got.result.home);
  }
  if (name === 'hold') {
    for (const skill of ['pop', 'block']) {
      const plan = [{ skill, at: [...t.plan[0].at], phase: skill }];
      const got = play(pieceLevel(name, plan, { [skill]: 1 }, 6, 5, 86));
      if (got.result.home >= 5 || got.used < 1) fail('hold ' + skill + ' ' + got.result.home);
    }
  }
}

for (let n = 11; n <= 100; n++) {
  const names = PIECE_ROWS[n - 11];
  const key = names.join('+');
  if (seenLists.has(key)) fail('dup list ' + key);
  seenLists.add(key);
  const lv = LEVELS[n - 1];
  const bare = withoutBorders(lv.shapes);
  if (!bare.left || !bare.right) fail('borders ' + n);
  const built = concatShapes(names);
  if (!sameShape(bare.out, built)) fail('concat ' + n + ' ' + key);
  if (n >= 51) {
    const got = counts(lv.plan);
    const keys = new Set([...Object.keys(got), ...Object.keys(lv.skills)]);
    for (const k of keys) {
      if ((got[k] || 0) !== (lv.skills[k] || 0)) fail('charges ' + n + ' ' + k);
    }
  }
}

const byBand = new Map();
const paintIds = [];
const paintWatch = [];
for (const level of LEVELS) {
  let watch = null;
  if (level.id >= 11) {
    watch = watchOf(withoutBorders(level.shapes).out, level.spawn, level.exit);
    paintIds.push(level.id);
    paintWatch.push(watch);
  }
  const { result, used, world } = play(level, watch);
  if (!result || !result.win || result.home < level.need) {
    fail(`cave ${level.id} ${level.name} home=${result && result.home} need=${level.need} tick=${tickOf(world)} used=${used}/${level.plan.length} kin=${JSON.stringify(listKin(world).slice(0, 6))}`);
  }
  if (tickOf(world) > level.time * 30) fail('clock ' + level.id);
  if (used !== level.plan.length) {
    fail(`plan ${level.id} used ${used}/${level.plan.length} home=${result.home}`);
  }
  const sc = score(level);
  if (!byBand.has(level.band)) byBand.set(level.band, []);
  byBand.get(level.band).push(sc);
  if (typeof homeCount(world) !== 'number') fail('home helper');
  if (typeof skillCounts(world) !== 'object') fail('skill helper');
}

const paintMasks = paintWatch.map(w => maskOf(w.rects.filter((_, k) => w.on[k])));
const badPaint = [];
for (let i = 0; i < paintMasks.length; i++) {
  for (let j = i + 1; j < paintMasks.length; j++) {
    if (samePaintMasks(paintMasks[i], paintMasks[j])) badPaint.push(paintIds[i] + ' ' + paintIds[j]);
  }
}
if (badPaint.length) fail('paint ' + badPaint.join('; '));

for (const level of LEVELS) {
  if (level.id < 51) continue;
  for (let i = 0; i < level.plan.length; i++) {
    const plan = level.plan.filter((_, j) => j !== i);
    const dropped = play({ ...level, plan });
    if (dropped.result.home >= level.need) {
      fail(`drop ${level.id} step ${i} ${level.plan[i].skill} home=${dropped.result.home}`);
    }
  }
  const kinds = Object.keys(level.skills).filter(k => level.skills[k] > 0);
  if (kinds.length < 2) continue;
  const a = level.plan[0];
  const b = kinds.find(k => k !== a.skill);
  const plan = level.plan.map((s, i) => i === 0 ? { ...s, skill: b } : { ...s });
  const skills = { ...level.skills };
  skills[a.skill] -= 1;
  skills[b] = (skills[b] || 0) + 1;
  const swapped = play({ ...level, plan, skills });
  if (swapped.used < 1 || swapped.result.home >= level.need) {
    fail(`swap ${level.id} ${a.skill}->${b} home=${swapped.result.home} used=${swapped.used}`);
  }
}

let prev = -Infinity;
const bands = [...byBand.keys()].sort((a, b) => a - b);
for (const b of bands) {
  const med = median(byBand.get(b));
  if (med < prev) fail(`median band ${b} ${med} < ${prev} :: ${byBand.get(b).map(n => n.toFixed(1)).join(',')}`);
  prev = med;
}

console.log('PASS caves=100');
