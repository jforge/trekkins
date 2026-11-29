// Page view. AudioContext is created only inside a click or pointerdown handler.

import {
  TICK_MS,
  stepsPerTick,
  clampRate,
  loadSession,
  saveSession,
  applyText,
  setCave,
  noteWin,
} from './play.js';
import { makeCode } from './codes.js';
import {
  stepWorld,
  assignAt,
  armNuke,
  homeCount,
  skillCounts,
  tickOf,
  listKin,
  WORLD_W,
  WORLD_H,
  WATER_Y,
} from './sim.js';

const ALPHA = 'ABCDEFGHJKLMNPQR';
const STEP = 4;

const ST_VAR = {
  walk: '--hl-walk',
  fall: '--hl-fall',
  block: '--hl-block',
  bridge: '--hl-bridge',
  tunnel: '--hl-tunnel',
  dig: '--hl-dig',
  mine: '--hl-mine',
  pop: '--hl-pop',
  home: '--hl-home',
  splat: '--hl-splat',
};

const store = {
  getItem(key) {
    try { return localStorage.getItem(key); }
    catch (err) { return null; }
  },
  setItem(key, value) {
    try { localStorage.setItem(key, value); }
    catch (err) { /* private mode has no store */ }
  },
};

const session = loadSession(store);
const playView = document.getElementById('view-play');
const codesView = document.getElementById('view-codes');
const link = document.getElementById('link');
const caveNum = document.getElementById('cave-num');
const caveName = document.getElementById('cave-name');
const statusEl = document.getElementById('status');
const outcomeEl = document.getElementById('outcome');
const hintEl = document.getElementById('hint');
const jobNameEl = document.getElementById('job-name');
const codeNow = document.getElementById('code-now');
const codeBuffer = document.getElementById('code-buffer');
const codeResult = document.getElementById('code-result');
const jobButtons = [...document.querySelectorAll('[data-job]')];
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');
const pauseBtn = document.querySelector('[data-act="pause"]');
const fastBtn = document.querySelector('[data-act="fast"]');
const muteBtn = document.getElementById('mute');
const backBtn = document.getElementById('back');
const openCodesBtn = document.getElementById('open-codes');
const canvas = document.getElementById('cave');

canvas.width = WORLD_W;
canvas.height = WORLD_H;
const ctx = canvas.getContext('2d', { alpha: false });
ctx.imageSmoothingEnabled = false;
const img = ctx.createImageData(WORLD_W, WORLD_H);
const px = img.data;
for (let i = 3; i < px.length; i += 4) px[i] = 255;

let selected = 'block';
let cursorX = 160;
let cursorY = 88;
let paused = false;
let fast = false;
let buffer = '';
let codeNote = '';
let winNoted = false;
let lossNoted = false;
let acc = 0;
let last = 0;
let clockOn = false;
let audioCtx = null;

const rgbCache = new Map();

function armAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
}

