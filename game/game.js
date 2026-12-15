'use strict';
/* Double Take — game state, input, rendering and HUD.
   Two pictures side by side; click a difference on either one. A big
   counter always shows how many remain, a checklist on the right ticks
   each find off by name, and a magnifier (Z) zooms both pictures at
   the same spot. Eight levels, 5/7/9/11/13/15/17/19 differences (96
   in all), combo scoring with a streak indicator, a live accuracy
   readout, hints, a countdown timer, star ratings and a letter grade
   (S/A/B/C) with a confetti celebration at each level's end. The
   particle, ring and confetti effects live in effects.js. */

const canvas = document.getElementById('cv');
const g = canvas.getContext('2d');

const STAGE_W = 768, STAGE_H = 480;          // logical stage
const PANEL_SCALE = 0.78;                    // scene space -> panel pixels
const PANEL_W = 290, PANEL_H = 250;          // one picture panel on stage
const PANEL_Y = 72;
const PANEL_X = [8, 306];                    // left / right panel origins
const CHECK_X = 604, CHECK_W = 156;          // found-differences checklist
const CHECK_Y = 72, CHECK_H = 250;
const LENS_RADIUS = 54, LENS_ZOOM = 2.2;     // magnifier
// REDUCED_MOTION is declared in effects.js, loaded before this file.

/* ---------- game state ---------- */

let screen = 'title';            // title | play | complete | win | timeup
let level = 0;
let foundIds = new Set();
let score = 0, levelScore = 0, timeBonus = 0;
let timeLeft = 0, hintsLeft = 3, hintsUsed = 0, wrongClicks = 0;
let combo = 0, lastFindAt = -99;
let hintDiff = null, hintUntil = 0;
let message = '', messageUntil = 0;
let stars = Array(levelCount()).fill(0), unlockedLevel = 0;
let totalFinds = 0, totalWrong = 0;          // whole-game accuracy
let lastGrade = '', lastAccuracy = 100;      // set by completeLevel()
let frozenForShot = false, lastTickSecond = -1, nowT = 0;
let lastFoundId = null, lastFoundAt = -99;
let magnifierOn = false;
let mouseStage = { x: -999, y: -999 };       // mouse in stage coordinates
let hoverPanel = -1;                          // panel under the mouse, -1 = none
let hoverScene = { x: 0, y: 0 };              // mouse in scene coordinates

const SHOT_NAME = (new URLSearchParams(location.search)).get('shot');

function currentDiffs() { return differencesOf(level); }

function remainingCount() { return currentDiffs().length - foundIds.size; }

function startLevel(index) {
  level = index;
  foundIds = new Set();
  hintsLeft = 3; hintsUsed = 0; wrongClicks = 0; combo = 0; lastFindAt = -99;
  timeLeft = LEVELS[index].time;
  levelScore = 0; timeBonus = 0; hintDiff = null;
  clearEffects();
  lastTickSecond = -1; lastFoundId = null;
  screen = 'play';
  message = 'Find ' + LEVELS[index].diffs.length + ' differences!';
  messageUntil = nowT + 2.6;
}

function panelStageOrigin(panelIndex) {
  return { x: PANEL_X[panelIndex], y: PANEL_Y };
}

function sceneToStage(panelIndex, sceneX, sceneY) {
  const origin = panelStageOrigin(panelIndex);
  return { x: origin.x + sceneX * PANEL_SCALE, y: origin.y + sceneY * PANEL_SCALE };
}

function stageToScene(panelIndex, stageX, stageY) {
  const origin = panelStageOrigin(panelIndex);
  return { x: (stageX - origin.x) / PANEL_SCALE, y: (stageY - origin.y) / PANEL_SCALE };
}

function panelAtStage(stageX, stageY) {
  for (let i = 0; i < 2; i++) {
    if (stageX >= PANEL_X[i] && stageX < PANEL_X[i] + PANEL_W &&
        stageY >= PANEL_Y && stageY < PANEL_Y + PANEL_H) return i;
  }
  return -1;
}

/* Accuracy is finds over all clicks this level; 100% before any click. */
function levelAccuracy() {
  const clicks = foundIds.size + wrongClicks;
  return clicks === 0 ? 100 : Math.round(foundIds.size / clicks * 100);
}

function gameAccuracy() {
  const clicks = totalFinds + totalWrong;
  return clicks === 0 ? 100 : Math.round(totalFinds / clicks * 100);
}

/* Letter grade from accuracy, with time left as the tiebreak for S. */
function computeGrade(accuracy, timeFraction) {
  if (accuracy >= 95 && timeFraction >= 0.2) return 'S';
  if (accuracy >= 85) return 'A';
  if (accuracy >= 70) return 'B';
  return 'C';
}

