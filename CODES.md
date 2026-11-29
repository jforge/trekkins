# Trekkins codes

Trekkins uses short codes so a player can continue on a TV. It does not use the 1991 password system.

## What the 1991 game actually did

The 1991 game had two systems.

### Access codes

- An access code is 10 letters. It is not a fixed list.
- Characters 0–6 mix the level and the percent saved. Those values are then rotated into letters.
- Character 7 is the low 4 bits of the level.
- Character 8 is the high 4 bits of the level.
- Character 9 is a checksum.
- The letter bases differ by edition. Original Lemmings bases are cited as AJHLDHBBCJ in logical order.
- A code changes when the percent saved changes.
- There are four ranks of 30 levels: Fun, Tricky, Taxing, and Mayhem.

### Cheats, and which machine they belong to

- Amiga title screen: type `fquiggly` (reported as invincibility). Type `iamnotgood` then Space (level skip). During play, keypad period or keypad Delete skips the level.
- A DOS cheat text, described as a cracked VGA build, so not every copy: password `BILLANDTED` is rejected, F1 starts the level, and numpad 5 clears it as 100%.
- Oh No! More Lemmings keeps 10-letter codes with other rank names and other letters.

Trekkins does not accept those codes. Trekkins does not contain that cipher.

## How Trekkins uses the idea

### Continue code

- A continue code is 4 letters.
- The letters store the cave number and a checksum.
- A TV can resume from that cave without an account.
- In the next slice, localStorage will also store progress.

The alphabet is `ABCDEFGHJKLMNPQR`. It has no I and no O, so the letters stay easy to read on a screen.

### Word codes

Spaces do not matter. Small letters are fine. These four words are accepted:

- `STEPPAST` — skip this cave.
- `ALLHOME` — end this cave as a clear.
- `SOFTSTONE` — add one extra charge of each job the cave already allows.
- `OPENALL` — unlock every cave.

A word is not a cave number. A continue code with a bad checksum is rejected.

### Why the words are not hidden

The words will be listed on the Codes screen. A remote cannot hunt for a hidden keyboard word.