function beep(freq, ms) {
  if (session.muted || !audioCtx) return;
  const dur = Math.min(120, ms) / 1000;
  try {
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.04, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch (err) { /* ignore a beep the device cannot play */ }
}

document.addEventListener('pointerdown', armAudio, true);
document.addEventListener('click', armAudio, true);

function remember() {
  saveSession(session, store);
}

function beginCave() {
  winNoted = false;
  lossNoted = false;
  acc = 0;
}

function chooseJob() {
  const counts = skillCounts(session.world);
  if ((counts[selected] || 0) > 0) return;
  const next = jobButtons.find((btn) => (counts[btn.dataset.job] || 0) > 0);
  selected = next ? next.dataset.job : 'block';
}

function nudge(dx, dy) {
  cursorX = Math.min(WORLD_W - 1, Math.max(0, cursorX + dx));
  cursorY = Math.min(WORLD_H - 1, Math.max(0, cursorY + dy));
}

function go(id) {
  if (!setCave(session, id)) return;
  paused = false;
  beginCave();
  chooseJob();
  remember();
}

function restart() {
  setCave(session, session.cave);
  paused = false;
  beginCave();
  chooseJob();
}

function keysNow() {
  return { cave: session.cave, openMax: session.openMax, muted: session.muted };
}

function keysChanged(before) {
  return before.cave !== session.cave
    || before.openMax !== session.openMax
    || before.muted !== session.muted;
}

function apply(text) {
  const before = keysNow();
  const result = applyText(session, text);
  if (result.reason === 'level' || result.reason === 'skip') {
    paused = false;
    beginCave();
    chooseJob();
  }
  if (keysChanged(before)) remember();
  codeNote = reasonText(result);
  if (result.ok) beep(720, 80);
  else beep(160, 80);
}

function reasonText(result) {
  if (result.reason === 'level' || result.reason === 'skip') return 'Cave ' + result.level;
  if (result.reason === 'end') return 'Last cave';
  if (result.reason === 'clear') return 'Clear';
  if (result.reason === 'soft') return 'Charges added';
  if (result.reason === 'open') return 'Every cave open';
  return 'Bad code';
}

function pushLetter(ch) {
  if (buffer.length >= 16) return;
  if (ALPHA.indexOf(ch) < 0) return;
  buffer += ch;
}

function showCodes() {
  playView.hidden = true;
  codesView.hidden = false;
  backBtn.focus();
}

function showPlay() {
  codesView.hidden = true;
  playView.hidden = false;
  openCodesBtn.focus();
}

function onClick(event) {
  const from = event.target && event.target.closest ? event.target : null;
  const btn = from ? from.closest('button') : null;
  if (!btn || btn.disabled) return;
  if (btn.dataset.job) {
    selected = btn.dataset.job;
    return;
  }
  if (btn.dataset.letter) {
    pushLetter(btn.dataset.letter);
    return;
  }
  if (btn.dataset.word) {
    apply(btn.dataset.word);
    return;
  }
  const act = btn.dataset.act;
  if (act === 'up') nudge(0, -STEP);
  else if (act === 'down') nudge(0, STEP);
  else if (act === 'left') nudge(-STEP, 0);
  else if (act === 'right') nudge(STEP, 0);
  else if (act === 'assign') {
    const hit = assignAt(session.world, selected, cursorX, cursorY);
    beep(hit ? 660 : 180, hit ? 60 : 40);
  } else if (act === 'pause') paused = !paused;
  else if (act === 'fast') fast = !fast;
  else if (act === 'rate-down') {
    session.world.rate = clampRate(session.world.rate - 10);
    beep(520, 40);
  } else if (act === 'rate-up') {
    session.world.rate = clampRate(session.world.rate + 10);
    beep(520, 40);
  } else if (act === 'restart') restart();
  else if (act === 'nuke') {
    armNuke(session.world);
    beep(220, 90);
  } else if (act === 'mute') {
    session.muted = !session.muted;
    remember();
  } else if (act === 'prev') go(session.cave - 1);
  else if (act === 'next') go(session.cave + 1);
  else if (act === 'codes') showCodes();
  else if (act === 'back') showPlay();
  else if (act === 'code-clear') buffer = '';
  else if (act === 'code-enter') apply(buffer);
}

document.addEventListener('click', onClick);

document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (codesView.hidden) return;
  if (event.key.length !== 1) return;
  pushLetter(event.key.toUpperCase());
});

function canStep() {
  if (paused || playView.hidden || session.forced) return false;
  if (!session.world || session.world.done) return false;
  return true;
}

function advance() {
  if (!canStep()) {
    acc = 0;
    return;
  }
  let spins = 0;
  while (acc >= TICK_MS && spins < 8) {
    acc -= TICK_MS;
    spins += 1;
    const n = stepsPerTick(fast);
    for (let i = 0; i < n; i += 1) {
      if (session.world.done || session.forced) break;
      stepWorld(session.world);
    }
    if (session.world.done || session.forced) {
      acc = 0;
      break;
    }
  }
}

function noteOutcome() {
  const result = session.world && session.world.result;
  if (!result || session.forced === 'clear') return;
  if (result.win) {
    if (winNoted) return;
    winNoted = true;
    noteWin(session);
    remember();
    beep(880, 100);
    return;
  }
  if (lossNoted) return;
  lossNoted = true;
  beep(140, 120);
}