function registerFind(diff, stageX, stageY) {
  foundIds.add(diff.id);
  totalFinds++;
  lastFoundId = diff.id; lastFoundAt = nowT;
  combo = (nowT - lastFindAt < 4) ? Math.min(combo + 1, 4) : 1;
  lastFindAt = nowT;
  const points = 100 * combo;
  score += points; levelScore += points;
  for (let p = 0; p < 2; p++) {
    const pos = sceneToStage(p, diff.x, diff.y);
    spawnRing(pos.x, pos.y);
  }
  spawnBurst(stageX, stageY);
  spawnFloater(stageX, stageY - 14, '+' + points + (combo > 1 ? '  x' + combo : ''), '#7dff9a');
  message = 'Found: ' + diff.label + '!';
  messageUntil = nowT + 2.2;
  playFindChime();
  if (hintDiff && hintDiff.id === diff.id) hintDiff = null;
  if (remainingCount() === 0) completeLevel();
}

function registerWrongClick(stageX, stageY) {
  wrongClicks++; totalWrong++; combo = 0;
  score = Math.max(0, score - 10);
  levelScore = Math.max(0, levelScore - 10);
  spawnWrongFlash(stageX, stageY);
  spawnFloater(stageX, stageY - 12, '-10', '#ff8a8a');
  message = 'Not there — keep looking!';
  messageUntil = nowT + 1.6;
  playWrongBuzz();
}

function panelClick(panelIndex, sceneX, sceneY) {
  if (screen !== 'play') return;
  // The nearest unfound difference inside its radius wins, so close
  // neighbours (the snowman's hat, nose and buttons) never steal a click.
  let diff = null, bestDist = Infinity;
  for (const d of currentDiffs()) {
    if (foundIds.has(d.id)) continue;
    const dist = Math.hypot(sceneX - d.x, sceneY - d.y);
    if (dist <= d.r + 7 && dist < bestDist) { diff = d; bestDist = dist; }
  }
  const stagePos = sceneToStage(panelIndex, sceneX, sceneY);
  if (diff) registerFind(diff, stagePos.x, stagePos.y);
  else registerWrongClick(stagePos.x, stagePos.y);
}

function completeLevel() {
  timeBonus = Math.max(0, Math.floor(timeLeft)) * 5;
  score += timeBonus; levelScore += timeBonus;
  let earned = 3;
  if (wrongClicks >= 3) earned--;
  if (hintsUsed >= 2) earned--;
  if (wrongClicks >= 6) earned--;
  earned = Math.max(1, earned);
  stars[level] = Math.max(stars[level], earned);
  unlockedLevel = Math.max(unlockedLevel, Math.min(levelCount() - 1, level + 1));
  lastAccuracy = levelAccuracy();
  lastGrade = computeGrade(lastAccuracy, Math.max(0, timeLeft) / LEVELS[level].time);
  screen = (level === levelCount() - 1) ? 'win' : 'complete';
  spawnConfetti();
  playWinArpeggio();
}

function useHint() {
  if (screen !== 'play' || hintsLeft <= 0) return;
  const open = currentDiffs().filter(d => !foundIds.has(d.id));
  if (!open.length) return;
  hintDiff = open[Math.floor(Math.random() * open.length)];
  hintUntil = nowT + 2.6;
  hintsLeft--; hintsUsed++;
  message = 'Hint: look inside the pulsing ring!';
  messageUntil = nowT + 2.2;
  playHintTone();
}

function toggleMagnifier() {
  magnifierOn = !magnifierOn;
  message = magnifierOn ? 'Magnifier on — move over a picture!' : 'Magnifier off';
  messageUntil = nowT + 1.6;
  return magnifierOn;
}

function checklistRows() {
  return currentDiffs().map(d => ({
    id: d.id,
    found: foundIds.has(d.id),
    short: d.short,
    recent: d.id === lastFoundId && nowT - lastFoundAt < 2.5,
  }));
}

/* ---------- rendering ---------- */

