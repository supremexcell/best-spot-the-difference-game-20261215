# Double Take — the best spot the difference game

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/supremexcell/best-spot-the-difference-game-20261215/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/supremexcell/best-spot-the-difference-game-20261215/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Entry for the [make.fun](https://make.fun) bounty
**[best-spot-the-difference-game-20261215-0400](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)** —
$100 shared by the top 50, entries close 16 Dec 2026 04:00 UTC. A
complete, original spot-the-difference game that plays offline in a
desktop browser from its own static files.

## The game

**Double Take** — eight hand-drawn scenes, each shown twice side by side,
with sneaky changes hidden in the right-hand picture (96 differences in
all, ramping 5 / 7 / 9 / 11 / 13 / 15 / 17 / 19):

1. **Morning Market** (2:00) — 5 differences: the sun is gone, the sign
   flips from PASAR PAGI to PASAR SORE, the middle awning changes colour,
   the price tag goes 5K → 8K, and the cat has wandered off.
2. **The Workshop** (2:30) — 7 differences: a new clock time, the poster
   word changes, the toolbox turns green, a mug appears, the screwdriver
   vanishes, a tyre goes missing, and the lamp grows.
3. **Park & Pond** (3:00) — 9 differences: a duck is gone, the kite
   changes colour, a lily pad is missing, the sign flips, a butterfly
   appears, two apples vanish, the frog is gone, the bench cushion
   changes colour, and a cloud covers the sun.
4. **Cozy Kitchen** (3:30) — 11 differences: kettle colour, a fridge
   magnet, a shelf jar, the cat, the rug pattern, a missing apple, a
   hanging pan, the calendar day, the plant pot, an oven mitt, and the
   wall picture.
5. **Harbor at Dusk** (4:00) — 13 differences: the sun is gone, the moon
   appeared, the lighthouse beam lit up, a gull appeared, the sail
   changed colour, the boat flag is gone, a buoy is missing, the harbour
   sign changed, a barrel is missing, the fisherman's hat changed, the
   lantern changed colour, the cat is gone, and the anchor grew.
6. **Lantern Night Market** (4:30) — 15 differences: the moon appeared,
   the sign flipped from PASAR MALAM to FESTIVAL, two lanterns changed
   or vanished, the awning and banner changed, the noodle steam is
   gone, two dumplings are missing, the teapot changed colour, the
   price tag went 10K → 15K, a hat changed, the floor lantern grew, a
   dog appeared, and the cat wandered off.
7. **Snowy Village** (5:00) — 17 differences: the sun is gone, a bird
   and a tree star appeared, the chimney smoke vanished, the roof
   changed colour, an icicle is missing, a window went dark, the
   wreath is gone, the village sign changed, a cat appeared in the
   window, the lamp changed colour, the snowman's hat, nose and
   buttons changed, the sled changed colour, the footprints thinned
   out, and a gift appeared.
8. **Beach Boardwalk** (5:30) — 19 differences: the sun is gone, another
   gull appeared, the kite changed colour and lost two tail bows, the
   big sail changed colour, the small sail shrank, the lifeguard tower
   lost its flag and changed its roof, the umbrella stripes changed,
   the ice-cream cart sign flipped from ES KRIM to GELATO, the scoop
   changed colour, the far umbrella changed colour, a coconut vanished,
   the bucket changed colour, the sandcastle flag is gone, a starfish
   and a crab appeared, the towel pattern changed, and the beach ball
   changed colour.

Click a difference on EITHER picture to mark it — a green ring and check
appear on both. A big counter in the top bar always reads "n OF m FOUND ·
k TO GO", a live accuracy percentage tracks your clicking, a combo
streak pill lights up at three fast finds in a row, and a FOUND LIST
checklist beside the pictures ticks each find off by name (unfound
differences stay hidden as "?" rows). A magnifier (Z key or the ZOOM
button) zooms both pictures at the same spot for close inspection.
There is a countdown timer with a draining bar (red and ticking under
10 seconds), 3 hints per level (a pulsing amber ring on an unfound
difference), +100 points per find with a combo multiplier for fast
consecutive finds, −10 and a shake for a wrong click, a +5-per-second
time bonus, star ratings and an S/A/B/C letter grade (from accuracy
and time left) with a confetti celebration at each level's end, a
level-select title screen with eight scene cards, and a win screen.
Keys: H hint, Z magnifier, R restart, 1–8 level, M mute, Enter
confirm, Esc menu. Sound effects are tiny WebAudio bleeps generated
in code. The source is split by job: `game/differences.js`
(difference data), `game/effects.js` (particle bursts, rings and
confetti), `game/scenes.js` (scene painters), `game/audio.js`
(WebAudio bleeps), `game/game.js` (state, input, HUD, checklist,
magnifier), with `game/index.html` as the shell.

## Originality

Everything is original: the name, the scenes, the art and the sounds.
All art is drawn procedurally in canvas 2D from vector shapes — no
photos, no external assets, no fetched fonts or audio. Differences are
data (position, radius, label) that drive both the altered rendering and
the click detection, and every scene uses a fixed seed so it renders
identically on every run.

## The program

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `$MAKEFUN_OUTPUT_DIR` (or `/output`), byte-verifies
every copied file against its source with a sha256 compare, and writes
`dossier.json` via the vendored `vendor/makefun-game.ts`. It never
deletes the output directory itself, only its contents.

Play locally: `node serve.ts`, then open http://127.0.0.1:8080 — or open
`game/index.html` in desktop Chrome. No network is ever requested.

## Screenshots

Real renders of the game's own code, taken in headless Chrome at
768×480 (device scale 2):

- `screenshots/1-cover.jpg` — Level 8 (Beach Boardwalk) mid-game:
  8 of 19 found, 11 to go, accuracy 89%, combo streak lit, checklist
  ticking
- `screenshots/2-kitchen.jpg` — Level 4 with the magnifier zooming both
  pictures: 5 of 11 found, 6 to go
- `screenshots/3-hint.jpg` — Level 3 with a hint ring pulsing
- `screenshots/4-win.jpg` — the win screen over Beach Boardwalk: all 96
  differences found, S grade, confetti falling

## License

MIT — see `LICENSE`.
