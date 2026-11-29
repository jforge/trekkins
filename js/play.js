// Cave session. No DOM. Pass a storage object with getItem and setItem.

import { createWorld } from './sim.js';
import { LEVELS } from './levels.js';
import { readCode } from './codes.js';

export const KEY_CAVE = 'trekkins-cave';
export const KEY_MUTE = 'trekkins-mute';
export const KEY_OPEN = 'trekkins-open';
export const TICK_MS = 1000 / 30;
export const RATE_MIN = -146;
export const RATE_MAX = 100;

export function stepsPerTick(fast) {
  return fast ? 3 : 1;
}

// Spawn gap is 4 + (100 - rate). These bounds keep that gap inside 4..250.
export function clampRate(rate) {
  const n = Math.round(Number(rate));
  if (n !== n) return 0;
  if (n < RATE_MIN) return RATE_MIN;
  if (n > RATE_MAX) return RATE_MAX;
  return n;
}

export function freshSession() {
  return {
    cave: 1,
    openMax: 1,
    muted: false,
    world: createWorld(LEVELS[0]),
    forced: null,
  };
}

function readId(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!/^[0-9]+$/.test(s)) return null;
  const n = Number(s);
  if (n < 1 || n > 100) return null;
  return n;
}

function readMute(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s === '1') return true;
  if (s === '0') return false;
  return null;
}

export function loadSession(storage) {
  const session = {
    cave: 1,
    openMax: 1,
    muted: false,
    world: null,
    forced: null,
  };
  const openMax = readId(storage.getItem(KEY_OPEN));
  const cave = readId(storage.getItem(KEY_CAVE));
  const muted = readMute(storage.getItem(KEY_MUTE));
  if (openMax != null) session.openMax = openMax;
  if (muted != null) session.muted = muted;
  // A stored cave past the open set is not started. Land on the last open cave.
  const id = cave == null ? 1 : Math.min(cave, session.openMax);
  setCave(session, id);
  return session;
}

export function saveSession(session, storage) {
  storage.setItem(KEY_CAVE, String(session.cave));
  storage.setItem(KEY_OPEN, String(session.openMax));
  storage.setItem(KEY_MUTE, session.muted ? '1' : '0');
}

export function setCave(session, id) {
  if (!Number.isInteger(id) || id < 1 || id > 100 || id > session.openMax) return false;
  session.cave = id;
  session.world = createWorld(LEVELS[id - 1]);
  session.forced = null;
  return true;
}

export function noteWin(session) {
  if (session.cave < 100) {
    session.openMax = Math.min(100, Math.max(session.openMax, session.cave + 1));
  }
}

function addCharges(session) {
  const skills = session.world && session.world.skills;
  if (!skills) return;
  for (const key of Object.keys(skills)) skills[key] += 1;
}

export function applyText(session, text) {
  const code = readCode(text);
  if (code.kind === 'bad') return { ok: false, reason: 'bad' };
  if (code.kind === 'level') {
    session.openMax = Math.max(session.openMax, code.level);
    setCave(session, code.level);
    return { ok: true, reason: 'level', level: code.level };
  }
  if (code.kind === 'word' && code.word === 'STEPPAST') {
    if (session.cave >= 100) return { ok: false, reason: 'end' };
    const next = session.cave + 1;
    session.openMax = Math.max(session.openMax, next);
    setCave(session, next);
    return { ok: true, reason: 'skip', level: next };
  }
  if (code.kind === 'word' && code.word === 'ALLHOME') {
    noteWin(session);
    session.forced = 'clear';
    return { ok: true, reason: 'clear' };
  }
  if (code.kind === 'word' && code.word === 'SOFTSTONE') {
    addCharges(session);
    return { ok: true, reason: 'soft' };
  }
  if (code.kind === 'word' && code.word === 'OPENALL') {
    session.openMax = 100;
    return { ok: true, reason: 'open' };
  }
  return { ok: false, reason: 'bad' };
}