function drawFoundMarker(panelIndex, diff) {
  const pos = sceneToStage(panelIndex, diff.x, diff.y);
  const radius = diff.r * PANEL_SCALE * 0.72;
  g.strokeStyle = '#27ae60'; g.lineWidth = 3.2;
  g.beginPath(); g.arc(pos.x, pos.y, radius, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.3;
  g.beginPath(); g.arc(pos.x, pos.y, radius + 2.2, 0, Math.PI * 2); g.stroke();
  fillCircle(pos.x + radius * 0.68, pos.y - radius * 0.75, 7.4, '#27ae60');
  drawText('✓', pos.x + radius * 0.68, pos.y - radius * 0.75 + 0.5, 10.5, '#fff');
}

function drawHintRing(panelIndex) {
  if (!hintDiff || nowT >= hintUntil || screen !== 'play') return;
  const pos = sceneToStage(panelIndex, hintDiff.x, hintDiff.y);
  const pulse = REDUCED_MOTION ? 1 : (0.75 + 0.25 * Math.sin(nowT * 7));
  g.strokeStyle = '#f39c12'; g.lineWidth = 3.2;
  g.beginPath(); g.arc(pos.x, pos.y, hintDiff.r * PANEL_SCALE * pulse + 5, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(243,156,18,0.45)'; g.lineWidth = 2;
  g.beginPath(); g.arc(pos.x, pos.y, hintDiff.r * PANEL_SCALE * pulse + 11, 0, Math.PI * 2); g.stroke();
}

function drawPanel(panelIndex) {
  const x0 = PANEL_X[panelIndex];
  g.save();
  pathRoundRect(x0 - 3, PANEL_Y - 3, PANEL_W + 6, PANEL_H + 6, 10);
  g.fillStyle = '#fff7e8'; g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.rect(x0, PANEL_Y, PANEL_W, PANEL_H); g.clip();
  g.translate(x0, PANEL_Y);
  g.scale(PANEL_SCALE, PANEL_SCALE);
  paintScene(level, panelIndex === 1 ? modificationSet(level) : new Set());
  g.restore();
  for (const diff of currentDiffs()) {
    if (foundIds.has(diff.id)) drawFoundMarker(panelIndex, diff);
  }
  drawHintRing(panelIndex);
  drawText(panelIndex === 0 ? 'ORIGINAL' : 'SPOT THE CHANGES', x0 + PANEL_W / 2, PANEL_Y + PANEL_H + 13, 10, 'rgba(255,240,210,0.8)');
}

function drawChecklist() {
  pathRoundRect(CHECK_X, CHECK_Y, CHECK_W, CHECK_H, 10);
  g.fillStyle = 'rgba(255,247,232,0.97)'; g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.6; g.stroke();
  drawText('FOUND LIST', CHECK_X + CHECK_W / 2, CHECK_Y + 15, 12.5, '#7a3b2e');
  drawText(foundIds.size + ' / ' + currentDiffs().length, CHECK_X + CHECK_W / 2, CHECK_Y + 31, 11, '#8a6a55', 'center', 'normal');
  const rows = checklistRows();
  const rowTop = CHECK_Y + 42;
  const rowHeight = Math.min(18, (CHECK_H - 50) / rows.length);
  const rowFont = rowHeight < 14 ? 9 : 10.5;
  rows.forEach((row, i) => {
    const y = rowTop + i * rowHeight + rowHeight / 2;
    if (row.found) {
      pathRoundRect(CHECK_X + 6, y - rowHeight / 2 + 1, CHECK_W - 12, rowHeight - 2, 5);
      g.fillStyle = row.recent ? '#b8f0c8' : '#dff5e3'; g.fill();
      drawText('✓', CHECK_X + 16, y + 0.5, rowFont + 0.5, '#1e8449');
      drawText(row.short, CHECK_X + 26, y + 0.5, rowFont, '#1e5c38', 'left');
    } else {
      drawText('?', CHECK_X + 16, y + 0.5, rowFont + 0.5, '#b0a08a');
      drawText('· · ·', CHECK_X + 26, y + 0.5, rowFont, '#b0a08a', 'left');
    }
  });
}

function drawMagnifierLens(panelIndex) {
  const centre = sceneToStage(panelIndex, hoverScene.x, hoverScene.y);
  g.save();
  g.beginPath(); g.arc(centre.x, centre.y, LENS_RADIUS, 0, Math.PI * 2); g.clip();
  g.translate(centre.x, centre.y);
  g.scale(LENS_ZOOM * PANEL_SCALE, LENS_ZOOM * PANEL_SCALE);
  g.translate(-hoverScene.x, -hoverScene.y);
  paintScene(level, panelIndex === 1 ? modificationSet(level) : new Set());
  for (const diff of currentDiffs()) {
    if (!foundIds.has(diff.id)) continue;
    g.strokeStyle = '#27ae60'; g.lineWidth = 2;
    g.beginPath(); g.arc(diff.x, diff.y, diff.r * 0.72, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
  g.strokeStyle = '#f5b041'; g.lineWidth = 3.4;
  g.beginPath(); g.arc(centre.x, centre.y, LENS_RADIUS, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.4;
  g.beginPath(); g.arc(centre.x, centre.y, LENS_RADIUS + 2.6, 0, Math.PI * 2); g.stroke();
  fillCircle(centre.x, centre.y, 2.2, 'rgba(243,156,18,0.9)');
}

function drawMagnifier() {
  if (!magnifierOn || screen !== 'play' || hoverPanel < 0) return;
  drawMagnifierLens(0);
  drawMagnifierLens(1);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

const BUTTONS = [];

function drawButton(x, y, w, h, label, background, foreground, enabled) {
  pathRoundRect(x, y, w, h, 10);
  g.fillStyle = enabled ? background : '#d8cbb2'; g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1.6; g.stroke();
  drawText(label, x + w / 2, y + h / 2 + 1, 12.5, enabled ? foreground : '#9a8a72');
  BUTTONS.push({ x, y, w, h, label, enabled });
}

function drawLevelButtons(x, y, size, gap, dark) {
  for (let i = 0; i < levelCount(); i++) {
    const bx = x + i * (size + gap);
    pathRoundRect(bx, y, size, size, 9);
    g.fillStyle = i === level && !dark ? '#27ae60' : (i <= unlockedLevel ? (dark ? '#fff7e8' : '#d5e8d4') : (dark ? 'rgba(255,255,255,0.25)' : '#e5d5bd'));
    g.fill();
    drawText(String(i + 1), bx + size / 2, y + size / 2 - 6, size < 36 ? 12 : 14,
      i === level && !dark ? '#fff' : (i <= unlockedLevel ? (dark ? '#5b2a6e' : '#5b4632') : '#b8a8cc'));
    drawText('★'.repeat(stars[i]) || '·', bx + size / 2, y + size / 2 + 9, size < 36 ? 7.5 : 9, '#f39c12');
    BUTTONS.push({ x: bx, y, w: size, h: size, label: 'LEVEL' + i, enabled: i <= unlockedLevel });
  }
}

/* Title-screen level cards: number, scene name, difference count and
   stars earned; locked levels are dimmed with a padlock. */
function drawLevelCards(x, y, cardW, cardH, gap) {
  for (let i = 0; i < levelCount(); i++) {
    const bx = x + i * (cardW + gap);
    const unlocked = i <= unlockedLevel;
    pathRoundRect(bx, y, cardW, cardH, 10);
    g.fillStyle = unlocked ? '#fff7e8' : 'rgba(255,255,255,0.22)';
    g.fill();
    g.strokeStyle = unlocked ? '#e8b04b' : 'rgba(255,255,255,0.35)';
    g.lineWidth = 1.8; g.stroke();
    drawText(String(i + 1), bx + cardW / 2, y + 16, 17, unlocked ? '#5b2a6e' : '#b8a8cc');
    const words = LEVELS[i].name.split(' ');
    drawText(words[0], bx + cardW / 2, y + 34, 9.5, unlocked ? '#7a3b2e' : '#a08bb8');
    drawText(words.slice(1).join(' ') || '·', bx + cardW / 2, y + 46, 9.5, unlocked ? '#7a3b2e' : '#a08bb8');
    drawText(unlocked ? '★'.repeat(stars[i]) || '☆☆☆' : '🔒', bx + cardW / 2, y + 62, 10, '#f39c12');
    drawText(LEVELS[i].diffs.length + ' diffs', bx + cardW / 2, y + cardH - 8, 8, unlocked ? '#8a6a55' : '#a08bb8', 'center', 'normal');
    BUTTONS.push({ x: bx, y, w: cardW, h: cardH, label: 'LEVEL' + i, enabled: unlocked });
  }
}

function drawHUD() {
  // top bar
  pathRoundRect(8, 6, 752, 60, 12); g.fillStyle = 'rgba(255,247,232,0.96)'; g.fill();
  drawText('DOUBLE TAKE', 84, 23, 17, '#7a3b2e');
  drawText('Level ' + (level + 1) + ' · ' + LEVELS[level].name, 84, 45, 11, '#8a6a55', 'center', 'normal');
  // big counter pill — readable at thumbnail size
  pathRoundRect(240, 11, 288, 50, 25); g.fillStyle = '#27ae60'; g.fill();
  drawText(foundIds.size + ' OF ' + currentDiffs().length + ' FOUND', 384, 28, 20, '#ffffff');
  drawText(remainingCount() === 0 ? 'ALL FOUND!' : remainingCount() + ' TO GO', 384, 49, 13, '#d9ffe4');
  // timer + draining bar
  const lowTime = timeLeft < 30 && screen === 'play';
  drawText('⏱ ' + formatTime(timeLeft), 586, 23, 17, lowTime ? '#c0392b' : '#5b4632');
  pathRoundRect(528, 37, 116, 10, 5); g.fillStyle = '#e5d5bd'; g.fill();
  const fraction = Math.max(0, timeLeft / LEVELS[level].time);
  pathRoundRect(528, 37, 116 * fraction, 10, 5); g.fillStyle = lowTime ? '#e74c3c' : '#f5b041'; g.fill();
  drawText('SCORE ' + score, 700, 23, 15, '#7a3b2e');
  // accuracy readout + combo streak pill (lights up at streak 3+)
  drawText('ACCURACY ' + levelAccuracy() + '%', 700, 45, 10.5, '#5b4632');
  if (combo >= 2) {
    const streakHot = combo >= 3;
    pathRoundRect(652, 50, 96, 15, 7);
    g.fillStyle = streakHot ? '#e67e22' : '#f5e3c8'; g.fill();
    drawText(streakHot ? '🔥 COMBO x' + combo : 'COMBO x' + combo, 700, 58, 10, streakHot ? '#ffffff' : '#a0522d');
  }
  // bottom bar: message, controls, level select
  pathRoundRect(8, 346, 752, 126, 12); g.fillStyle = 'rgba(255,247,232,0.96)'; g.fill();
  drawText(nowT < messageUntil ? message : 'Click a difference on either picture', 384, 364, 13.5, '#7a3b2e');
  drawButton(20, 380, 110, 38, '💡 HINT (' + hintsLeft + ')', '#f5b041', '#7a4a00', screen === 'play' && hintsLeft > 0);
  drawButton(138, 380, 104, 38, '↻ RESTART', '#5dade2', '#10384f', true);
  drawButton(250, 380, 92, 38, '☰ MENU', '#af7ac5', '#33184a', true);
  drawButton(350, 380, 138, 38, magnifierOn ? '🔍 ZOOM: ON' : '🔍 ZOOM: OFF', magnifierOn ? '#27ae60' : '#e8dcc4', magnifierOn ? '#ffffff' : '#7a5a2a', screen === 'play');
  drawLevelButtons(496, 384, 28, 3, false);
  drawText('Keys: H hint · Z magnifier · R restart · 1–8 level · M mute · Enter confirm · Esc menu', 384, 448, 10.5, '#8a6a55', 'center', 'normal');
  drawText(soundMuted ? '🔇' : '🔊', 738, 364, 13, '#8a6a55');
}

function drawTitle() {
  verticalGradient(0, 0, STAGE_W, STAGE_H, [[0, '#3a2358'], [0.6, '#5b2a6e'], [1, '#7a3b5e']]);
  const starRand = mulberry32(7);
  for (let i = 0; i < 60; i++) {
    const x = starRand() * STAGE_W, y = starRand() * STAGE_H;
    drawStar(x, y, 1.6 + starRand() * 2.2, 'rgba(255,255,255,' + (0.25 + starRand() * 0.5) + ')');
  }
  drawText('DOUBLE TAKE', STAGE_W / 2, 66, 50, '#ffe9a8');
  drawText('S P O T   T H E   D I F F E R E N C E', STAGE_W / 2, 102, 16, '#ffb3d9');
  drawText('Eight pictures, 96 sneaky changes. Find them all before the clock runs out!', STAGE_W / 2, 128, 13.5, '#e8d8f8', 'center', 'normal');
  // mini demo panels (Beach Boardwalk — the bright level 8 scene),
  // clipped to their frames so foreground shapes stay inside
  g.save(); g.beginPath(); g.rect(238, 144, SCENE_W * 0.38, SCENE_H * 0.38); g.clip();
  g.translate(238, 144); g.scale(0.38, 0.38); paintBeachBoardwalk(new Set()); g.restore();
  g.save(); g.beginPath(); g.rect(392, 144, SCENE_W * 0.38, SCENE_H * 0.38); g.clip();
  g.translate(392, 144); g.scale(0.38, 0.38); paintBeachBoardwalk(modificationSet(7)); g.restore();
  g.strokeStyle = '#ffe9a8'; g.lineWidth = 2.4;
  g.strokeRect(238, 144, SCENE_W * 0.38, SCENE_H * 0.38);
  g.strokeRect(392, 144, SCENE_W * 0.38, SCENE_H * 0.38);
  g.strokeStyle = '#27ae60'; g.lineWidth = 3;
  g.beginPath(); g.arc(238 + 200 * 0.38, 144 + 235 * 0.38, 11, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(392 + 200 * 0.38, 144 + 235 * 0.38, 11, 0, Math.PI * 2); g.stroke();
  drawButton(304, 276, 160, 42, '▶  PLAY', '#27ae60', '#ffffff', true);
  drawText('Choose a level — earn stars and an S grade on every picture:', STAGE_W / 2, 338, 12, '#d8c8f0');
  drawLevelCards(27, 350, 84, 82, 6);
  drawText('Keys: H hint · Z magnifier · R restart · 1–8 level · M mute · Enter play · Esc menu', STAGE_W / 2, 458, 10.5, 'rgba(232,216,248,0.75)', 'center', 'normal');
}

const GRADE_COLOURS = { S: '#e67e22', A: '#27ae60', B: '#2e86c1', C: '#8a6a55' };

function drawGradeBadge(grade, x, y) {
  fillCircle(x, y, 27, GRADE_COLOURS[grade] || '#8a6a55');
  g.strokeStyle = '#fff7e8'; g.lineWidth = 3;
  g.beginPath(); g.arc(x, y, 27, 0, Math.PI * 2); g.stroke();
  drawText(grade, x, y + 1, 30, '#ffffff');
  drawText('GRADE', x, y + 40, 9, '#8a6a55');
}

function drawOverlayPanel(title, lines, bigStars, grade) {
  g.fillStyle = 'rgba(24,12,36,0.55)'; g.fillRect(0, 0, STAGE_W, STAGE_H);
  pathRoundRect(194, 96, 380, 288, 18); g.fillStyle = '#fff7e8'; g.fill();
  g.strokeStyle = '#e8b04b'; g.lineWidth = 3; g.stroke();
  drawText(title, STAGE_W / 2, 140, 30, '#7a3b2e');
  if (bigStars !== null) {
    const starX = grade ? STAGE_W / 2 - 66 : STAGE_W / 2 - 52;
    for (let i = 0; i < 3; i++) drawStar(starX + i * 48, 186, 21, i < bigStars ? '#f5b041' : '#ddd0b8');
  }
  if (grade) drawGradeBadge(grade, STAGE_W / 2 + 118, 186);
  lines.forEach((line, i) => drawText(line, STAGE_W / 2, 224 + i * 24, 15, '#5b4632', 'center', i === lines.length - 1 ? 'bold' : 'normal'));
}

function totalStars() { return stars.reduce((a, b) => a + b, 0); }

function draw() {
  g.setTransform(2, 0, 0, 2, 0, 0);
  const shakePos = shakeOffset();
  g.translate(shakePos.x, shakePos.y);
  BUTTONS.length = 0;
  if (screen === 'title') { drawTitle(); return; }
  verticalGradient(0, 0, STAGE_W, STAGE_H, [[0, '#2a1c3d'], [1, '#3d2653']]);
  drawPanel(0);
  drawPanel(1);
  drawChecklist();
  drawMagnifier();
  drawHUD();
  drawEffects();
  if (screen === 'complete') {
    drawOverlayPanel('LEVEL COMPLETE!', [
      'Differences found: ' + currentDiffs().length + ' / ' + currentDiffs().length,
      'Accuracy: ' + lastAccuracy + '%   Time bonus: +' + timeBonus,
      'Wrong clicks: ' + wrongClicks + '   Hints used: ' + hintsUsed,
      'Level score: ' + levelScore,
    ], stars[level], lastGrade);
    drawButton(244, 322, 130, 42, 'NEXT ▶', '#27ae60', '#fff', true);
    drawButton(394, 322, 130, 42, '☰ MENU', '#af7ac5', '#33184a', true);
    drawConfetti();
  } else if (screen === 'win') {
    drawOverlayPanel('YOU WIN! 🏆', [
      'All ' + totalDifferences() + ' differences found!',
      'Overall accuracy: ' + gameAccuracy() + '%   Total score: ' + score,
      'Stars: ' + totalStars() + ' / ' + (levelCount() * 3),
      'Thanks for playing Double Take!',
    ], Math.min(3, Math.round(totalStars() / levelCount())), lastGrade);
    drawButton(244, 322, 130, 42, '▶ PLAY AGAIN', '#27ae60', '#fff', true);
    drawButton(394, 322, 130, 42, '☰ MENU', '#af7ac5', '#33184a', true);
    drawConfetti();
  } else if (screen === 'timeup') {
    drawOverlayPanel("TIME'S UP!", [
      'You found ' + foundIds.size + ' of ' + currentDiffs().length + ' differences.',
      'The remaining ones were hiding well!',
      'Score so far: ' + score,
    ], null);
    drawButton(244, 322, 130, 42, '↻ RETRY', '#e67e22', '#fff', true);
    drawButton(394, 322, 130, 42, '☰ MENU', '#af7ac5', '#33184a', true);
  }
}

/* ---------- main loop ---------- */

let lastFrameMs = performance.now();

function frame(ms) {
  const dt = Math.min(0.05, (ms - lastFrameMs) / 1000);
  lastFrameMs = ms;
  nowT += dt;
  if (screen === 'play' && !frozenForShot) {
    timeLeft -= dt;
    const second = Math.ceil(timeLeft);
    if (second !== lastTickSecond) {
      lastTickSecond = second;
      if (second <= 10 && second > 0) playCountdownTick();
    }
    if (timeLeft <= 0) { timeLeft = 0; screen = 'timeup'; playWrongBuzz(); }
  }
  updateEffects(dt);
  draw();
  requestAnimationFrame(frame);
}

/* ---------- input ---------- */

function eventToStage(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * STAGE_W / rect.width,
    y: (ev.clientY - rect.top) * STAGE_H / rect.height,
  };
}

function updateHover(stageX, stageY) {
  mouseStage = { x: stageX, y: stageY };
  hoverPanel = panelAtStage(stageX, stageY);
  if (hoverPanel >= 0) hoverScene = stageToScene(hoverPanel, stageX, stageY);
}

function handleStageClick(stageX, stageY) {
  for (const button of BUTTONS) {
    if (button.enabled && stageX >= button.x && stageX <= button.x + button.w &&
        stageY >= button.y && stageY <= button.y + button.h) {
      playButtonClick();
      pressButton(button.label);
      return;
    }
  }
  if (screen !== 'play') return;
  const panelIndex = panelAtStage(stageX, stageY);
  if (panelIndex < 0) return;
  const scenePos = stageToScene(panelIndex, stageX, stageY);
  panelClick(panelIndex, scenePos.x, scenePos.y);
}

function pressButton(label) {
  if (label.includes('HINT')) useHint();
  else if (label.includes('ZOOM')) toggleMagnifier();
  else if (label.includes('RESTART')) startLevel(level);
  else if (label.includes('MENU')) screen = 'title';
  else if (label.includes('PLAY AGAIN')) { score = 0; startLevel(0); }
  else if (label.includes('PLAY')) startLevel(0);
  else if (label.includes('NEXT')) startLevel(Math.min(levelCount() - 1, level + 1));
  else if (label.includes('RETRY')) startLevel(level);
  else if (label.startsWith('LEVEL')) startLevel(Number(label.slice(5)));
}

canvas.addEventListener('pointerdown', ev => {
  const pos = eventToStage(ev);
  updateHover(pos.x, pos.y);
  handleStageClick(pos.x, pos.y);
});

canvas.addEventListener('pointermove', ev => {
  const pos = eventToStage(ev);
  updateHover(pos.x, pos.y);
});

window.addEventListener('keydown', ev => {
  const key = ev.key.toLowerCase();
  if (key === 'h') useHint();
  else if (key === 'z') toggleMagnifier();
  else if (key === 'r') { if (screen !== 'title') startLevel(level); }
  else if (key === 'm') toggleSoundMuted();
  else if (key === 'escape') screen = 'title';
  else if (key === 'enter') {
    if (screen === 'title') startLevel(0);
    else if (screen === 'complete') startLevel(Math.min(levelCount() - 1, level + 1));
    else if (screen === 'win') { score = 0; startLevel(0); }
    else if (screen === 'timeup') startLevel(level);
  } else if (['1', '2', '3', '4', '5', '6', '7', '8'].includes(key)) {
    const index = Number(key) - 1;
    if (index <= unlockedLevel) startLevel(index);
  }
});

function fitCanvas() {
  const scale = Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H);
  canvas.style.width = (STAGE_W * scale) + 'px';
  canvas.style.height = (STAGE_H * scale) + 'px';
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

/* ---------- screenshot staging + test hooks ---------- */

function stageShot(name) {
  frozenForShot = true;
  setSoundMuted(true);
  if (name === 'cover') {
    stars = [3, 3, 2, 3, 2, 3, 2, 0]; unlockedLevel = 7; score = 7300;
    startLevel(7); timeLeft = 252;
    ['kite', 'sail', 'umbrella', 'cartSign', 'bucket', 'towel', 'gulls', 'roof'].forEach(id => foundIds.add(id));
    lastFoundId = 'roof'; lastFoundAt = nowT;
    wrongClicks = 1; combo = 3;
    score = 8150; levelScore = 850;
    message = 'Found: the tower roof changed colour!'; messageUntil = 1e9;
  } else if (name === 'kitchen') {
    stars = [3, 3, 2, 0, 0, 0, 0, 0]; unlockedLevel = 7; score = 2400;
    startLevel(3); timeLeft = 142;
    ['kettle', 'jars', 'cat', 'pans', 'mitt'].forEach(id => foundIds.add(id));
    lastFoundId = 'mitt'; lastFoundAt = nowT;
    wrongClicks = 2; combo = 2;
    score = 2900;
    magnifierOn = true;
    const lensPos = sceneToStage(1, 96, 196);
    updateHover(lensPos.x, lensPos.y);
    message = 'Magnifier on — spot the kettle!'; messageUntil = 1e9;
  } else if (name === 'hint') {
    stars = [3, 2, 0, 0, 0, 0, 0, 0]; unlockedLevel = 7; score = 1500;
    startLevel(2); timeLeft = 121;
    ['duck', 'kite', 'sign', 'frog'].forEach(id => foundIds.add(id));
    score = 1900; hintsLeft = 2; hintsUsed = 1; wrongClicks = 1;
    hintDiff = differenceById(2, 'bfly'); hintUntil = 1e9;
    message = 'Hint: look inside the pulsing ring!'; messageUntil = 1e9;
  } else if (name === 'win') {
    stars = [3, 3, 3, 2, 3, 3, 3, 3]; unlockedLevel = 7; score = 11800;
    totalFinds = 96; totalWrong = 7;
    level = 7; timeLeft = 96;
    foundIds = new Set(differencesOf(7).map(d => d.id));
    wrongClicks = 1; hintsUsed = 1;
    lastAccuracy = 95;
    lastGrade = computeGrade(lastAccuracy, 96 / LEVELS[7].time);
    screen = 'win';
    spawnConfetti();
    spawnConfetti();
  } else if (name === 'title') {
    stars = [3, 2, 3, 0, 0, 0, 0, 0]; unlockedLevel = 3; screen = 'title';
  } else if (name === 'snowy') {
    stars = [3, 3, 3, 2, 3, 3, 0, 0]; unlockedLevel = 7; score = 7600;
    startLevel(6); timeLeft = 214;
    ['roof', 'sign', 'sled', 'smoke', 'lamp'].forEach(id => foundIds.add(id));
    lastFoundId = 'lamp'; lastFoundAt = nowT;
    wrongClicks = 1; combo = 3;
    score = 8200; levelScore = 600;
    message = 'Found: the lamp changed colour!'; messageUntil = 1e9;
  } else if (name === 'market') {
    startLevel(0); timeLeft = 84;
    ['sign', 'cat'].forEach(id => foundIds.add(id));
    score = 200;
    message = 'Found: the cat is gone!'; messageUntil = 1e9;
  }
}

window.__std = {
  state: () => ({
    screen, level, found: foundIds.size, total: currentDiffs().length,
    score, timeLeft: Math.round(timeLeft), hintsLeft, wrong: wrongClicks,
    stars: [...stars], unlocked: unlockedLevel, magnifier: magnifierOn,
    accuracy: levelAccuracy(), gameAccuracy: gameAccuracy(),
    combo, grade: lastGrade, confetti: confetti.length,
    levels: levelCount(), totalDiffs: totalDifferences(),
  }),
  startLevel: i => { unlockedLevel = levelCount() - 1; startLevel(i); },
  unlockAll: () => { unlockedLevel = levelCount() - 1; },
  click: (panel, sceneX, sceneY) => {
    const pos = sceneToStage(panel, sceneX, sceneY);
    handleStageClick(pos.x, pos.y);
  },
  diffs: () => currentDiffs().map(d => ({ id: d.id, x: d.x, y: d.y, r: d.r, found: foundIds.has(d.id) })),
  hint: () => useHint(),
  setTime: s => { timeLeft = s; },
  panelOrigin: () => ({ x: PANEL_X, y: PANEL_Y, w: PANEL_W, h: PANEL_H, scale: PANEL_SCALE }),
  checklist: () => checklistRows(),
  magnifier: () => ({
    on: magnifierOn,
    hoverPanel,
    sceneX: Math.round(hoverScene.x), sceneY: Math.round(hoverScene.y),
    mirrorPanel: hoverPanel >= 0 ? 1 - hoverPanel : -1,
    mirrorSceneX: Math.round(hoverScene.x), mirrorSceneY: Math.round(hoverScene.y),
  }),
  setMagnifier: (on, panel, sceneX, sceneY) => {
    magnifierOn = !!on;
    const pos = sceneToStage(panel, sceneX, sceneY);
    updateHover(pos.x, pos.y);
  },
  toggleMagnifier: () => toggleMagnifier(),
  canvasRect: () => {
    const rect = canvas.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  },
  /* Count the canvas fill/stroke/text primitives one scene paint
     issues, so the play-test can prove scene density. */
  countPrimitives: (levelIndex) => {
    let count = 0;
    const methods = ['fill', 'fillRect', 'stroke', 'fillText', 'strokeRect'];
    const originals = {};
    for (const method of methods) {
      originals[method] = g[method];
      g[method] = function (...args) { count++; return originals[method].apply(this, args); };
    }
    try { paintScene(levelIndex, new Set()); }
    finally { for (const method of methods) g[method] = originals[method]; }
    return count;
  },
};

if (SHOT_NAME) stageShot(SHOT_NAME);
requestAnimationFrame(frame);