function linkState() {
  const result = session.world && session.world.result;
  const lost = session.forced !== 'clear' && result && result.done && !result.win;
  if (lost) return 'lost';
  if (paused || playView.hidden) return 'wait';
  return 'up';
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function updateHud() {
  const world = session.world;
  const level = world.level;
  const state = linkState();
  link.dataset.state = state;
  setText(link, state === 'lost' ? 'LOST' : state === 'wait' ? (paused ? 'PAUSED' : 'WAIT') : 'LINK');
  setText(caveNum, String(session.cave));
  setText(caveName, level.name);
  const left = Math.max(0, level.time - tickOf(world) / 30);
  const shown = (Math.floor(left * 10) / 10).toFixed(1);
  const bits = [
    'HOME ' + homeCount(world),
    'NEED ' + level.need,
    'TIME ' + shown,
    'RATE ' + world.rate,
  ];
  if (fast) bits.push('FAST');
  if (session.muted) bits.push('MUTED');
  if (paused) bits.push('PAUSED');
  setText(statusEl, bits.join(' · '));
  let word = '';
  let cls = 'hl-outcome';
  if (session.forced === 'clear' || (world.result && world.result.win)) {
    word = 'Clear';
    cls = 'hl-outcome pi-fresh';
  } else if (world.result && !world.result.win) {
    word = 'Lost';
    cls = 'hl-outcome pi-bad';
  }
  if (outcomeEl.className !== cls) outcomeEl.className = cls;
  setText(outcomeEl, word);
  setText(hintEl, level.hint || '');
  chooseJob();
  const counts = skillCounts(world);
  for (const btn of jobButtons) {
    const id = btn.dataset.job;
    const n = counts[id] || 0;
    const label = btn.dataset.label + ' ' + n;
    setText(btn, label);
    btn.disabled = n <= 0;
    const on = id === selected;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('pi-picked', on);
  }
  const jobLabel = jobButtons.find((btn) => btn.dataset.job === selected);
  setText(jobNameEl, jobLabel ? jobLabel.dataset.label : selected);
  prevBtn.disabled = session.cave <= 1;
  nextBtn.disabled = session.cave + 1 > session.openMax;
  pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
  fastBtn.setAttribute('aria-pressed', fast ? 'true' : 'false');
  muteBtn.setAttribute('aria-pressed', session.muted ? 'true' : 'false');
  setText(codeNow, makeCode(session.cave));
  setText(codeBuffer, buffer || '—');
  setText(codeResult, codeNote);
}

function rgbOf(name) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const hit = rgbCache.get(name);
  if (hit && hit.raw === raw) return hit.rgb;
  const rgb = hexRgb(raw);
  rgbCache.set(name, { raw, rgb });
  return rgb;
}

function hexRgb(raw) {
  let h = raw.charAt(0) === '#' ? raw.slice(1) : raw;
  if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
  const n = Number.parseInt(h, 16);
  if (!Number.isFinite(n) || h.length !== 6) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function plot(x, y, rgb) {
  if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return;
  const i = (y * WORLD_W + x) * 4;
  px[i] = rgb[0];
  px[i + 1] = rgb[1];
  px[i + 2] = rgb[2];
}

function stamp(x, y, rgb) {
  const x0 = x - 1;
  const y0 = y - 2;
  for (let dy = 0; dy < 3; dy += 1) {
    for (let dx = 0; dx < 3; dx += 1) plot(x0 + dx, y0 + dy, rgb);
  }
}

function paint() {
  const world = session.world;
  if (!world || !world.M) return;
  const air = rgbOf('--hl-air');
  const dirt = rgbOf('--hl-dirt');
  const steel = rgbOf('--hl-steel');
  const water = rgbOf('--hl-water');
  const M = world.M;
  for (let y = 0; y < WORLD_H; y += 1) {
    const row = y * WORLD_W;
    const wet = y >= WATER_Y;
    for (let x = 0; x < WORLD_W; x += 1) {
      const t = M[row + x];
      const c = t === 1 ? dirt : t === 2 ? steel : wet ? water : air;
      const i = (row + x) * 4;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
    }
  }
  const door = rgbOf('--hl-door');
  const exit = world.exit;
  if (exit) {
    const ex = exit[0] | 0;
    const ey = exit[1] | 0;
    for (let dy = -6; dy <= 0; dy += 1) {
      plot(ex, ey + dy, door);
      plot(ex - 1, ey + dy, door);
    }
  }
  const kin = listKin(world);
  for (const c of kin) {
    const name = ST_VAR[c.st] || '--hl-walk';
    stamp(c.x | 0, c.y | 0, rgbOf(name));
  }
  const cursor = rgbOf('--hl-cursor');
  const cx = cursorX | 0;
  const cy = cursorY | 0;
  for (let i = -4; i <= 4; i += 1) {
    plot(cx + i, cy, cursor);
    plot(cx, cy + i, cursor);
  }
  ctx.putImageData(img, 0, 0);
}

function frame(now) {
  if (!clockOn) {
    clockOn = true;
    last = now;
  } else {
    let dt = now - last;
    last = now;
    if (dt > 100) dt = 100;
    if (dt < 0) dt = 0;
    if (canStep()) acc += dt;
    advance();
    noteOutcome();
  }
  paint();
  updateHud();
  requestAnimationFrame(frame);
}

chooseJob();
updateHud();
paint();
requestAnimationFrame(frame);
