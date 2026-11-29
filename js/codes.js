// Trekkins continue code. 4 letters from ABCDEFGHJKLMNPQR (base 16, no I, no O).
// Char 0 is level % 16. Char 1 is floor(level / 16). Level is 1..100.
// Checksum byte = (lo * 7 + hi * 11 + 29) & 255.
// Char 2 is (checksum ^ 5) & 15. Char 3 is ((checksum >> 4) ^ 9 ^ lo) & 15.
// This is not the 1991 Lemmings cipher.

const ALPHA = 'ABCDEFGHJKLMNPQR';

const WORDS = {
  STEPPAST: 'STEPPAST',
  ALLHOME: 'ALLHOME',
  SOFTSTONE: 'SOFTSTONE',
  OPENALL: 'OPENALL',
};

function pack(levelId) {
  const lo = levelId % 16;
  const hi = Math.floor(levelId / 16);
  const sum = (lo * 7 + hi * 11 + 29) & 255;
  const c = (sum ^ 5) & 15;
  const d = ((sum >> 4) ^ 9 ^ lo) & 15;
  return [lo, hi, c, d];
}

export function makeCode(levelId) {
  return pack(levelId).map(n => ALPHA[n]).join('');
}

export function readCode(text) {
  const s = String(text == null ? '' : text).toUpperCase().replace(/\s+/g, '');
  if (WORDS[s]) return { kind: 'word', word: WORDS[s] };
  if (s.length !== 4) return { kind: 'bad' };
  const idx = [];
  for (const ch of s) {
    const n = ALPHA.indexOf(ch);
    if (n < 0) return { kind: 'bad' };
    idx.push(n);
  }
  const [lo, hi, c, d] = idx;
  const level = hi * 16 + lo;
  if (level < 1 || level > 100) return { kind: 'bad' };
  const expect = pack(level);
  if (c !== expect[2] || d !== expect[3]) return { kind: 'bad' };
  return { kind: 'level', level };
}
