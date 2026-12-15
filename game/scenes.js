'use strict';
/* Double Take — scene painters.
   Eight hand-drawn canvas scenes in a 372x320 coordinate space. Each
   painter takes the set of difference ids that are "switched on" for
   the right-hand picture: an empty set paints the original, the full
   set paints the altered copy. Scattered detail uses a seeded RNG so
   both panels scatter identically and every render is the same. */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- drawing helpers (one clear job each) ---------- */

function pathRoundRect(x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fillRectC(x, y, w, h, colour) { g.fillStyle = colour; g.fillRect(x, y, w, h); }

function fillCircle(x, y, r, colour) {
  g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

function fillEllipse(x, y, rx, ry, colour) {
  g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
}

function fillTriangle(x1, y1, x2, y2, x3, y3, colour) {
  g.fillStyle = colour; g.beginPath();
  g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.closePath(); g.fill();
}

function fillQuad(x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  g.fillStyle = colour; g.beginPath();
  g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4); g.closePath(); g.fill();
}

function strokeLine(x1, y1, x2, y2, colour, width) {
  g.strokeStyle = colour; g.lineWidth = width || 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}

function drawText(text, x, y, size, colour, align, weight) {
  g.fillStyle = colour;
  g.font = (weight || 'bold') + ' ' + size + 'px Verdana,Geneva,sans-serif';
  g.textAlign = align || 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

function groundShadow(x, y, rx) { fillEllipse(x, y, rx, rx * 0.28, 'rgba(60,30,20,0.18)'); }

/* Soft elliptical drop shadow: two stacked translucent ellipses so a
   big object sits ON the ground instead of floating over it. Drawn
   before the object itself, so it can never cover a difference. */
function drawSoftShadow(x, y, rx, ry) {
  fillEllipse(x, y, rx, ry, 'rgba(40,25,15,0.16)');
  fillEllipse(x, y, rx * 0.72, ry * 0.7, 'rgba(40,25,15,0.16)');
  fillEllipse(x, y, rx * 0.44, ry * 0.46, 'rgba(40,25,15,0.14)');
}

/* Named sky/wall gradient: top colour, horizon colour, foot colour. */
function skyGradient(topColour, midColour, footColour) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, topColour], [0.55, midColour], [1, footColour]]);
}

/* Subtle vignette painted over the background only (call it right
   after the sky/ground, before objects): the panel edges deepen so
   the bright centre reads first, even at thumbnail size. */
function sceneVignette(edgeColour) {
  const grad = g.createRadialGradient(SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.42, SCENE_W / 2, SCENE_H / 2, SCENE_W * 0.72);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, edgeColour);
  g.fillStyle = grad; g.fillRect(0, 0, SCENE_W, SCENE_H);
}

/* Foreground layer: larger, darker near-shapes hugging the bottom
   corners (leaves, rocks, shells, snow) so the panel reads with
   depth. `kind` picks the corner dressing; every shape stays in the
   outer 34px at the bottom, clear of every difference radius. */
function foregroundLayer(kind) {
  if (kind === 'leaves') {
    fillEllipse(8, 322, 34, 15, 'rgba(35,95,45,0.85)');
    fillEllipse(364, 324, 36, 16, 'rgba(35,95,45,0.85)');
    fillEllipse(30, 316, 18, 9, 'rgba(60,140,70,0.8)');
    fillEllipse(342, 317, 18, 9, 'rgba(60,140,70,0.8)');
    fillCircle(14, 310, 3.2, '#ff8fab'); fillCircle(358, 311, 3.2, '#ffd166');
  } else if (kind === 'rocks') {
    fillEllipse(10, 324, 32, 14, 'rgba(90,70,55,0.8)');
    fillEllipse(362, 325, 34, 15, 'rgba(90,70,55,0.8)');
    fillEllipse(30, 318, 15, 8, 'rgba(120,95,70,0.75)');
    fillEllipse(344, 318, 15, 8, 'rgba(120,95,70,0.75)');
  } else if (kind === 'snow') {
    fillEllipse(8, 324, 36, 14, 'rgba(255,255,255,0.92)');
    fillEllipse(364, 325, 38, 15, 'rgba(255,255,255,0.92)');
    fillEllipse(34, 318, 17, 8, 'rgba(230,244,252,0.9)');
    fillEllipse(340, 318, 17, 8, 'rgba(230,244,252,0.9)');
  } else if (kind === 'shells') {
    fillEllipse(10, 324, 34, 15, 'rgba(222,184,120,0.9)');
    fillEllipse(362, 325, 36, 16, 'rgba(222,184,120,0.9)');
    fillEllipse(24, 312, 6, 3.4, '#fff3d6'); fillEllipse(350, 313, 6, 3.4, '#ffd9e8');
    fillCircle(36, 316, 2.6, '#ff9f68'); fillCircle(338, 317, 2.6, '#7fe8dc');
  } else if (kind === 'planks') {
    fillEllipse(10, 324, 34, 14, 'rgba(70,45,25,0.8)');
    fillEllipse(362, 325, 36, 15, 'rgba(70,45,25,0.8)');
    strokeLine(0, 316, 40, 316, 'rgba(40,25,12,0.5)', 2.4);
    strokeLine(332, 317, 372, 317, 'rgba(40,25,12,0.5)', 2.4);
  } else if (kind === 'floor') {
    fillEllipse(10, 325, 34, 14, 'rgba(120,80,45,0.75)');
    fillEllipse(362, 326, 36, 15, 'rgba(120,80,45,0.75)');
    fillEllipse(28, 318, 14, 7, 'rgba(150,105,60,0.7)');
    fillEllipse(346, 319, 14, 7, 'rgba(150,105,60,0.7)');
  }
}

function verticalGradient(x, y, w, h, stops) {
  const grad = g.createLinearGradient(x, y, x, y + h);
  for (const stop of stops) grad.addColorStop(stop[0], stop[1]);
  g.fillStyle = grad; g.fillRect(x, y, w, h);
}

function drawCloud(x, y, scale, colour) {
  fillEllipse(x, y, 26 * scale, 11 * scale, colour);
  fillEllipse(x - 16 * scale, y + 3 * scale, 17 * scale, 8 * scale, colour);
  fillEllipse(x + 17 * scale, y + 3 * scale, 18 * scale, 8 * scale, colour);
  fillEllipse(x + 2 * scale, y - 6 * scale, 16 * scale, 9 * scale, colour);
}

function drawBird(x, y, scale, colour) {
  g.strokeStyle = colour; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.arc(x - 5 * scale, y, 5 * scale, Math.PI * 1.15, Math.PI * 1.95); g.stroke();
  g.beginPath(); g.arc(x + 5 * scale, y, 5 * scale, Math.PI * 1.05, Math.PI * 1.85); g.stroke();
}

function drawStar(x, y, r, colour) {
  g.fillStyle = colour; g.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath(); g.fill();
}

function drawCat(x, y, scale, fur, stripe) {
  fillEllipse(x, y, 13 * scale, 9 * scale, fur);
  fillCircle(x + 10 * scale, y - 9 * scale, 7.5 * scale, fur);
  fillTriangle(x + 5 * scale, y - 15 * scale, x + 8 * scale, y - 21 * scale, x + 10 * scale, y - 14 * scale, fur);
  fillTriangle(x + 12 * scale, y - 15 * scale, x + 16 * scale, y - 21 * scale, x + 17 * scale, y - 13 * scale, fur);
  g.strokeStyle = fur; g.lineWidth = 3.4 * scale; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 11 * scale, y + 2 * scale);
  g.quadraticCurveTo(x - 20 * scale, y - 4 * scale, x - 17 * scale, y - 13 * scale); g.stroke();
  if (stripe) {
    strokeLine(x - 4 * scale, y - 7 * scale, x - 4 * scale, y + 2 * scale, stripe, 2 * scale);
    strokeLine(x + 2 * scale, y - 8 * scale, x + 2 * scale, y + 2 * scale, stripe, 2 * scale);
  }
  fillCircle(x + 13 * scale, y - 10 * scale, 1.3 * scale, '#2b2b2b');
  fillCircle(x + 8 * scale, y - 10 * scale, 1.3 * scale, '#2b2b2b');
}

function drawDog(x, y, scale, fur) {
  fillEllipse(x, y, 14 * scale, 8 * scale, fur);
  fillCircle(x + 13 * scale, y - 7 * scale, 6.5 * scale, fur);
  fillEllipse(x + 10 * scale, y - 11 * scale, 3 * scale, 5 * scale, '#6b4226');
  strokeLine(x - 13 * scale, y - 3 * scale, x - 19 * scale, y - 10 * scale, fur, 3 * scale);
  fillRectC(x - 10 * scale, y + 5 * scale, 4 * scale, 7 * scale, fur);
  fillRectC(x + 7 * scale, y + 5 * scale, 4 * scale, 7 * scale, fur);
  fillCircle(x + 15 * scale, y - 8 * scale, 1.2 * scale, '#2b2b2b');
}

function drawPerson(x, y, scale, shirt, pants, skin, hat) {
  groundShadow(x, y + 2, 11 * scale);
  fillRectC(x - 6 * scale, y - 16 * scale, 5 * scale, 16 * scale, pants);
  fillRectC(x + 1.5 * scale, y - 16 * scale, 5 * scale, 16 * scale, pants);
  pathRoundRect(x - 8 * scale, y - 34 * scale, 16 * scale, 20 * scale, 4 * scale);
  g.fillStyle = shirt; g.fill();
  strokeLine(x - 8 * scale, y - 30 * scale, x - 13 * scale, y - 18 * scale, skin, 4 * scale);
  strokeLine(x + 8 * scale, y - 30 * scale, x + 13 * scale, y - 20 * scale, skin, 4 * scale);
  fillCircle(x, y - 40 * scale, 6.5 * scale, skin);
  if (hat) {
    fillEllipse(x, y - 44 * scale, 10 * scale, 3 * scale, hat);
    pathRoundRect(x - 6 * scale, y - 51 * scale, 12 * scale, 7 * scale, 3 * scale);
    g.fillStyle = hat; g.fill();
  }
}

function drawAwning(x, y, w, colourA, colourB) {
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? colourA : colourB;
    g.beginPath();
    const x0 = x + i * w / 6;
    g.moveTo(x0, y); g.lineTo(x0 + w / 6, y); g.lineTo(x0 + w / 6 + 5, y + 13); g.lineTo(x0 + 5, y + 13);
    g.closePath(); g.fill();
  }
  fillRectC(x, y - 3, w, 4, '#7a4a2b');
}

function drawCrate(x, y, w, h, colour) {
  fillRectC(x, y, w, h, colour);
  fillRectC(x, y, w, 4, 'rgba(0,0,0,0.18)');
  strokeLine(x + 3, y + 3, x + w - 3, y + h - 3, 'rgba(0,0,0,0.15)', 2);
  strokeLine(x + w - 3, y + 3, x + 3, y + h - 3, 'rgba(0,0,0,0.15)', 2);
}

function drawFruitPile(x, y, r, colour, count, seed) {
  const rand = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2, dist = rand() * r * 0.75;
    const fx = x + Math.cos(angle) * dist, fy = y + Math.sin(angle) * dist * 0.4 - ((i % 3) * 2);
    fillCircle(fx, fy, r * 0.32, colour);
    fillCircle(fx - r * 0.1, fy - r * 0.12, r * 0.1, 'rgba(255,255,255,0.35)');
  }
}

function drawLampPost(x, y, height) {
  fillRectC(x - 2, y - height, 4, height, '#3c4450');
  fillCircle(x, y - height - 6, 7, '#ffd873');
  fillCircle(x, y - height - 6, 11, 'rgba(255,216,115,0.25)');
  fillRectC(x - 5, y - 3, 10, 3, '#2c333c');
}

function drawBunting(x1, y1, x2, y2, colours) {
  g.strokeStyle = 'rgba(90,60,40,0.7)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(x1, y1);
  g.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 16, x2, y2); g.stroke();
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const px = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2;
    const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + 16) + t * t * y2;
    fillTriangle(px - 6, py, px + 6, py, px, py + 11, colours[i % colours.length]);
  }
}

function drawSignBoard(x, y, w, h, word, background, foreground, size) {
  pathRoundRect(x - w / 2, y - h / 2, w, h, 5);
  g.fillStyle = background; g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.stroke();
  drawText(word, x, y + 1, size || 15, foreground);
}

function drawClockFace(x, y, r, hour, minute) {
  fillCircle(x, y, r, '#fff8ea');
  g.strokeStyle = '#5b4632'; g.lineWidth = 3;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    strokeLine(x + Math.sin(a) * (r - 4), y - Math.cos(a) * (r - 4),
               x + Math.sin(a) * (r - 1.5), y - Math.cos(a) * (r - 1.5), '#5b4632', 1.6);
  }
  const hourAngle = (hour % 12 + minute / 60) * Math.PI / 6, minuteAngle = minute * Math.PI / 30;
  strokeLine(x, y, x + Math.sin(hourAngle) * r * 0.5, y - Math.cos(hourAngle) * r * 0.5, '#333', 3);
  strokeLine(x, y, x + Math.sin(minuteAngle) * r * 0.75, y - Math.cos(minuteAngle) * r * 0.75, '#333', 2);
  fillCircle(x, y, 2.4, '#c0392b');
}

function drawFlowerPot(x, y, potColour, flowerColour) {
  fillQuad(x - 8, y, x + 8, y, x + 6, y + 12, x - 6, y + 12, potColour);
  fillEllipse(x, y - 4, 10, 6, '#3e9c4f');
  fillCircle(x - 6, y - 7, 3.2, flowerColour);
  fillCircle(x + 2, y - 9, 3.2, flowerColour);
  fillCircle(x + 7, y - 6, 3.2, flowerColour);
}

/* ---------- richness helpers: texture + foreground depth ---------- */

function drawBrickPattern(x, y, w, h, colour) {
  g.strokeStyle = colour; g.lineWidth = 1.2;
  for (let row = 0; row * 11 < h; row++) {
    const yy = y + row * 11;
    g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
    for (let col = 0; col * 22 < w; col++) {
      const xx = x + col * 22 + (row % 2 ? 11 : 0);
      if (xx < x + w) { g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 11); g.stroke(); }
    }
  }
}

function drawTilePattern(x, y, w, h, colour) {
  g.strokeStyle = colour; g.lineWidth = 1.1;
  for (let xx = x; xx <= x + w; xx += 16) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
  for (let yy = y; yy <= y + h; yy += 16) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
}

function drawRoofTiles(x, y, w, colour) {
  g.strokeStyle = colour; g.lineWidth = 1.3;
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.moveTo(x, y + i * 5); g.lineTo(x + w, y + i * 5); g.stroke();
  }
  for (let xx = x + 6; xx < x + w; xx += 12) {
    g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + 16); g.stroke();
  }
}

function drawFoliageCluster(x, y, scale, dark, light) {
  fillCircle(x, y, 9 * scale, dark);
  fillCircle(x - 8 * scale, y + 3 * scale, 7 * scale, light);
  fillCircle(x + 8 * scale, y + 3 * scale, 7 * scale, dark);
  fillCircle(x - 3 * scale, y - 5 * scale, 6 * scale, light);
  fillCircle(x + 4 * scale, y - 4 * scale, 5 * scale, light);
}

function drawWaterSparkle(seed, yTop, yBottom, count) {
  const rand = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * (SCENE_W - 24) + 6, y = yTop + rand() * (yBottom - yTop);
    strokeLine(x, y, x + 7 + rand() * 8, y, 'rgba(255,255,255,0.5)', 1.5);
    fillCircle(x + 3, y - 1.4, 1.1, 'rgba(255,255,255,0.65)');
  }
}

function drawForegroundGrass(seed, yBase) {
  const rand = mulberry32(seed);
  for (let i = 0; i < 46; i++) {
    const x = rand() * SCENE_W, y = yBase + rand() * (SCENE_H - yBase - 4);
    strokeLine(x, y, x - 3, y - 10 - rand() * 7, '#3e8c3a', 2);
    strokeLine(x + 3, y, x + 6, y - 8 - rand() * 6, '#4da34a', 2);
  }
}

function drawForegroundSilhouetteHeads(colour) {
  fillCircle(26, 330, 20, colour);
  fillCircle(346, 332, 22, colour);
  fillEllipse(120, 334, 26, 12, colour);
  fillEllipse(252, 336, 24, 11, colour);
}

function drawLantern(x, y, r, colour, glow) {
  if (glow) fillCircle(x, y, r * 1.9, glow);
  fillEllipse(x, y, r * 0.82, r, colour);
  g.strokeStyle = 'rgba(90,40,20,0.45)'; g.lineWidth = 1.2;
  g.beginPath(); g.ellipse(x, y, r * 0.5, r, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.ellipse(x, y, r * 0.82, r * 0.55, 0, 0, Math.PI * 2); g.stroke();
  fillRectC(x - r * 0.4, y - r - 2.4, r * 0.8, 3, '#7a3b2e');
  fillRectC(x - r * 0.4, y + r - 0.4, r * 0.8, 3, '#7a3b2e');
  strokeLine(x, y + r + 2, x, y + r + 9, '#e74c3c', 1.8);
  fillCircle(x, y + r + 11, 2, '#f5b041');
}

function drawLanternString(x1, y1, x2, y2, count, colours) {
  g.strokeStyle = 'rgba(20,16,40,0.8)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(x1, y1);
  g.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 18, x2, y2); g.stroke();
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const px = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2;
    const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + 18) + t * t * y2;
    strokeLine(px, py, px, py + 5, 'rgba(20,16,40,0.8)', 1.2);
    drawLantern(px, py + 13, 6.4, colours[i % colours.length], 'rgba(255,190,90,0.16)');
  }
}

function drawSnowPine(x, y, scale, withBaubles) {
  fillRectC(x - 3 * scale, y - 12 * scale, 6 * scale, 12 * scale, '#6b4226');
  fillTriangle(x - 20 * scale, y - 8 * scale, x + 20 * scale, y - 8 * scale, x, y - 38 * scale, '#2e7d4f');
  fillTriangle(x - 16 * scale, y - 28 * scale, x + 16 * scale, y - 28 * scale, x, y - 54 * scale, '#35945e');
  fillTriangle(x - 11 * scale, y - 46 * scale, x + 11 * scale, y - 46 * scale, x, y - 68 * scale, '#3fa869');
  fillEllipse(x - 8 * scale, y - 20 * scale, 8 * scale, 3 * scale, 'rgba(255,255,255,0.75)');
  fillEllipse(x + 6 * scale, y - 38 * scale, 7 * scale, 2.6 * scale, 'rgba(255,255,255,0.7)');
  fillEllipse(x, y - 60 * scale, 5 * scale, 2.2 * scale, 'rgba(255,255,255,0.8)');
  if (withBaubles) {
    fillCircle(x - 9 * scale, y - 26 * scale, 2.6 * scale, '#e74c3c');
    fillCircle(x + 8 * scale, y - 32 * scale, 2.6 * scale, '#ffd166');
    fillCircle(x - 4 * scale, y - 44 * scale, 2.4 * scale, '#5dade2');
    fillCircle(x + 5 * scale, y - 50 * scale, 2.2 * scale, '#ff8fab');
  }
}

function drawSnowHouse(x, y, w, wall, roof) {
  fillRectC(x, y, w, 44, wall);
  fillTriangle(x - 6, y + 2, x + w + 6, y + 2, x + w / 2, y - 26, roof);
  fillEllipse(x + w / 2, y - 22, w * 0.3, 4, 'rgba(255,255,255,0.85)');
  fillRectC(x + w / 2 - 8, y + 20, 16, 24, '#7a4a2b');
  fillCircle(x + w / 2 + 4, y + 32, 1.8, '#ffd166');
  fillRectC(x + 8, y + 12, 13, 13, '#ffe9a8');
  fillRectC(x + w - 21, y + 12, 13, 13, '#ffe9a8');
  strokeLine(x + 14, y + 12, x + 14, y + 25, '#a0522d', 1.6);
  strokeLine(x + w - 14, y + 12, x + w - 14, y + 25, '#a0522d', 1.6);
}

/* ================= SCENE 1: Morning Market ================= */

function paintMorningMarket(mods) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#ffe3b3'], [0.45, '#ffd9a0'], [0.72, '#f7c489'], [1, '#e8a86b']]);
  sceneVignette('rgba(140,80,30,0.13)');
  if (!mods.has('sun')) { fillCircle(326, 40, 17, '#ffdf6b'); fillCircle(326, 40, 24, 'rgba(255,223,107,0.3)'); }
  drawCloud(70, 34, 1, 'rgba(255,250,240,0.9)');
  drawCloud(200, 22, 0.8, 'rgba(255,250,240,0.8)');
  drawCloud(150, 52, 0.6, 'rgba(255,244,224,0.7)');
  drawBird(120, 40, 1, '#8a5a3b'); drawBird(150, 30, 0.8, '#8a5a3b'); drawBird(250, 58, 0.9, '#8a5a3b');
  drawBird(282, 34, 0.7, '#8a5a3b');
  // rooftops
  fillRectC(0, 86, 86, 60, '#c96f4a'); fillTriangle(-4, 88, 43, 62, 90, 88, '#9c4a2e');
  fillRectC(286, 80, 86, 66, '#b85c3e'); fillTriangle(282, 82, 329, 56, 376, 82, '#8a3f28');
  fillRectC(120, 94, 130, 52, '#d98a5a'); fillTriangle(116, 96, 185, 72, 254, 96, '#a5563a');
  fillRectC(18, 104, 16, 20, '#ffe9b0'); fillRectC(48, 104, 16, 20, '#ffe9b0');
  fillRectC(306, 98, 16, 20, '#ffe9b0'); fillRectC(336, 98, 16, 20, '#ffe9b0');
  fillRectC(160, 110, 18, 18, '#fff3c4'); fillRectC(196, 110, 18, 18, '#fff3c4');
  fillRectC(226, 110, 14, 18, '#ffe9b0');
  drawRoofTiles(6, 84, 76, 'rgba(90,40,20,0.35)');
  drawRoofTiles(292, 78, 76, 'rgba(90,40,20,0.35)');
  drawRoofTiles(126, 92, 118, 'rgba(90,40,20,0.3)');
  drawBrickPattern(2, 118, 82, 26, 'rgba(120,60,35,0.28)');
  drawBrickPattern(288, 112, 82, 32, 'rgba(120,60,35,0.28)');
  fillCircle(34, 112, 3, '#7fb069'); fillCircle(58, 112, 3, '#ff8fab'); fillCircle(318, 106, 3, '#7fb069');
  fillCircle(168, 118, 3, '#ff8fab'); fillCircle(204, 118, 3, '#7fb069');
  drawBunting(8, 120, 150, 104, ['#e74c3c', '#f5b041', '#2ecc71', '#5dade2', '#af7ac5']);
  drawBunting(230, 104, 366, 122, ['#f5b041', '#e74c3c', '#5dade2', '#2ecc71', '#af7ac5']);
  // ground
  verticalGradient(0, 236, SCENE_W, 84, [[0, '#d9a05b'], [1, '#b97e3f']]);
  const groundRand = mulberry32(77);
  for (let i = 0; i < 26; i++) fillEllipse(groundRand() * SCENE_W, 244 + groundRand() * 66, 7 + groundRand() * 8, 3 + groundRand() * 2, 'rgba(120,75,35,0.25)');
  fillEllipse(96, 292, 34, 7, 'rgba(140,190,230,0.55)');
  fillEllipse(96, 290, 24, 4, 'rgba(200,230,250,0.6)');
  // v4 depth: soft shadows grounding each stall and shopper
  drawSoftShadow(72, 234, 62, 9);
  drawSoftShadow(201, 234, 60, 9);
  drawSoftShadow(315, 234, 54, 8);
  drawSoftShadow(140, 238, 16, 4);
  drawSoftShadow(258, 242, 16, 4);
  // main sign
  fillRectC(92, 116, 6, 26, '#7a4a2b');
  drawSignBoard(96, 104, 118, 26, mods.has('sign') ? 'PASAR SORE' : 'PASAR PAGI', '#fff3d6', '#a0522d', 15);
  // left stall
  drawAwning(14, 150, 116, '#e74c3c', '#fff3d6');
  fillRectC(18, 164, 108, 8, '#8a5a33'); fillRectC(22, 172, 8, 52, '#7a4a2b'); fillRectC(114, 172, 8, 52, '#7a4a2b');
  fillRectC(16, 196, 112, 10, '#a06a3a');
  drawFruitPile(44, 190, 20, '#f39c12', 9, 5); drawFruitPile(76, 190, 20, '#e74c3c', 9, 6); drawFruitPile(106, 190, 18, '#f7dc6f', 8, 7);
  drawCrate(24, 226, 34, 24, '#b07a45'); drawCrate(62, 226, 34, 24, '#9c6a3a');
  drawFruitPile(41, 228, 14, '#a3d977', 6, 8); drawFruitPile(79, 228, 14, '#e67e22', 6, 9);
  drawSignBoard(62, 214, 30, 18, mods.has('price') ? '8K' : '5K', '#fff', '#c0392b', 12);
  drawPerson(140, 232, 1, '#2e86c1', '#5d4037', '#f0c297', '#f5b041');
  // centre stall (awning difference)
  if (mods.has('awning')) drawAwning(146, 138, 110, '#16a085', '#e8f8f5');
  else drawAwning(146, 138, 110, '#c0392b', '#fdebd0');
  fillRectC(150, 152, 102, 8, '#8a5a33'); fillRectC(154, 160, 8, 56, '#7a4a2b'); fillRectC(240, 160, 8, 56, '#7a4a2b');
  drawSignBoard(201, 164, 54, 14, 'BUAH', '#fff3d6', '#a0522d', 10);
  fillRectC(148, 190, 106, 10, '#a06a3a');
  drawFruitPile(176, 184, 20, '#8e44ad', 9, 11); drawFruitPile(208, 184, 20, '#e67e22', 9, 12); drawFruitPile(234, 184, 16, '#27ae60', 7, 13);
  [168, 200, 232].forEach((x, i) => {
    strokeLine(x, 160, x, 170, '#6b4a2a', 1.6);
    fillEllipse(x, 178, 7, 9, ['#e74c3c', '#f5b041', '#e74c3c'][i]);
  });
  drawCrate(160, 224, 36, 26, '#b07a45'); drawCrate(202, 224, 36, 26, '#9c6a3a');
  drawFruitPile(178, 226, 15, '#e74c3c', 7, 14); drawFruitPile(220, 226, 15, '#f7dc6f', 7, 15);
  // right stall + cat
  drawAwning(266, 152, 98, '#2e86c1', '#eaf2f8');
  fillRectC(270, 166, 90, 8, '#8a5a33'); fillRectC(274, 174, 8, 50, '#7a4a2b'); fillRectC(348, 174, 8, 50, '#7a4a2b');
  fillRectC(268, 196, 94, 10, '#a06a3a');
  drawFruitPile(292, 190, 18, '#f39c12', 8, 16); drawFruitPile(322, 190, 18, '#e74c3c', 8, 17); drawFruitPile(346, 190, 14, '#a3d977', 6, 18);
  drawCrate(282, 232, 40, 26, '#b07a45');
  if (!mods.has('cat')) drawCat(302, 240, 1, '#f39c12', '#d35400');
  drawPerson(258, 236, 0.95, '#c0392b', '#34495e', '#e8b08a', null);
  drawLampPost(134, 268, 64); drawLampPost(362, 272, 58);
  // bicycle with a basket
  g.strokeStyle = '#34495e'; g.lineWidth = 3;
  g.beginPath(); g.arc(196, 282, 11, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(226, 282, 11, 0, Math.PI * 2); g.stroke();
  strokeLine(196, 282, 210, 264, '#34495e', 3); strokeLine(210, 264, 226, 282, '#34495e', 3);
  strokeLine(210, 264, 204, 282, '#34495e', 3); strokeLine(204, 262, 216, 262, '#34495e', 3);
  fillQuad(224, 258, 238, 258, 235, 268, 227, 268, '#a06a3a');
  drawFruitPile(231, 258, 8, '#e74c3c', 4, 22);
  // foreground extras: baskets, sacks, chalkboard, dog, flower pots
  fillEllipse(40, 282, 14, 8, '#a06a3a'); drawFruitPile(40, 278, 12, '#e74c3c', 5, 19);
  fillEllipse(330, 292, 15, 8, '#a06a3a'); drawFruitPile(330, 288, 12, '#f7dc6f', 5, 20);
  fillRectC(120, 252, 26, 18, '#b07a45'); drawFruitPile(133, 254, 11, '#8e44ad', 5, 21);
  fillEllipse(96, 300, 13, 9, '#c9a86f'); fillEllipse(118, 304, 11, 8, '#bfa06a');
  strokeLine(96, 292, 96, 296, '#8a6a3a', 2); strokeLine(118, 297, 118, 301, '#8a6a3a', 2);
  pathRoundRect(150, 264, 34, 26, 3); g.fillStyle = '#3c4a3c'; g.fill();
  g.strokeStyle = '#7a4a2b'; g.lineWidth = 2; g.stroke();
  drawText('MENU', 167, 272, 8, '#fff3d6');
  strokeLine(156, 279, 178, 279, 'rgba(255,243,214,0.7)', 1.6);
  strokeLine(156, 284, 172, 284, 'rgba(255,243,214,0.7)', 1.6);
  drawDog(258, 300, 1, '#a06a3a');
  drawFlowerPot(22, 300, '#c96f4a', '#ff8fab');
  drawFlowerPot(356, 302, '#2e86c1', '#ffd166');
  fillEllipse(180, 308, 20, 4, 'rgba(140,190,230,0.4)');
  fillEllipse(300, 312, 16, 3.4, 'rgba(140,190,230,0.35)');
  // v3 richness: cobble rows, chili strings, stacked crates, puddle sparkle
  for (let i = 0; i < 5; i++) strokeLine(0, 252 + i * 14, SCENE_W, 252 + i * 14, 'rgba(120,75,35,0.22)', 1.6);
  const cobbleRand = mulberry32(31);
  for (let i = 0; i < 30; i++) fillEllipse(cobbleRand() * SCENE_W, 250 + cobbleRand() * 62, 6, 2.4, 'rgba(255,240,210,0.28)');
  [30, 122, 352].forEach(x => {
    strokeLine(x, 168, x, 196, '#6b4a2a', 1.4);
    for (let i = 0; i < 5; i++) fillEllipse(x + (i % 2 ? 2.6 : -2.6), 174 + i * 5, 2.4, 3.6, '#d63c2e');
  });
  drawCrate(338, 272, 30, 22, '#9c6a3a'); drawCrate(344, 252, 24, 20, '#b07a45');
  drawFruitPile(356, 254, 10, '#a3d977', 5, 41);
  fillEllipse(64, 314, 22, 4, 'rgba(160,205,240,0.5)');
  fillCircle(56, 312, 1.6, 'rgba(255,255,255,0.8)'); fillCircle(72, 314, 1.4, 'rgba(255,255,255,0.8)');
  fillEllipse(214, 314, 18, 3.4, 'rgba(160,205,240,0.4)');
  drawFoliageCluster(8, 236, 1.1, '#3e8c4f', '#57bd68');
  drawFoliageCluster(366, 240, 1, '#3e8c4f', '#57bd68');
  fillCircle(8, 230, 2.6, '#ff8fab'); fillCircle(366, 234, 2.6, '#ffd166');
  drawFlowerPot(66, 306, '#8e44ad', '#ffd166');
  fillEllipse(150, 300, 9, 6, '#c9a86f'); fillEllipse(316, 304, 10, 6, '#bfa06a');
  foregroundLayer('leaves');
}

/* ================= SCENE 2: The Workshop ================= */

function paintWorkshop(mods) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#e8d5b5'], [0.6, '#dcc39a'], [1, '#c9a86f']]);
  sceneVignette('rgba(90,60,30,0.14)');
  drawBrickPattern(0, 0, SCENE_W, 250, 'rgba(150,110,70,0.16)');
  const dustRand = mulberry32(64);
  for (let i = 0; i < 24; i++) fillCircle(dustRand() * SCENE_W, 210 + dustRand() * 96, 1.4, 'rgba(255,246,220,0.5)');
  verticalGradient(0, 250, SCENE_W, 70, [[0, '#9c7a50'], [1, '#75552f']]);
  for (let i = 0; i < 8; i++) strokeLine(0, 258 + i * 8, SCENE_W, 258 + i * 8, 'rgba(90,60,30,0.35)', 2);
  // window
  pathRoundRect(140, 18, 92, 86, 6); g.fillStyle = '#bfe3f2'; g.fill();
  g.strokeStyle = '#7a5a38'; g.lineWidth = 5; g.stroke();
  strokeLine(186, 18, 186, 104, '#7a5a38', 4); strokeLine(140, 61, 232, 61, '#7a5a38', 4);
  fillCircle(212, 38, 9, '#ffdf6b'); drawCloud(162, 40, 0.55, 'rgba(255,255,255,0.9)');
  fillTriangle(140, 104, 176, 74, 206, 104, '#7fb069');
  fillTriangle(186, 104, 214, 80, 232, 104, '#5d8a4a');
  fillRectC(134, 102, 104, 7, '#7a5a38');
  fillEllipse(156, 100, 7, 6, '#c0392b'); fillEllipse(216, 100, 7, 6, '#e67e22');
  // poster (difference)
  pathRoundRect(22, 22, 96, 66, 4); g.fillStyle = '#fdf6e3'; g.fill();
  g.strokeStyle = '#a0522d'; g.lineWidth = 3; g.stroke();
  drawText(mods.has('poster') ? 'GARASI' : 'BENGKEL', 70, 46, 17, '#a0522d');
  drawText('BUKA 8-5', 70, 68, 11, '#7a6a55');
  // clock (difference)
  if (mods.has('clock')) drawClockFace(308, 56, 21, 10, 10);
  else drawClockFace(308, 56, 21, 4, 35);
  // pegboard with tools
  pathRoundRect(150, 116, 150, 84, 5); g.fillStyle = '#c99e67'; g.fill();
  g.strokeStyle = '#8a6a45'; g.lineWidth = 3; g.stroke();
  for (let i = 0; i < 40; i++) fillCircle(158 + (i % 10) * 14, 124 + Math.floor(i / 10) * 18, 1.6, 'rgba(90,60,30,0.5)');
  fillRectC(166, 128, 5, 26, '#a06a3a'); fillRectC(160, 122, 17, 9, '#95a5a6');
  g.strokeStyle = '#7f8c8d'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(206, 150); g.lineTo(216, 128); g.stroke();
  fillCircle(217, 126, 5, '#7f8c8d');
  if (!mods.has('driver')) { fillRectC(187, 124, 5, 14, '#e74c3c'); fillRectC(188.5, 138, 2, 14, '#bdc3c7'); }
  g.fillStyle = '#bdc3c7'; g.beginPath();
  g.moveTo(238, 146); g.lineTo(284, 138); g.lineTo(284, 148);
  for (let i = 0; i < 6; i++) { g.lineTo(284 - (i + 0.5) * 7.6, 152); g.lineTo(284 - (i + 1) * 7.6, 148); }
  g.closePath(); g.fill();
  fillRectC(230, 140, 10, 12, '#a06a3a');
  strokeLine(258, 164, 266, 180, '#c0392b', 4); strokeLine(272, 164, 266, 180, '#c0392b', 4);
  fillCircle(266, 162, 4, '#7f8c8d');
  pathRoundRect(166, 168, 20, 14, 3); g.fillStyle = '#f5b041'; g.fill();
  fillCircle(176, 175, 4, '#7a5a38');
  // shelf right
  fillRectC(306, 116, 60, 7, '#8a5a33');
  fillRectC(312, 96, 12, 20, '#2e86c1'); fillRectC(328, 100, 12, 16, '#27ae60'); fillRectC(344, 92, 10, 24, '#c0392b');
  fillRectC(306, 158, 60, 7, '#8a5a33');
  fillCircle(322, 150, 8, '#95a5a6');
  pathRoundRect(336, 140, 20, 18, 3); g.fillStyle = '#e67e22'; g.fill();
  // lamp (difference: bigger on the right)
  const lampScale = mods.has('lamp') ? 1.35 : 1;
  strokeLine(52, 196, 52, 182, '#3c4450', 4);
  fillTriangle(52 - 14 * lampScale, 182, 52 + 14 * lampScale, 182, 52, 182 - 18 * lampScale, '#f5b041');
  fillCircle(52, 182 - 4 * lampScale, 4 * lampScale, '#ffe9a8');
  fillRectC(40, 196, 24, 5, '#3c4450');
  // workbench (v4 depth: one long soft shadow under the bench)
  drawSoftShadow(185, 270, 168, 9);
  drawSoftShadow(52, 202, 20, 4);
  fillRectC(20, 202, 330, 12, '#9c6a3a');
  fillRectC(28, 214, 10, 52, '#7a4a2b'); fillRectC(332, 214, 10, 52, '#7a4a2b');
  fillRectC(20, 262, 330, 7, '#8a5a33');
  // toolbox (difference colour)
  pathRoundRect(102, 224, 52, 26, 4); g.fillStyle = mods.has('toolbox') ? '#27ae60' : '#c0392b'; g.fill();
  fillRectC(102, 232, 52, 4, 'rgba(0,0,0,0.2)');
  g.strokeStyle = '#555'; g.lineWidth = 3;
  g.beginPath(); g.arc(128, 224, 10, Math.PI, 0); g.stroke();
  // mug (difference: appears on the right)
  if (mods.has('mug')) {
    pathRoundRect(230, 192, 16, 12, 3); g.fillStyle = '#5dade2'; g.fill();
    g.strokeStyle = '#5dade2'; g.lineWidth = 3;
    g.beginPath(); g.arc(248, 198, 5, -Math.PI / 2, Math.PI / 2); g.stroke();
  }
  fillRectC(60, 190, 30, 12, '#bdc3c7'); fillCircle(75, 196, 4, '#7f8c8d');
  fillRectC(160, 196, 44, 6, '#d5b98a'); fillRectC(160, 190, 30, 6, '#c9a86f');
  fillCircle(292, 196, 7, '#95a5a6'); fillCircle(292, 196, 3, '#5d6d7e');
  fillRectC(310, 192, 26, 10, '#34495e'); drawText('OIL', 323, 197, 7, '#fff');
  // stool
  fillEllipse(210, 252, 20, 6, '#a06a3a');
  strokeLine(198, 254, 194, 278, '#7a4a2b', 4); strokeLine(222, 254, 226, 278, '#7a4a2b', 4);
  // tyres (difference: 2 vs 3)
  const tyreCount = mods.has('tires') ? 2 : 3;
  for (let i = 0; i < tyreCount; i++) {
    fillEllipse(330, 272 - i * 13, 20, 8, '#2c333c');
    fillEllipse(330, 272 - i * 13, 10, 4, '#5d6d7e');
  }
  fillRectC(24, 268, 22, 18, '#c96f4a');
  fillEllipse(35, 262, 12, 9, '#27ae60'); fillEllipse(28, 256, 8, 7, '#2ecc71'); fillEllipse(43, 256, 8, 7, '#229954');
  fillRectC(250, 268, 34, 20, '#b07a45');
  strokeLine(250, 268, 284, 288, 'rgba(0,0,0,0.15)', 2); strokeLine(284, 268, 250, 288, 'rgba(0,0,0,0.15)', 2);
  fillCircle(96, 282, 6, '#95a5a6'); fillCircle(110, 286, 5, '#7f8c8d');
  fillRectC(18, 150, 84, 6, '#8a5a33');
  fillRectC(26, 132, 10, 18, '#c0392b'); fillRectC(40, 136, 10, 14, '#2e86c1'); fillRectC(54, 130, 10, 20, '#27ae60');
  fillCircle(82, 142, 8, '#f5b041');
  strokeLine(112, 196, 104, 150, '#a06a3a', 4);
  fillTriangle(96, 196, 120, 196, 104, 168, '#d9b36a');
  fillEllipse(180, 292, 64, 12, '#a569bd'); fillEllipse(180, 292, 46, 8, '#bb8fce');
  fillTriangle(66, 278, 92, 278, 86, 300, '#5dade2');
  fillTriangle(66, 278, 72, 300, 86, 300, '#2e86c1');
  fillRectC(64, 274, 30, 5, '#2e86c1');
  drawText('AWAS LICIN', 70, 120, 9, '#a0522d');
  // v3 richness: bulb string, tool shadows, jars, floor detail
  g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(186, 26, 372, 6); g.stroke();
  for (let i = 0; i < 9; i++) {
    const bx = 24 + i * 40, by = 12 + Math.sin(i / 8 * Math.PI) * 9;
    strokeLine(bx, by, bx, by + 5, 'rgba(90,60,30,0.6)', 1.2);
    fillCircle(bx, by + 8, 3.4, '#ffe9a8'); fillCircle(bx, by + 8, 6, 'rgba(255,233,168,0.3)');
  }
  fillEllipse(128, 256, 34, 5, 'rgba(60,35,15,0.25)');
  fillEllipse(210, 282, 26, 4.4, 'rgba(60,35,15,0.22)');
  fillEllipse(330, 288, 26, 4.4, 'rgba(60,35,15,0.22)');
  pathRoundRect(268, 186, 13, 16, 3); g.fillStyle = '#f7dc6f'; g.fill(); fillRectC(268, 184, 13, 4, '#a0522d');
  fillCircle(150, 196, 5, '#e67e22'); fillCircle(150, 196, 2.4, '#fdf0d8');
  strokeLine(28, 240, 58, 240, '#7f8c8d', 3); fillCircle(62, 240, 3.6, '#95a5a6');
  for (let i = 0; i < 7; i++) strokeLine(180 + i * 22, 292, 180 + i * 22, 304, 'rgba(120,70,110,0.45)', 1.6);
  fillRectC(296, 292, 40, 14, '#8a5a33'); fillRectC(302, 284, 12, 10, '#c0392b'); fillRectC(318, 286, 12, 8, '#2e86c1');
  fillCircle(52, 306, 5, '#95a5a6'); fillCircle(66, 310, 4, '#7f8c8d'); fillCircle(238, 306, 4.4, '#95a5a6');
  drawText('JAM 8-5', 70, 84, 8, '#7a6a55');
  foregroundLayer('floor');
}

/* ================= SCENE 3: Park & Pond ================= */

function drawParkTree(x, y, scale, appleCount) {
  fillRectC(x - 4 * scale, y - 34 * scale, 8 * scale, 34 * scale, '#7a4a2b');
  fillCircle(x, y - 48 * scale, 22 * scale, '#3e9c4f');
  fillCircle(x - 16 * scale, y - 38 * scale, 15 * scale, '#4db25f');
  fillCircle(x + 16 * scale, y - 38 * scale, 15 * scale, '#359145');
  fillCircle(x, y - 62 * scale, 14 * scale, '#57bd68');
  if (appleCount) {
    const rand = mulberry32(x);
    for (let i = 0; i < appleCount; i++) {
      fillCircle(x - 14 * scale + rand() * 28 * scale, y - 58 * scale + rand() * 26 * scale, 3.4 * scale, '#e74c3c');
    }
  }
}

function drawDuck(x, y, scale) {
  fillEllipse(x, y, 13 * scale, 8 * scale, '#ffffff');
  fillCircle(x + 11 * scale, y - 7 * scale, 5.5 * scale, '#ffffff');
  fillTriangle(x + 15 * scale, y - 7 * scale, x + 21 * scale, y - 5.5 * scale, x + 15 * scale, y - 4 * scale, '#f39c12');
  fillCircle(x + 12 * scale, y - 8 * scale, 1.2 * scale, '#333');
  fillEllipse(x - 3 * scale, y - 1 * scale, 7 * scale, 4 * scale, '#e8eef2');
}

function drawReeds(x, y, scale) {
  for (let i = -2; i <= 2; i++) {
    strokeLine(x + i * 4 * scale, y, x + i * 5 * scale, y - 18 * scale, '#3e9c4f', 2);
  }
  fillEllipse(x - 4 * scale, y - 20 * scale, 2.4 * scale, 5 * scale, '#8a5a33');
  fillEllipse(x + 5 * scale, y - 17 * scale, 2.4 * scale, 5 * scale, '#8a5a33');
}

function drawSquirrel(x, y, scale) {
  fillEllipse(x, y, 8 * scale, 6 * scale, '#a06a3a');
  fillCircle(x + 7 * scale, y - 6 * scale, 4.5 * scale, '#a06a3a');
  fillTriangle(x + 5 * scale, y - 10 * scale, x + 7 * scale, y - 15 * scale, x + 9 * scale, y - 10 * scale, '#a06a3a');
  g.strokeStyle = '#8a5a33'; g.lineWidth = 4 * scale; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 7 * scale, y);
  g.quadraticCurveTo(x - 15 * scale, y - 8 * scale, x - 10 * scale, y - 16 * scale); g.stroke();
  fillCircle(x + 8.5 * scale, y - 7 * scale, 1.1 * scale, '#2b2b2b');
  fillCircle(x + 12 * scale, y + 2 * scale, 2.6 * scale, '#7a4a2b');
}

function paintParkPond(mods) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#aee3f5'], [0.5, '#cdeffd'], [0.75, '#e6f7d9'], [1, '#b7e39a']]);
  sceneVignette('rgba(40,110,60,0.12)');
  if (!mods.has('cloud')) { fillCircle(96, 44, 15, '#ffdf6b'); fillCircle(96, 44, 21, 'rgba(255,223,107,0.3)'); }
  drawCloud(96, 44, 1.05, 'rgba(255,255,255,0.95)');
  drawCloud(210, 30, 0.8, 'rgba(255,255,255,0.9)');
  drawCloud(320, 64, 0.7, 'rgba(255,255,255,0.85)');
  drawBird(160, 52, 1, '#4a6a7a'); drawBird(190, 40, 0.8, '#4a6a7a');
  // kite (difference colour)
  const kiteColour = mods.has('kite') ? '#9b59b6' : '#e74c3c';
  fillTriangle(292, 38, 306, 56, 292, 74, kiteColour);
  fillTriangle(292, 38, 278, 56, 292, 74, '#f7dc6f');
  strokeLine(292, 56, 306, 56, 'rgba(0,0,0,0.2)', 1.6);
  g.strokeStyle = 'rgba(90,90,90,0.6)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(292, 74); g.quadraticCurveTo(280, 96, 262, 112); g.stroke();
  fillTriangle(286, 86, 294, 88, 288, 94, '#2ecc71');
  fillTriangle(276, 100, 284, 102, 278, 108, '#5dade2');
  // distant trees + hills
  fillEllipse(60, 150, 90, 26, '#8fd07a'); fillEllipse(320, 148, 90, 28, '#7fc46a');
  drawParkTree(36, 168, 1, 0);
  drawParkTree(330, 166, 1.15, mods.has('apples') ? 3 : 5);
  drawParkTree(120, 158, 0.8, 0);
  drawParkTree(250, 160, 0.75, 0);
  // grass
  verticalGradient(0, 166, SCENE_W, 154, [[0, '#9ede7f'], [1, '#6fbf52']]);
  const grassRand = mulberry32(55);
  for (let i = 0; i < 40; i++) {
    const x = grassRand() * SCENE_W, y = 176 + grassRand() * 60;
    strokeLine(x, y, x - 2, y - 6, '#57a843', 1.6);
    strokeLine(x, y, x + 2, y - 7, '#57a843', 1.6);
  }
  for (let i = 0; i < 14; i++) {
    const x = grassRand() * SCENE_W, y = 180 + grassRand() * 52;
    fillCircle(x, y, 2.6, ['#ff8fab', '#ffd166', '#ffffff', '#c39bd3'][i % 4]);
  }
  // bushes with flowers
  fillEllipse(240, 182, 20, 10, '#4db25f'); fillEllipse(228, 186, 13, 8, '#3e9c4f');
  fillCircle(234, 178, 3, '#ff8fab'); fillCircle(246, 180, 3, '#ffd166'); fillCircle(252, 184, 3, '#ff8fab');
  fillEllipse(96, 188, 16, 9, '#4db25f'); fillEllipse(86, 192, 11, 7, '#3e9c4f');
  fillCircle(92, 184, 2.8, '#ffffff'); fillCircle(102, 186, 2.8, '#ffd166');
  // park sign (difference)
  fillRectC(49, 158, 5, 30, '#7a4a2b');
  drawSignBoard(52, 150, 64, 22, mods.has('sign') ? 'DANAU' : 'TAMAN', '#8a5a33', '#fff3d6', 13);
  // bench with cushion (difference colour) + a book
  groundShadow(176, 224, 44);
  fillRectC(140, 190, 72, 7, '#8a5a33');
  fillRectC(140, 178, 72, 6, '#9c6a3a'); fillRectC(140, 186, 72, 4, '#9c6a3a');
  fillRectC(144, 197, 7, 20, '#6b4a2a'); fillRectC(201, 197, 7, 20, '#6b4a2a');
  fillRectC(142, 176, 5, 22, '#6b4a2a'); fillRectC(205, 176, 5, 22, '#6b4a2a');
  pathRoundRect(158, 188, 36, 9, 4); g.fillStyle = mods.has('cushion') ? '#5dade2' : '#e67e22'; g.fill();
  fillRectC(204, 190, 12, 5, '#2e86c1'); fillRectC(205, 191, 10, 3, '#fff');
  drawSquirrel(118, 226, 1);
  // path with stepping stones
  g.fillStyle = '#e8d8ae'; g.beginPath();
  g.moveTo(120, 320); g.quadraticCurveTo(170, 240, 150, 200);
  g.lineTo(196, 200); g.quadraticCurveTo(210, 250, 240, 320); g.closePath(); g.fill();
  const pathRand = mulberry32(21);
  for (let i = 0; i < 10; i++) fillEllipse(150 + pathRand() * 70, 220 + pathRand() * 90, 6, 3, 'rgba(160,130,80,0.35)');
  fillEllipse(176, 252, 9, 4, '#d8c9a3'); fillEllipse(188, 282, 10, 4.4, '#d8c9a3'); fillEllipse(200, 306, 11, 5, '#d8c9a3');
  // pond with stones and reeds
  fillEllipse(190, 268, 150, 44, '#7ec8e3');
  fillEllipse(190, 262, 138, 36, '#a5dcf0');
  fillEllipse(120, 258, 26, 6, 'rgba(255,255,255,0.5)');
  fillEllipse(260, 278, 30, 6, 'rgba(255,255,255,0.4)');
  fillEllipse(190, 290, 20, 5, 'rgba(255,255,255,0.35)');
  fillEllipse(52, 246, 10, 5, '#95a5a6'); fillEllipse(328, 252, 12, 6, '#95a5a6'); fillEllipse(300, 300, 13, 6, '#aab7b8');
  drawReeds(62, 248, 1); drawReeds(322, 254, 1.1); drawReeds(96, 292, 0.85);
  // lily pads (difference: one missing)
  fillEllipse(216, 262, 13, 6, '#3e9c4f'); fillCircle(216, 260, 3.4, '#ff8fab');
  fillEllipse(150, 282, 11, 5, '#4db25f');
  if (!mods.has('lilies')) { fillEllipse(268, 256, 12, 5.5, '#3e9c4f'); fillCircle(268, 254, 3, '#ffd166'); }
  fillEllipse(96, 252, 10, 5, '#4db25f');
  // ducks (difference: one gone)
  drawDuck(120, 238, 1);
  if (!mods.has('duck')) drawDuck(158, 252, 0.8);
  drawDuck(238, 242, 0.9);
  // dragonfly over the water
  strokeLine(196, 238, 208, 234, '#2e6a8a', 2.4);
  fillEllipse(200, 232, 7, 2.6, 'rgba(180,230,250,0.8)');
  fillEllipse(204, 236, 6, 2.4, 'rgba(180,230,250,0.8)');
  fillCircle(209, 233, 2.2, '#2e6a8a');
  // frog (difference: gone)
  if (!mods.has('frog')) {
    fillEllipse(66, 272, 10, 6, '#58b368');
    fillCircle(61, 266, 3.4, '#58b368'); fillCircle(71, 266, 3.4, '#58b368');
    fillCircle(61, 265, 1.4, '#222'); fillCircle(71, 265, 1.4, '#222');
  }
  // butterfly (difference: appears)
  if (mods.has('bfly')) {
    fillEllipse(256, 146, 7, 4.5, '#af7ac5'); fillEllipse(268, 146, 7, 4.5, '#af7ac5');
    fillEllipse(257, 153, 5.5, 3.5, '#d2b4de'); fillEllipse(267, 153, 5.5, 3.5, '#d2b4de');
    strokeLine(262, 142, 262, 156, '#5b2c6f', 2.4);
  }
  // picnic table, basket, mushrooms, frisbee (v4 depth: soft shadows)
  drawSoftShadow(314, 220, 30, 5);
  drawSoftShadow(118, 232, 14, 3.6);
  fillRectC(292, 196, 44, 6, '#e74c3c'); fillRectC(292, 196, 44, 2, '#fff');
  fillRectC(296, 202, 6, 14, '#c0392b'); fillRectC(326, 202, 6, 14, '#c0392b');
  fillCircle(306, 192, 5, '#f7dc6f'); fillCircle(322, 192, 5, '#e67e22');
  fillRectC(318, 222, 26, 14, '#b07a45');
  g.strokeStyle = '#8a5a33'; g.lineWidth = 2.4;
  g.beginPath(); g.arc(331, 222, 9, Math.PI, 0); g.stroke();
  fillRectC(318, 228, 26, 3, '#8a5a33');
  fillRectC(282, 226, 4, 7, '#fdf0d8'); fillEllipse(284, 225, 7, 4, '#e74c3c'); fillCircle(281, 224, 1.4, '#fff'); fillCircle(287, 226, 1.2, '#fff');
  fillRectC(294, 232, 3.4, 6, '#fdf0d8'); fillEllipse(296, 231, 5.4, 3.2, '#e67e22');
  fillEllipse(90, 216, 11, 3.6, '#f39c12'); fillEllipse(90, 215, 7, 2.2, '#f7dc6f');
  drawLampPost(24, 240, 66); drawLampPost(352, 246, 60);
  fillCircle(70, 206, 8, '#e74c3c'); fillTriangle(64, 200, 76, 200, 70, 190, '#f7dc6f');
  fillEllipse(316, 300, 18, 7, 'rgba(120,90,50,0.3)');
  fillRectC(300, 286, 32, 14, '#b07a45');
  fillCircle(110, 300, 4, '#ff8fab'); fillCircle(126, 306, 4, '#ffd166'); fillCircle(280, 306, 4, '#fff');
  fillCircle(40, 306, 3.6, '#ffd166'); fillCircle(56, 312, 3.6, '#ff8fab'); fillCircle(340, 312, 3.6, '#ffffff');
  // v3 richness: fence, tree shadows, water sparkle, foreground grass
  for (let i = 0; i < 12; i++) fillRectC(6 + i * 31, 160, 4, 16, 'rgba(122,74,43,0.55)');
  strokeLine(0, 166, SCENE_W, 166, 'rgba(122,74,43,0.5)', 3);
  fillEllipse(36, 174, 30, 6, 'rgba(40,90,40,0.25)');
  fillEllipse(330, 172, 34, 6, 'rgba(40,90,40,0.25)');
  fillEllipse(120, 164, 22, 5, 'rgba(40,90,40,0.22)');
  fillEllipse(250, 166, 20, 5, 'rgba(40,90,40,0.22)');
  drawWaterSparkle(88, 236, 300, 22);
  drawFoliageCluster(14, 200, 1.2, '#3e9c4f', '#57bd68');
  drawFoliageCluster(360, 196, 1.15, '#3e9c4f', '#57bd68');
  fillCircle(12, 192, 3, '#ff8fab'); fillCircle(20, 198, 2.6, '#ffd166');
  fillCircle(358, 188, 3, '#ffffff'); fillCircle(366, 194, 2.6, '#ff8fab');
  drawForegroundGrass(47, 292);
  fillEllipse(190, 274, 44, 6, 'rgba(255,255,255,0.28)');
  fillEllipse(120, 246, 18, 3.4, 'rgba(90,140,160,0.3)');
  fillEllipse(238, 250, 16, 3, 'rgba(90,140,160,0.3)');
  drawBird(230, 78, 0.7, '#4a6a7a'); drawBird(258, 92, 0.6, '#4a6a7a');
  foregroundLayer('leaves');
}

/* ================= SCENE 4: Cozy Kitchen ================= */

function paintCozyKitchen(mods) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#fdf0d8'], [0.55, '#f7e3bc'], [1, '#eecfa0']]);
  sceneVignette('rgba(140,90,40,0.12)');
  drawTilePattern(0, 130, SCENE_W, 132, 'rgba(190,150,100,0.18)');
  verticalGradient(0, 262, SCENE_W, 58, [[0, '#d89a62'], [1, '#b87a45']]);
  for (let i = 0; i < 6; i++) strokeLine(0, 270 + i * 9, SCENE_W, 270 + i * 9, 'rgba(120,75,35,0.3)', 2);
  // rug (difference pattern)
  pathRoundRect(176, 282, 100, 30, 8); g.fillStyle = mods.has('rug') ? '#5dade2' : '#e67e22'; g.fill();
  if (mods.has('rug')) { for (let i = 0; i < 4; i++) fillCircle(196 + i * 22, 297, 5, '#eaf2f8'); }
  else { for (let i = 0; i < 4; i++) drawStar(196 + i * 22, 297, 6, '#fdf0d8'); }
  // window + curtains
  pathRoundRect(120, 20, 110, 96, 6); g.fillStyle = '#cdeffd'; g.fill();
  g.strokeStyle = '#a0522d'; g.lineWidth = 5; g.stroke();
  strokeLine(175, 20, 175, 116, '#a0522d', 4);
  fillCircle(202, 44, 10, '#ffdf6b'); drawCloud(148, 48, 0.6, 'rgba(255,255,255,0.95)');
  fillTriangle(120, 116, 152, 84, 182, 116, '#7fb069');
  fillTriangle(168, 116, 200, 88, 230, 116, '#5d8a4a');
  g.fillStyle = '#e74c3c'; g.beginPath();
  g.moveTo(118, 16); g.lineTo(146, 16); g.quadraticCurveTo(138, 70, 146, 118); g.lineTo(118, 118); g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(232, 16); g.lineTo(204, 16); g.quadraticCurveTo(212, 70, 204, 118); g.lineTo(232, 118); g.closePath(); g.fill();
  fillRectC(114, 12, 122, 7, '#7a4a2b');
  // wall picture (difference content)
  pathRoundRect(216, 36, 48, 48, 4); g.fillStyle = '#fff8ea'; g.fill();
  g.strokeStyle = '#a0522d'; g.lineWidth = 3; g.stroke();
  if (mods.has('picture')) {
    fillTriangle(228, 72, 240, 52, 252, 72, '#5dade2');
    fillRectC(238, 72, 4, 8, '#7a4a2b'); fillCircle(228, 46, 4, '#ffdf6b');
  } else {
    fillRectC(230, 58, 20, 14, '#e67e22');
    fillTriangle(226, 58, 240, 46, 254, 58, '#c0392b');
    fillRectC(237, 64, 6, 8, '#7a4a2b');
  }
  // calendar (difference day)
  pathRoundRect(322, 44, 30, 40, 3); g.fillStyle = '#fff'; g.fill();
  g.strokeStyle = '#c0392b'; g.lineWidth = 2; g.stroke();
  fillRectC(322, 44, 30, 10, '#c0392b');
  drawText(mods.has('calendar') ? '16' : '15', 337, 68, 15, '#333');
  // shelf with jars (difference: one gone)
  fillRectC(150, 112, 92, 7, '#a0522d');
  pathRoundRect(156, 88, 16, 24, 3); g.fillStyle = '#f5b041'; g.fill(); fillRectC(156, 86, 16, 5, '#a0522d');
  pathRoundRect(178, 92, 14, 20, 3); g.fillStyle = '#e74c3c'; g.fill(); fillRectC(178, 90, 14, 5, '#a0522d');
  if (!mods.has('jars')) { pathRoundRect(198, 88, 16, 24, 3); g.fillStyle = '#27ae60'; g.fill(); fillRectC(198, 86, 16, 5, '#a0522d'); }
  pathRoundRect(220, 94, 12, 18, 3); g.fillStyle = '#5dade2'; g.fill(); fillRectC(220, 92, 12, 5, '#a0522d');
  // hanging pans (difference: one gone)
  strokeLine(24, 70, 96, 70, '#7a4a2b', 3);
  function drawPan(x) {
    strokeLine(x, 70, x, 80, '#555', 2.4);
    fillCircle(x, 92, 11, '#95a5a6'); fillCircle(x, 92, 7, '#7f8c8d');
  }
  drawPan(36); if (!mods.has('pans')) drawPan(58); drawPan(80);
  // oven mitt (difference: appears)
  if (mods.has('mitt')) {
    pathRoundRect(142, 138, 16, 24, 7); g.fillStyle = '#e67e22'; g.fill();
    pathRoundRect(154, 148, 8, 12, 4); g.fillStyle = '#e67e22'; g.fill();
    fillRectC(142, 138, 16, 5, '#fdf0d8');
  }
  // stove + kettle (difference colour; v4 depth: soft shadows first)
  drawSoftShadow(96, 264, 48, 6);
  drawSoftShadow(313, 264, 36, 6);
  drawSoftShadow(218, 277, 30, 5);
  pathRoundRect(52, 178, 88, 84, 6); g.fillStyle = '#eef2f5'; g.fill();
  g.strokeStyle = '#95a5a6'; g.lineWidth = 3; g.stroke();
  fillCircle(74, 192, 9, '#34495e'); fillCircle(118, 192, 9, '#34495e');
  pathRoundRect(62, 214, 68, 36, 4); g.fillStyle = '#2c3e50'; g.fill();
  fillRectC(62, 214, 68, 6, '#95a5a6');
  fillCircle(64, 206, 3.4, '#c0392b'); fillCircle(80, 206, 3.4, '#7f8c8d');
  fillCircle(96, 206, 3.4, '#7f8c8d'); fillCircle(112, 206, 3.4, '#7f8c8d');
  const kettleColour = mods.has('kettle') ? '#2e86c1' : '#e74c3c';
  fillEllipse(96, 198, 13, 9, kettleColour);
  fillTriangle(84, 196, 78, 190, 86, 190, kettleColour);
  g.strokeStyle = kettleColour; g.lineWidth = 3;
  g.beginPath(); g.arc(96, 192, 8, Math.PI, 0); g.stroke();
  fillCircle(96, 188, 3, '#333');
  // counter + fruit bowl (difference: apple missing)
  fillRectC(150, 200, 120, 10, '#a0522d');
  fillRectC(154, 210, 8, 52, '#7a4a2b'); fillRectC(258, 210, 8, 52, '#7a4a2b');
  fillEllipse(250, 204, 22, 7, '#7fb3d5');
  fillCircle(238, 198, 6.5, '#e74c3c'); fillCircle(250, 195, 6.5, '#f39c12');
  if (!mods.has('fruit')) fillCircle(262, 198, 6.5, '#e74c3c');
  fillRectC(166, 186, 26, 14, '#f7dc6f'); drawText('TEA', 179, 193, 8, '#a0522d');
  fillCircle(210, 196, 6, '#fff'); fillCircle(210, 196, 3, '#c0392b');
  // fridge + magnets (difference: one missing)
  pathRoundRect(282, 96, 62, 166, 8); g.fillStyle = '#d6eaf8'; g.fill();
  g.strokeStyle = '#7fb3d5'; g.lineWidth = 3; g.stroke();
  strokeLine(282, 150, 344, 150, '#7fb3d5', 3);
  fillRectC(334, 120, 4, 20, '#5d8aa8'); fillRectC(334, 160, 4, 26, '#5d8aa8');
  fillCircle(296, 116, 4.4, '#e74c3c'); fillCircle(312, 110, 4.4, '#f5b041'); fillCircle(304, 128, 4.4, '#27ae60');
  if (!mods.has('magnets')) fillCircle(320, 124, 4.4, '#9b59b6');
  pathRoundRect(292, 162, 26, 20, 2); g.fillStyle = '#fff'; g.fill();
  drawText('MILK', 305, 172, 7, '#555');
  // chair + cat (difference: cat gone)
  fillRectC(196, 238, 44, 7, '#a0522d');
  fillRectC(200, 245, 6, 30, '#7a4a2b'); fillRectC(230, 245, 6, 30, '#7a4a2b');
  fillRectC(196, 208, 7, 32, '#a0522d'); fillRectC(233, 208, 7, 32, '#a0522d');
  fillRectC(196, 208, 44, 6, '#a0522d'); fillRectC(196, 222, 44, 5, '#a0522d');
  if (!mods.has('cat')) drawCat(218, 232, 0.95, '#5d6d7e', '#2c3e50');
  // plant (difference pot colour)
  fillRectC(318, 256, 24, 20, mods.has('pot') ? '#2e86c1' : '#c96f4a');
  fillEllipse(330, 248, 13, 9, '#27ae60'); fillEllipse(322, 240, 8, 7, '#2ecc71'); fillEllipse(339, 240, 8, 7, '#229954');
  drawClockFace(52, 140, 15, 7, 20);
  fillCircle(30, 180, 9, '#fff'); fillCircle(30, 180, 5, '#f5b041');
  pathRoundRect(24, 232, 30, 20, 4); g.fillStyle = '#bdc3c7'; g.fill();
  fillRectC(30, 228, 18, 6, '#e8b04b');
  fillRectC(196, 238, 40, 24, '#b07a45'); drawFruitPile(216, 240, 12, '#a3d977', 5, 33);
  drawText('DAPUR', 60, 34, 11, '#a0522d');
  // v3 richness: hanging herbs, utensils, counter props, rug fringe
  [262, 276].forEach(x => {
    strokeLine(x, 122, x, 134, '#6b4a2a', 1.4);
    fillEllipse(x, 140, 6, 8, '#3e9c4f'); fillEllipse(x - 4, 136, 4, 6, '#57bd68'); fillEllipse(x + 4, 136, 4, 6, '#2e8c44');
  });
  strokeLine(116, 130, 116, 142, '#555', 2); fillEllipse(116, 148, 5, 7, '#bdc3c7');
  strokeLine(128, 130, 128, 144, '#555', 2); fillRectC(125, 144, 6, 9, '#e67e22');
  pathRoundRect(296, 82, 20, 13, 3); g.fillStyle = '#f7dc6f'; g.fill(); drawText('GULA', 306, 89, 6, '#a0522d');
  fillCircle(158, 262, 7, '#fff'); fillCircle(158, 262, 3.4, '#e74c3c');
  fillRectC(30, 268, 26, 16, '#d5b98a'); fillCircle(36, 266, 4, '#e74c3c'); fillCircle(46, 265, 4, '#f39c12');
  for (let i = 0; i < 8; i++) strokeLine(180 + i * 13, 312, 180 + i * 13, 318, 'rgba(160,82,45,0.5)', 1.6);
  fillEllipse(96, 266, 30, 4.4, 'rgba(120,75,35,0.2)');
  fillEllipse(313, 266, 34, 4.4, 'rgba(120,75,35,0.18)');
  drawFlowerPot(352, 300, '#e67e22', '#ff8fab');
  fillCircle(86, 172, 2.6, 'rgba(255,255,255,0.7)'); fillCircle(104, 170, 2.2, 'rgba(255,255,255,0.6)');
  pathRoundRect(16, 96, 18, 26, 3); g.fillStyle = '#fdf6e3'; g.fill();
  g.strokeStyle = '#a0522d'; g.lineWidth = 1.6; g.stroke();
  drawText('RESEP', 25, 104, 5.5, '#a0522d');
  strokeLine(20, 110, 30, 110, 'rgba(122,90,60,0.6)', 1.2); strokeLine(20, 115, 28, 115, 'rgba(122,90,60,0.6)', 1.2);
  foregroundLayer('floor');
}

/* ================= SCENE 5: Harbor at Dusk ================= */

function drawBuoy(x, y) {
  fillEllipse(x, y + 4, 9, 3.4, 'rgba(20,40,60,0.35)');
  fillQuad(x - 7, y + 3, x + 7, y + 3, x + 4, y - 7, x - 4, y - 7, '#e74c3c');
  fillRectC(x - 5, y - 3, 10, 3, '#fdf0d8');
  fillCircle(x, y - 9, 2.6, '#ffd166');
}

function drawBarrel(x, y) {
  pathRoundRect(x - 8, y - 10, 16, 20, 4); g.fillStyle = '#9c6a3a'; g.fill();
  fillRectC(x - 8, y - 4, 16, 2.6, '#5b3a24');
  fillRectC(x - 8, y + 4, 16, 2.6, '#5b3a24');
  fillEllipse(x, y - 10, 8, 2.6, '#b07a45');
}

function drawAnchor(x, y, scale) {
  g.strokeStyle = '#3c4450'; g.lineWidth = 3.4 * scale; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y - 16 * scale, 4.4 * scale, 0, Math.PI * 2); g.stroke();
  strokeLine(x, y - 12 * scale, x, y + 12 * scale, '#3c4450', 3.4 * scale);
  strokeLine(x - 8 * scale, y - 6 * scale, x + 8 * scale, y - 6 * scale, '#3c4450', 3 * scale);
  g.beginPath(); g.arc(x, y + 2 * scale, 11 * scale, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  fillTriangle(x - 12 * scale, y + 6 * scale, x - 6 * scale, y + 6 * scale, x - 10 * scale, y + 12 * scale, '#3c4450');
  fillTriangle(x + 12 * scale, y + 6 * scale, x + 6 * scale, y + 6 * scale, x + 10 * scale, y + 12 * scale, '#3c4450');
}

function drawStandingGull(x, y, scale) {
  fillEllipse(x, y, 9 * scale, 5.4 * scale, '#f4f6f8');
  fillCircle(x + 8 * scale, y - 5 * scale, 4 * scale, '#f4f6f8');
  fillTriangle(x + 11 * scale, y - 5 * scale, x + 16 * scale, y - 4 * scale, x + 11 * scale, y - 3 * scale, '#f39c12');
  fillEllipse(x - 2 * scale, y - 1 * scale, 5.4 * scale, 3 * scale, '#d5dde4');
  strokeLine(x, y + 4 * scale, x, y + 9 * scale, '#f39c12', 1.6 * scale);
  fillCircle(x + 9 * scale, y - 6 * scale, 1 * scale, '#222');
}

function paintHarborDusk(mods) {
  // dusk sky
  verticalGradient(0, 0, SCENE_W, 162, [[0, '#33265e'], [0.45, '#7a3b6e'], [0.75, '#c95d63'], [1, '#f7a56b']]);
  sceneVignette('rgba(16,10,36,0.16)');
  const starRand = mulberry32(99);
  for (let i = 0; i < 26; i++) fillCircle(starRand() * SCENE_W, starRand() * 66, 1.3, 'rgba(255,255,255,0.8)');
  // moon (difference: appears on the right)
  if (mods.has('moon')) {
    fillCircle(322, 42, 11, '#f7ead0');
    fillCircle(316, 39, 9.4, '#3d2c68');
  }
  // low sun (difference: gone on the right)
  if (!mods.has('sun')) {
    fillCircle(70, 122, 23, 'rgba(255,209,102,0.25)');
    fillCircle(70, 122, 16, '#ffd166');
  }
  drawCloud(150, 40, 0.8, 'rgba(90,60,110,0.55)');
  drawCloud(242, 66, 0.65, 'rgba(90,60,110,0.5)');
  drawCloud(58, 68, 0.6, 'rgba(110,70,110,0.45)');
  drawBird(118, 52, 1, '#2e2440'); drawBird(148, 42, 0.8, '#2e2440');
  if (mods.has('gull')) drawBird(182, 60, 1.05, '#2e2440');
  // hills + sea
  fillEllipse(40, 158, 110, 20, '#4a3560');
  fillEllipse(330, 156, 120, 22, '#43305a');
  verticalGradient(0, 150, SCENE_W, 88, [[0, '#e88a5f'], [0.25, '#7a6a8e'], [0.6, '#3d5a7a'], [1, '#2e4a66']]);
  if (!mods.has('sun')) {
    fillEllipse(70, 162, 20, 3.4, 'rgba(255,209,102,0.4)');
    fillEllipse(70, 178, 15, 3, 'rgba(255,209,102,0.32)');
    fillEllipse(70, 196, 11, 2.6, 'rgba(255,209,102,0.26)');
    fillEllipse(70, 214, 8, 2.2, 'rgba(255,209,102,0.2)');
  }
  const waveRand = mulberry32(123);
  for (let i = 0; i < 18; i++) {
    const wx = waveRand() * 340, wy = 160 + waveRand() * 70;
    strokeLine(wx, wy, wx + 13, wy, 'rgba(255,255,255,0.25)', 1.6);
  }
  // lighthouse beam (difference: lit on the right), drawn over sky and sea
  if (mods.has('beam')) {
    fillTriangle(332, 112, 208, 84, 208, 140, 'rgba(255,233,168,0.32)');
    fillTriangle(332, 112, 208, 96, 208, 128, 'rgba(255,233,168,0.28)');
  }
  // big boat
  fillQuad(108, 206, 196, 206, 184, 224, 120, 224, '#7a3b2e');
  fillRectC(108, 206, 88, 4, '#a0522d');
  strokeLine(152, 206, 152, 128, '#5b3a24', 3.4);
  fillTriangle(156, 132, 156, 198, 190, 198, mods.has('sail') ? '#2a9d8f' : '#f7ead0');
  fillTriangle(148, 140, 148, 198, 124, 198, '#e8d8b8');
  fillTriangle(152, 128, 164, 132, 152, 136, '#e74c3c');
  fillRectC(128, 192, 26, 14, '#a0522d');
  fillCircle(136, 199, 2.6, '#ffe9a8'); fillCircle(146, 199, 2.6, '#ffe9a8');
  fillEllipse(152, 230, 34, 3.4, 'rgba(20,40,60,0.3)');
  // small boat + flag (difference: flag gone on the right)
  fillQuad(232, 214, 292, 214, 284, 228, 240, 228, '#2e5a7a');
  strokeLine(262, 214, 262, 150, '#5b3a24', 3);
  fillTriangle(266, 156, 266, 208, 288, 208, '#f2ead8');
  if (!mods.has('flag')) fillTriangle(262, 150, 277, 154.5, 262, 159, '#e74c3c');
  fillEllipse(262, 233, 26, 3, 'rgba(20,40,60,0.3)');
  // buoys (difference: the middle one is missing on the right)
  drawBuoy(84, 222);
  if (!mods.has('buoys')) drawBuoy(150, 230);
  drawBuoy(300, 220);
  // lighthouse on rocks
  fillEllipse(332, 238, 52, 14, '#3a3348');
  fillTriangle(296, 240, 318, 222, 336, 240, '#443c54');
  fillTriangle(330, 242, 348, 224, 366, 242, '#443c54');
  fillQuad(320, 228, 344, 228, 340, 120, 324, 120, '#f2ead8');
  fillRectC(322, 196, 20, 12, '#c0392b');
  fillRectC(323, 168, 18, 12, '#c0392b');
  fillRectC(324, 140, 16, 12, '#c0392b');
  fillRectC(318, 104, 28, 16, '#2c3e50');
  fillCircle(332, 112, 6, '#ffe9a8');
  fillTriangle(314, 104, 350, 104, 332, 92, '#c0392b');
  fillRectC(328, 206, 8, 14, '#5b3a24');
  // pier foreground
  verticalGradient(0, 238, SCENE_W, 82, [[0, '#8a5a3a'], [1, '#6b4226']]);
  for (let i = 0; i < 6; i++) strokeLine(0, 250 + i * 12, SCENE_W, 250 + i * 12, 'rgba(60,35,15,0.4)', 2);
  const plankRand = mulberry32(77);
  for (let i = 0; i < 14; i++) {
    const px = plankRand() * SCENE_W, py = 242 + Math.floor(plankRand() * 6) * 12;
    strokeLine(px, py, px, py + 12, 'rgba(60,35,15,0.35)', 2);
  }
  fillRectC(28, 228, 8, 22, '#5b3a24'); fillRectC(148, 228, 8, 22, '#5b3a24'); fillRectC(268, 228, 8, 22, '#5b3a24');
  // v4 depth: soft shadows under the pier props
  drawSoftShadow(124, 284, 32, 5);
  drawSoftShadow(196, 294, 20, 4);
  drawSoftShadow(296, 292, 28, 5);
  // harbour sign (difference: the word changes)
  fillRectC(53, 238, 6, 36, '#5b3a24');
  drawSignBoard(56, 232, 88, 24, mods.has('sign') ? 'DERMAGA' : 'PELABUHAN', '#f7ead0', '#7a3b2e', 13);
  drawStandingGull(24, 252, 1);
  // barrels (difference: the top one is missing on the right)
  drawBarrel(106, 272); drawBarrel(124, 272); drawBarrel(142, 272);
  if (!mods.has('barrels')) drawBarrel(124, 252);
  // fisherman with rod and bucket (difference: hat colour)
  strokeLine(208, 268, 240, 240, '#5b3a24', 2.6);
  strokeLine(240, 240, 240, 262, 'rgba(240,240,240,0.7)', 1.2);
  fillCircle(240, 264, 1.8, '#e74c3c');
  drawPerson(196, 286, 1.05, '#2e86c1', '#34495e', '#e8b08a', mods.has('hat') ? '#e74c3c' : '#f5b041');
  fillQuad(214, 282, 230, 282, 227, 296, 217, 296, '#5dade2');
  fillEllipse(222, 282, 8, 2.4, '#a5dcf0');
  fillEllipse(172, 300, 13, 4, '#c9a86f'); fillEllipse(172, 300, 8, 2.6, '#8a6a3a');
  // pier lantern (difference: colour changed)
  fillRectC(236, 248, 4, 44, '#3c4450');
  fillCircle(238, 242, 11, mods.has('lantern') ? 'rgba(120,230,220,0.3)' : 'rgba(255,216,115,0.3)');
  fillCircle(238, 242, 6.4, mods.has('lantern') ? '#7fe8dc' : '#ffd873');
  fillRectC(232, 292, 12, 3, '#2c333c');
  // crates, cat and anchor
  drawCrate(276, 264, 34, 24, '#b07a45');
  drawCrate(284, 242, 26, 22, '#9c6a3a');
  if (!mods.has('cat')) drawCat(296, 284, 0.95, '#e8e0d0', '#9a8a72');
  drawAnchor(344, 290, mods.has('anchor') ? 1.35 : 1);
  fillEllipse(252, 306, 16, 3.6, 'rgba(30,20,10,0.25)');
  fillCircle(258, 302, 3, '#95a5a6'); fillCircle(266, 304, 2.6, '#7f8c8d');
  // v3 richness: rope coils, extra crates, water sparkle, reflections
  g.strokeStyle = '#c9a86f'; g.lineWidth = 2.4;
  g.beginPath(); g.arc(168, 300, 9, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(168, 300, 5, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(316, 304, 8, 0, Math.PI * 2); g.stroke();
  drawCrate(36, 284, 30, 22, '#9c6a3a');
  fillEllipse(51, 284, 10, 4, '#e8d8b8');
  drawWaterSparkle(202, 156, 232, 26);
  fillEllipse(332, 196, 10, 2.6, 'rgba(255,233,168,0.35)');
  fillEllipse(332, 212, 8, 2.2, 'rgba(255,233,168,0.28)');
  fillEllipse(152, 232, 22, 2.6, 'rgba(255,255,255,0.2)');
  fillEllipse(262, 238, 16, 2.2, 'rgba(255,255,255,0.18)');
  drawStandingGull(88, 292, 0.9);
  fillCircle(120, 306, 2.6, '#d5dde4'); fillCircle(132, 309, 2.2, '#aab7b8'); fillCircle(222, 310, 2.4, '#d5dde4');
  const starRand2 = mulberry32(300);
  for (let i = 0; i < 16; i++) fillCircle(starRand2() * SCENE_W, starRand2() * 50, 1.1, 'rgba(255,255,255,0.7)');
  fillEllipse(196, 292, 18, 3.4, 'rgba(30,20,10,0.25)');
  foregroundLayer('planks');
}

/* ================= SCENE 6: Lantern Night Market ================= */

function drawNightStall(x, y, w, awningA, awningB, counterColour) {
  drawAwning(x, y, w, awningA, awningB);
  fillRectC(x + 3, y + 14, w - 6, 8, '#6b4226');
  fillRectC(x + 6, y + 22, 7, 52, '#54331d');
  fillRectC(x + w - 13, y + 22, 7, 52, '#54331d');
  fillRectC(x + 2, y + 46, w - 4, 10, counterColour);
  fillEllipse(x + w / 2, y + 78, w * 0.42, 5, 'rgba(10,6,24,0.35)');
}

function drawSteamCurls(x, y, scale) {
  g.strokeStyle = 'rgba(240,244,255,0.75)'; g.lineWidth = 2.2 * scale; g.lineCap = 'round';
  [-8, 0, 8].forEach(dx => {
    g.beginPath();
    g.moveTo(x + dx * scale, y);
    g.quadraticCurveTo(x + (dx - 5) * scale, y - 9 * scale, x + dx * scale, y - 17 * scale);
    g.quadraticCurveTo(x + (dx + 5) * scale, y - 24 * scale, x + dx * scale, y - 31 * scale);
    g.stroke();
  });
}

function paintLanternNightMarket(mods) {
  // night sky with stars and rooftop silhouettes
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#191238'], [0.4, '#2a1c52'], [0.68, '#4a2a5e'], [1, '#6e3a52']]);
  sceneVignette('rgba(8,4,20,0.18)');
  const starRand = mulberry32(6606);
  for (let i = 0; i < 70; i++) fillCircle(starRand() * SCENE_W, starRand() * 110, 0.9 + starRand() * 1.1, 'rgba(255,255,255,' + (0.35 + starRand() * 0.55) + ')');
  if (mods.has('moon')) {
    fillCircle(326, 36, 12, '#f7ead0');
    fillCircle(319, 32, 10, '#21184a');
    fillCircle(326, 36, 20, 'rgba(247,234,208,0.14)');
  }
  fillRectC(0, 74, 64, 52, '#241a44'); fillTriangle(-4, 76, 32, 56, 68, 76, '#1a1236');
  fillRectC(308, 70, 64, 56, '#241a44'); fillTriangle(304, 72, 340, 52, 376, 72, '#1a1236');
  fillRectC(120, 84, 132, 42, '#2b1f4e'); fillTriangle(116, 86, 186, 66, 256, 86, '#1f163e');
  fillRectC(14, 88, 10, 13, '#ffd98a'); fillRectC(34, 88, 10, 13, '#ffbe6e');
  fillRectC(322, 84, 10, 13, '#ffd98a'); fillRectC(342, 84, 10, 13, '#ffbe6e');
  fillRectC(150, 96, 12, 12, '#ffd98a'); fillRectC(208, 96, 12, 12, '#ffbe6e');
  // main sign (difference: the words change)
  fillRectC(183, 70, 6, 18, '#3a2a1a');
  drawSignBoard(186, 58, 132, 24, mods.has('sign') ? 'FESTIVAL' : 'PASAR MALAM', '#3a2358', '#ffd98a', 14);
  // lantern strings + hero lanterns (differences)
  drawLanternString(6, 96, 180, 82, 6, ['#ff6b6b', '#ffd166', '#ff9f68', '#7fe8dc']);
  drawLanternString(196, 82, 366, 98, 6, ['#ffd166', '#ff6b6b', '#c39bd3', '#ff9f68']);
  drawLantern(64, 86, 11, mods.has('lanternL') ? '#5dade2' : '#e74c3c', mods.has('lanternL') ? 'rgba(93,173,226,0.22)' : 'rgba(231,76,60,0.22)');
  if (!mods.has('lanternR')) drawLantern(306, 88, 11, '#f39c12', 'rgba(243,156,18,0.22)');
  if (!mods.has('lanternMid')) drawLantern(186, 96, 8, '#ff8fab', 'rgba(255,143,171,0.2)');
  drawLantern(120, 74, 7, '#7fe8dc', 'rgba(127,232,220,0.16)');
  drawLantern(254, 76, 7, '#ffd166', 'rgba(255,209,102,0.16)');
  // banner over the centre stall (difference: words + colour)
  fillRectC(152, 116, 68, 3, '#3a2a1a');
  if (mods.has('banner')) {
    fillRectC(154, 119, 64, 18, '#5dade2');
    drawText('CAHAYA', 186, 128, 10, '#10384f');
  } else {
    fillRectC(154, 119, 64, 18, '#e74c3c');
    drawText('LENTERA', 186, 128, 10, '#ffe9a8');
  }
  // ground: warm cobbles lit by the stalls
  verticalGradient(0, 226, SCENE_W, 94, [[0, '#5e3a4a'], [1, '#3c2438']]);
  const cobbleRand = mulberry32(6607);
  for (let i = 0; i < 40; i++) fillEllipse(cobbleRand() * SCENE_W, 232 + cobbleRand() * 80, 7, 2.6, 'rgba(255,200,140,0.14)');
  for (let i = 0; i < 4; i++) strokeLine(0, 244 + i * 18, SCENE_W, 244 + i * 18, 'rgba(20,10,26,0.3)', 1.6);
  fillEllipse(186, 252, 150, 12, 'rgba(255,180,90,0.1)');
  // left noodle stall (difference: awning colour) + steam (difference)
  drawNightStall(16, 130, 116, mods.has('awning') ? '#16a085' : '#c0392b', mods.has('awning') ? '#d5f5e3' : '#fdebd0', '#8a5a33');
  fillCircle(54, 202, 13, '#95a5a6'); fillEllipse(54, 196, 13, 4, '#d5dde4');
  if (!mods.has('steam')) drawSteamCurls(54, 192, 1);
  fillCircle(88, 204, 8, '#e67e22'); fillCircle(88, 201, 5, '#f7dc6f');
  fillRectC(100, 196, 16, 12, '#f5b041'); drawText('MIE', 108, 202, 7, '#7a3b2e');
  drawSignBoard(100, 218, 30, 18, mods.has('price') ? '15K' : '10K', '#fff3d6', '#c0392b', 11);
  drawCrate(24, 224, 32, 22, '#7a4a2b'); drawFruitPile(40, 226, 12, '#e67e22', 6, 61);
  drawPerson(140, 232, 0.95, '#7a3b5e', '#2c2440', '#e8b08a', '#ffd166');
  // centre lantern stall + dumplings (difference: two gone)
  drawNightStall(142, 138, 88, '#7a3b8e', '#e8d8f8', '#8a5a33');
  drawLantern(158, 168, 6, '#ff6b6b', 'rgba(255,107,107,0.18)');
  drawLantern(214, 168, 6, '#ffd166', 'rgba(255,209,102,0.18)');
  fillEllipse(186, 204, 20, 6, '#d5dde4');
  const dumplingCount = mods.has('dumplings') ? 3 : 5;
  for (let i = 0; i < dumplingCount; i++) {
    fillEllipse(172 + i * 7, 198 - (i % 2) * 3, 4.4, 3.2, '#fdf0d8');
  }
  drawFruitPile(160, 212, 12, '#ff8fab', 5, 62);
  drawCrate(196, 216, 30, 22, '#7a4a2b');
  // right tea stall + teapot (difference colour)
  drawNightStall(252, 130, 108, '#2e5a7a', '#d6eaf8', '#8a5a33');
  const teapotColour = mods.has('teapot') ? '#9b59b6' : '#e74c3c';
  fillEllipse(306, 202, 12, 8.4, teapotColour);
  fillTriangle(295, 200, 289, 194, 297, 193, teapotColour);
  g.strokeStyle = teapotColour; g.lineWidth = 2.6;
  g.beginPath(); g.arc(306, 196, 7, Math.PI, 0); g.stroke();
  fillCircle(306, 193, 2.6, '#333');
  fillCircle(282, 206, 5, '#f7ead0'); fillCircle(330, 206, 5, '#f7ead0');
  fillRectC(268, 192, 18, 12, '#27ae60'); drawText('TEH', 277, 198, 7, '#fff');
  drawCrate(262, 224, 30, 22, '#7a4a2b'); drawFruitPile(277, 226, 11, '#a3d977', 5, 63);
  drawPerson(238, 244, 1, '#2e86c1', '#34495e', '#f0c297', mods.has('hat') ? '#e74c3c' : '#f5b041');
  // floor lantern (difference: it grows)
  const floorLampScale = mods.has('floorLamp') ? 1.45 : 1;
  fillRectC(139, 268, 3, 14, '#3a2a1a');
  drawLantern(140, 262, 7 * floorLampScale, '#ffd166', 'rgba(255,209,102,0.24)');
  drawLantern(22, 256, 6, '#ff6b6b', 'rgba(255,107,107,0.18)');
  drawLantern(356, 250, 6, '#7fe8dc', 'rgba(127,232,220,0.16)');
  // tables, stools, people, animals (dog + cat differences)
  drawSoftShadow(96, 288, 26, 5);
  drawSoftShadow(282, 302, 24, 5);
  drawSoftShadow(186, 288, 18, 4);
  fillEllipse(96, 268, 20, 6, '#8a5a33'); fillRectC(93, 268, 5, 16, '#6b4226');
  fillCircle(90, 262, 4.4, '#f7ead0'); fillCircle(102, 262, 4.4, '#f7ead0');
  fillRectC(70, 272, 12, 10, '#6b4226'); fillRectC(112, 272, 12, 10, '#6b4226');
  drawPerson(186, 282, 0.9, '#c0392b', '#2c2440', '#e8b08a', null);
  fillEllipse(282, 284, 18, 5.4, '#8a5a33'); fillRectC(280, 284, 5, 14, '#6b4226');
  if (mods.has('dog')) drawDog(44, 268, 1, '#d8c9a3');
  if (!mods.has('cat')) drawCat(330, 262, 1, '#3c4450', '#22262e');
  drawFlowerPot(118, 292, '#7a3b8e', '#ffd166');
  drawFlowerPot(318, 296, '#2e5a7a', '#ff8fab');
  fillEllipse(214, 302, 16, 4, 'rgba(255,190,90,0.16)');
  fillEllipse(60, 306, 14, 3.4, 'rgba(255,190,90,0.13)');
  drawBunting(16, 122, 140, 112, ['#ff6b6b', '#ffd166', '#7fe8dc', '#ff8fab']);
  drawBunting(232, 112, 360, 124, ['#ffd166', '#ff8fab', '#ff6b6b', '#7fe8dc']);
  drawForegroundSilhouetteHeads('rgba(12,8,26,0.55)');
}

/* ================= SCENE 7: Snowy Village ================= */

function drawSnowman(x, y, mods) {
  groundShadow(x, y + 30, 26);
  fillCircle(x, y + 16, 17, '#ffffff');
  fillCircle(x, y - 6, 12, '#ffffff');
  fillCircle(x, y - 22, 8.4, '#ffffff');
  fillEllipse(x - 5, y - 26, 4, 2.4, 'rgba(190,220,245,0.6)');
  // hat (difference colour)
  fillRectC(x - 9, y - 32, 18, 3.4, mods.has('hat') ? '#2e86c1' : '#c0392b');
  pathRoundRect(x - 6, y - 42, 12, 11, 3); g.fillStyle = mods.has('hat') ? '#2e86c1' : '#c0392b'; g.fill();
  // carrot nose (difference: gone)
  if (!mods.has('nose')) fillTriangle(x + 3, y - 23, x + 17, y - 20.4, x + 3, y - 19.6, '#e67e22');
  fillCircle(x - 3, y - 24, 1.4, '#222'); fillCircle(x + 3, y - 24, 1.4, '#222');
  // buttons (difference: one missing)
  const buttonCount = mods.has('buttons') ? 2 : 3;
  for (let i = 0; i < buttonCount; i++) fillCircle(x, y - 8 + i * 8, 1.9, '#2c3e50');
  strokeLine(x - 11, y - 8, x - 22, y - 16, '#7a4a2b', 2.6);
  strokeLine(x + 11, y - 8, x + 22, y - 18, '#7a4a2b', 2.6);
  fillRectC(x - 8, y - 15, 16, 4.4, '#27ae60');
}

function paintSnowyVillage(mods) {
  // pale winter sky, falling-snow specks (fixed seed: identical panels)
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#b8d4ea'], [0.45, '#d6e8f5'], [0.72, '#eef6fb'], [1, '#ffffff']]);
  sceneVignette('rgba(90,130,170,0.12)');
  if (!mods.has('sun')) { fillCircle(54, 40, 13, '#ffedb8'); fillCircle(54, 40, 20, 'rgba(255,237,184,0.35)'); }
  drawCloud(150, 34, 0.9, 'rgba(255,255,255,0.9)');
  drawCloud(268, 56, 0.7, 'rgba(255,255,255,0.8)');
  if (mods.has('bird')) drawBird(200, 50, 1.1, '#4a6a7a');
  drawBird(120, 64, 0.8, '#6a8aa0');
  // distant snowy hills + pine forest
  fillEllipse(60, 140, 120, 30, '#e8f2fa');
  fillEllipse(320, 138, 120, 32, '#ddeef9');
  drawSnowPine(24, 142, 0.9, false);
  drawSnowPine(356, 146, 1, false);
  drawSnowPine(140, 132, 0.7, false);
  // snow ground
  verticalGradient(0, 150, SCENE_W, 170, [[0, '#f4fafe'], [1, '#dceef9']]);
  const driftRand = mulberry32(7707);
  for (let i = 0; i < 26; i++) fillEllipse(driftRand() * SCENE_W, 160 + driftRand() * 150, 14 + driftRand() * 16, 3 + driftRand() * 3, 'rgba(180,212,238,0.3)');
  // v4 depth: soft shadows grounding the three houses
  drawSoftShadow(77, 167, 50, 6);
  drawSoftShadow(186, 173, 52, 6);
  drawSoftShadow(297, 167, 50, 6);
  // left house: chimney smoke, dark window, wreath (differences)
  drawSnowHouse(34, 118, 86, '#f2d5b8', '#a5563a');
  fillRectC(86, 86, 12, 22, '#8a5a33');
  if (!mods.has('smoke')) {
    fillCircle(92, 80, 5, 'rgba(255,255,255,0.85)');
    fillCircle(98, 70, 6.4, 'rgba(255,255,255,0.75)');
    fillCircle(106, 60, 7.6, 'rgba(255,255,255,0.6)');
  }
  if (mods.has('window')) {
    fillRectC(42, 130, 13, 13, '#5d7a90');
    strokeLine(48, 130, 48, 143, '#3c5266', 1.6);
  }
  if (!mods.has('wreath')) {
    g.strokeStyle = '#2e8c44'; g.lineWidth = 3.4;
    g.beginPath(); g.arc(77, 150, 6, 0, Math.PI * 2); g.stroke();
    fillCircle(77, 144, 2, '#e74c3c'); fillCircle(72, 153, 1.8, '#ffd166'); fillCircle(82, 153, 1.8, '#e74c3c');
  }
  // centre house: roof colour + village sign (differences)
  drawSnowHouse(142, 124, 88, '#d8e8f5', mods.has('roof') ? '#2e86c1' : '#c0392b');
  fillRectC(196, 94, 11, 20, '#8a5a33');
  fillCircle(202, 88, 4.6, 'rgba(255,255,255,0.8)');
  fillRectC(183, 172, 5, 22, '#7a4a2b');
  drawSignBoard(186, 168, 92, 20, mods.has('sign') ? 'DESA ES' : 'DESA SALJU', '#7a4a2b', '#fff3d6', 12);
  // right house: icicles + window cat (differences)
  drawSnowHouse(254, 118, 86, '#f5e0c8', '#7a5a9e');
  fillTriangle(256, 122, 262, 122, 259, 136, 'rgba(190,225,250,0.9)');
  if (!mods.has('icicles')) fillTriangle(264, 122, 270, 122, 267, 138, 'rgba(190,225,250,0.9)');
  fillTriangle(272, 122, 278, 122, 275, 134, 'rgba(190,225,250,0.9)');
  if (mods.has('catWin')) {
    fillEllipse(324, 140, 4.6, 3.2, '#3c4450');
    fillCircle(328, 136, 2.6, '#3c4450');
    fillTriangle(326, 134, 327, 131, 329, 134, '#3c4450');
    fillTriangle(329, 134, 331, 131, 331, 135, '#3c4450');
  }
  // decorated pines + tree star (difference: appears)
  drawSnowPine(330, 196, 1.25, true);
  if (mods.has('star')) drawStar(330, 108, 7, '#ffd166');
  drawSnowPine(36, 206, 1.05, true);
  drawSnowPine(128, 216, 0.8, false);
  // lamp post (difference: the light colour)
  fillRectC(236, 182, 4, 52, '#3c4450');
  fillCircle(238, 176, 10, mods.has('lamp') ? 'rgba(127,232,220,0.3)' : 'rgba(255,216,115,0.3)');
  fillCircle(238, 176, 6, mods.has('lamp') ? '#7fe8dc' : '#ffd873');
  fillRectC(232, 234, 12, 3, '#2c333c');
  drawLampPost(96, 240, 44);
  // frozen pond with skate marks
  fillEllipse(96, 262, 62, 20, '#bfe0f2');
  fillEllipse(96, 258, 50, 15, '#d6eefc');
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.4;
  g.beginPath(); g.ellipse(96, 260, 30, 8, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.ellipse(96, 260, 16, 4.4, 0, 0, Math.PI * 2); g.stroke();
  // sled (difference colour)
  const sledColour = mods.has('sled') ? '#27ae60' : '#c0392b';
  fillRectC(130, 266, 40, 6, sledColour);
  fillRectC(134, 272, 5, 8, '#7a4a2b'); fillRectC(160, 272, 5, 8, '#7a4a2b');
  g.strokeStyle = '#5d6d7e'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(126, 282); g.lineTo(176, 282); g.stroke();
  g.beginPath(); g.arc(178, 279, 4, -Math.PI / 2, Math.PI / 2); g.stroke();
  fillCircle(144, 262, 5, '#f7dc6f'); fillCircle(158, 262, 5, '#5dade2');
  // footprints (difference: the trail changes)
  const printSteps = mods.has('prints') ? 3 : 5;
  for (let i = 0; i < printSteps; i++) {
    fillEllipse(92 + i * 9, 292 + (i % 2) * 5, 3.6, 2.2, 'rgba(150,190,225,0.65)');
  }
  // snowman (hat, nose, buttons are differences)
  drawSnowman(296, 232, mods);
  // gift (difference: appears)
  if (mods.has('gift')) {
    fillRectC(330, 276, 20, 16, '#e74c3c');
    fillRectC(330, 276, 20, 4, '#ffd166');
    fillRectC(338, 276, 4, 16, '#ffd166');
    fillEllipse(336, 274, 4, 2.4, '#ffd166'); fillEllipse(344, 274, 4, 2.4, '#ffd166');
  }
  // children, snowballs, shovel, fence
  drawPerson(206, 268, 0.85, '#e67e22', '#34495e', '#f0c297', '#c0392b');
  drawPerson(224, 272, 0.8, '#5dade2', '#5d4037', '#e8b08a', '#27ae60');
  fillCircle(248, 288, 6, '#ffffff'); fillCircle(248, 280, 4.4, '#ffffff'); fillCircle(248, 274, 3, '#ffffff');
  fillCircle(176, 292, 4, '#ffffff'); fillCircle(186, 296, 3.4, '#ffffff');
  strokeLine(56, 272, 48, 292, '#a06a3a', 3);
  fillTriangle(42, 292, 54, 292, 48, 304, '#c0392b');
  for (let i = 0; i < 8; i++) fillRectC(150 + i * 14, 196, 3.4, 12, 'rgba(122,74,43,0.6)');
  strokeLine(148, 201, 262, 201, 'rgba(122,74,43,0.55)', 2.4);
  // falling snow specks, identical on both panels (fixed seed)
  const snowRand = mulberry32(7708);
  for (let i = 0; i < 60; i++) fillCircle(snowRand() * SCENE_W, snowRand() * SCENE_H, 1 + snowRand() * 1.4, 'rgba(255,255,255,0.75)');
  // foreground snow sparkle along the bottom edge
  const sparkleRand = mulberry32(91);
  for (let i = 0; i < 30; i++) {
    const x = sparkleRand() * SCENE_W, y = 300 + sparkleRand() * 16;
    drawStar(x, y, 2 + sparkleRand() * 1.6, 'rgba(255,255,255,0.9)');
    fillCircle(x + 8, y + 3, 1.2, 'rgba(190,220,245,0.8)');
  }
  fillEllipse(60, 316, 40, 6, 'rgba(255,255,255,0.65)');
  fillEllipse(310, 317, 44, 6, 'rgba(255,255,255,0.6)');
  foregroundLayer('snow');
}

/* ================= SCENE 8: Beach Boardwalk ================= */

function drawPalmTree(x, yBase, lean, coconutCount) {
  const topX = x + lean, topY = yBase - 178;
  g.strokeStyle = '#8a5a33'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, yBase);
  g.quadraticCurveTo(x + lean * 0.4, yBase - 90, topX, topY); g.stroke();
  g.strokeStyle = '#a06a3a'; g.lineWidth = 3;
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const px = x + lean * t * t, py = yBase - 178 * t;
    strokeLine(px - 3, py, px + 3, py - 3, '#6b4226', 1.8);
  }
  for (let i = 0; i < 9; i++) {
    const angle = -Math.PI * 0.92 + i * (Math.PI * 0.84 / 8);
    const len = 44 - Math.abs(i - 4) * 3;
    const endX = topX + Math.cos(angle) * len, endY = topY + Math.sin(angle) * len * 0.55 + 13;
    g.strokeStyle = i % 2 ? '#2e9c4f' : '#3fb45f'; g.lineWidth = 3.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(topX, topY);
    g.quadraticCurveTo(topX + Math.cos(angle) * len * 0.55, topY + Math.sin(angle) * len * 0.4 - 7, endX, endY); g.stroke();
    for (let j = 1; j <= 3; j++) {
      const t = j / 4;
      const lx = topX + (endX - topX) * t, ly = topY + (endY - topY) * t - 4 * (1 - t);
      strokeLine(lx, ly, lx + 4, ly + 6, '#2e8c44', 1.6);
    }
  }
  const coconutSpots = [[-8, 9], [0, 13], [8, 9]];
  for (let i = 0; i < coconutCount; i++) {
    fillCircle(topX + coconutSpots[i][0], topY + coconutSpots[i][1], 4.6, '#6b4226');
    fillCircle(topX + coconutSpots[i][0] - 1.4, topY + coconutSpots[i][1] - 1.4, 1.4, '#a06a3a');
  }
}

function drawBeachUmbrella(x, y, r, wedgeCount, colourA, colourB, poleBottom) {
  strokeLine(x + 3, y + 4, x + 10, poleBottom, '#8a5a33', 3.4);
  for (let i = 0; i < wedgeCount; i++) {
    const a1 = Math.PI + (i / wedgeCount) * Math.PI;
    const a2 = Math.PI + ((i + 1) / wedgeCount) * Math.PI;
    g.fillStyle = i % 2 ? colourA : colourB;
    g.beginPath(); g.moveTo(x, y);
    g.arc(x, y, r, a1, a2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,60,30,0.25)'; g.lineWidth = 1.2; g.stroke();
  }
  for (let i = 0; i < wedgeCount; i++) {
    const a = Math.PI + ((i + 0.5) / wedgeCount) * Math.PI;
    fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.2, colourA);
  }
  fillCircle(x, y - r - 2, 3, '#e74c3c');
  strokeLine(x, y - r, x, y - r - 6, '#8a5a33', 2);
}

function drawSailboat(x, y, scale, sailColour, sailScale) {
  fillEllipse(x, y + 9 * scale, 30 * scale, 3.4 * scale, 'rgba(20,70,100,0.3)');
  fillQuad(x - 28 * scale, y, x + 28 * scale, y, x + 20 * scale, y + 10 * scale, x - 20 * scale, y + 10 * scale, '#c0392b');
  fillRectC(x - 28 * scale, y, 56 * scale, 3 * scale, '#f7ead0');
  strokeLine(x, y, x, y - 52 * scale, '#5b3a24', 3 * scale);
  const top = y - 52 * scale * sailScale;
  fillTriangle(x + 3 * scale, top, x + 3 * scale, y - 3 * scale, x + 26 * scale * sailScale, y - 3 * scale, sailColour);
  fillTriangle(x - 3 * scale, y - 44 * scale, x - 3 * scale, y - 3 * scale, x - 20 * scale, y - 3 * scale, '#fdf6e3');
  fillTriangle(x, y - 52 * scale, x + 9 * scale, y - 49 * scale, x, y - 46 * scale, '#f5b041');
  fillCircle(x - 12 * scale, y - 6 * scale, 3.4 * scale, '#f0c297');
  fillCircle(x + 12 * scale, y - 6 * scale, 3.4 * scale, '#e8b08a');
}

function drawLifeguardTower(mods) {
  drawSoftShadow(82, 254, 40, 8);
  strokeLine(64, 190, 58, 250, '#8a5a33', 5);
  strokeLine(100, 190, 106, 250, '#8a5a33', 5);
  strokeLine(62, 220, 103, 220, '#a06a3a', 3.4);
  strokeLine(60, 236, 105, 236, '#a06a3a', 3.4);
  for (let i = 0; i < 5; i++) strokeLine(70 + i * 6, 196 + i * 11, 94 + i * 2, 196 + i * 11, '#c9a86f', 2.6);
  pathRoundRect(54, 152, 56, 40, 4); g.fillStyle = '#fdf6e3'; g.fill();
  g.strokeStyle = '#c9a86f'; g.lineWidth = 2.4; g.stroke();
  fillRectC(66, 160, 32, 20, '#bfe9f7');
  strokeLine(82, 160, 82, 180, '#c9a86f', 2.4);
  fillRectC(74, 184, 16, 5, '#e74c3c'); fillRectC(79.5, 178.5, 5, 16, '#e74c3c');
  fillTriangle(46, 154, 118, 154, 82, 130, mods.has('roof') ? '#2e86c1' : '#e74c3c');
  fillTriangle(46, 154, 118, 154, 82, 140, 'rgba(255,255,255,0.25)');
  strokeLine(82, 130, 82, 108, '#5b3a24', 2.6);
  if (!mods.has('towerFlag')) fillTriangle(82, 108, 100, 114, 82, 120, '#f5b041');
  fillCircle(82, 107, 2.4, '#c0392b');
  g.strokeStyle = '#e74c3c'; g.lineWidth = 4;
  g.beginPath(); g.arc(112, 204, 8, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#fdf6e3'; g.lineWidth = 4;
  g.beginPath(); g.arc(112, 204, 8, 0.4, 1.1); g.stroke();
  g.beginPath(); g.arc(112, 204, 8, 2.2, 2.9); g.stroke();
  g.beginPath(); g.arc(112, 204, 8, 4.0, 4.7); g.stroke();
}

function drawIceCreamCart(mods) {
  drawSoftShadow(200, 254, 38, 7);
  fillCircle(184, 250, 7, '#3c4450'); fillCircle(184, 250, 3, '#95a5a6');
  fillCircle(218, 250, 7, '#3c4450'); fillCircle(218, 250, 3, '#95a5a6');
  pathRoundRect(170, 222, 60, 26, 5); g.fillStyle = '#fdf6e3'; g.fill();
  g.strokeStyle = '#e8b04b'; g.lineWidth = 2.4; g.stroke();
  drawSignBoard(200, 235, 56, 17, mods.has('cartSign') ? 'GELATO' : 'ES KRIM', '#ff8fab', '#ffffff', 10.5);
  fillRectC(166, 214, 68, 8, '#e8b04b');
  drawAwning(164, 196, 72, '#e74c3c', '#fdf6e3');
  strokeLine(168, 196, 168, 222, '#8a5a33', 3);
  strokeLine(232, 196, 232, 222, '#8a5a33', 3);
  fillTriangle(212, 196, 224, 196, 218, 210, '#e8b06b');
  strokeLine(214, 200, 222, 200, '#c98d5a', 1.4); strokeLine(215, 204, 221, 204, '#c98d5a', 1.4);
  fillCircle(218, 193, 7.4, mods.has('scoop') ? '#7fe8b0' : '#ff8fab');
  fillCircle(215.6, 190.6, 2.2, 'rgba(255,255,255,0.55)');
  fillCircle(218, 185, 2.2, '#c0392b');
  fillCircle(182, 208, 5, '#f7dc6f'); fillCircle(192, 208, 5, '#7fe8b0'); fillCircle(202, 208, 5, '#ff8fab');
  fillRectC(176, 210, 5, 6, '#e8b06b'); fillRectC(186, 210, 5, 6, '#e8b06b'); fillRectC(196, 210, 5, 6, '#e8b06b');
}

function drawSandcastle(mods) {
  drawSoftShadow(98, 290, 38, 7);
  fillEllipse(98, 288, 40, 6, 'rgba(120,190,230,0.45)');
  fillQuad(68, 288, 128, 288, 120, 262, 76, 262, '#eec27a');
  fillRectC(70, 252, 16, 34, '#eec27a'); fillRectC(110, 252, 16, 34, '#eec27a');
  fillRectC(84, 244, 28, 42, '#f2cd85');
  [70, 110, 84].forEach((x, i) => {
    const w = i === 2 ? 28 : 16;
    for (let j = 0; j < 3; j++) fillRectC(x + 1 + j * (w / 3), (i === 2 ? 244 : 252) - 5, w / 3 - 2, 6, '#eec27a');
  });
  fillEllipse(98, 282, 7, 9, '#a06a3a');
  fillEllipse(98, 280, 5, 7, '#6b4226');
  fillRectC(76, 262, 6, 8, '#a06a3a'); fillRectC(114, 262, 6, 8, '#a06a3a');
  for (let i = 0; i < 4; i++) strokeLine(72, 268 + i * 5, 124, 268 + i * 5, 'rgba(160,106,58,0.35)', 1.4);
  fillCircle(80, 276, 2.2, '#ff8fab'); fillCircle(116, 274, 2.2, '#7fe8dc'); fillCircle(88, 258, 2, '#ffffff');
  strokeLine(98, 244, 98, 226, '#8a5a33', 2.4);
  if (!mods.has('castleFlag')) fillTriangle(98, 226, 113, 231, 98, 236, '#2e86c1');
  fillCircle(98, 225, 2, '#e74c3c');
  // bucket + spade beside the castle (bucket colour is a difference)
  fillQuad(131, 256, 149, 256, 146, 274, 134, 274, mods.has('bucket') ? '#2e86c1' : '#e74c3c');
  fillEllipse(140, 256, 9, 2.6, '#f2cd85');
  g.strokeStyle = '#5d6d7e'; g.lineWidth = 2;
  g.beginPath(); g.arc(140, 256, 8, Math.PI, 0); g.stroke();
  strokeLine(152, 268, 160, 258, '#f5b041', 3);
  fillEllipse(162, 256, 4.4, 3, '#f5b041');
}

function drawBeachBall(x, y, mods) {
  drawSoftShadow(x, y + 15, 19, 4.4);
  fillCircle(x, y, 16, '#fdf6e3');
  const wedges = mods.has('beachBall') ? ['#9b59b6', '#fdf6e3', '#27ae60', '#fdf6e3', '#e67e22'] : ['#e74c3c', '#fdf6e3', '#2e86c1', '#fdf6e3', '#f5b041'];
  for (let i = 0; i < 5; i++) {
    g.fillStyle = wedges[i];
    g.beginPath(); g.moveTo(x, y);
    g.arc(x, y, 16, -Math.PI / 2 + i * Math.PI * 2 / 5, -Math.PI / 2 + (i + 1) * Math.PI * 2 / 5);
    g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(90,60,30,0.3)'; g.lineWidth = 1.4;
  g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.stroke();
  fillCircle(x - 5, y - 6, 3, 'rgba(255,255,255,0.55)');
}

function drawCrab(x, y) {
  drawSoftShadow(x, y + 9, 16, 3.4);
  for (let i = -1; i <= 1; i++) {
    strokeLine(x - 8, y + 3, x - 16, y + 8 + i * 3, '#e67e22', 2.2);
    strokeLine(x + 8, y + 3, x + 16, y + 8 + i * 3, '#e67e22', 2.2);
  }
  fillEllipse(x, y, 11, 7, '#e67e22');
  fillCircle(x - 13, y - 6, 5, '#e67e22'); fillCircle(x + 13, y - 6, 5, '#e67e22');
  fillCircle(x - 14.6, y - 7.6, 2, '#fdf0d8'); fillCircle(x + 14.6, y - 7.6, 2, '#fdf0d8');
  strokeLine(x - 3, y - 6, x - 4, y - 11, '#c95d1e', 2);
  strokeLine(x + 3, y - 6, x + 4, y - 11, '#c95d1e', 2);
  fillCircle(x - 4, y - 12, 2.2, '#ffffff'); fillCircle(x + 4, y - 12, 2.2, '#ffffff');
  fillCircle(x - 4, y - 12, 1.1, '#222'); fillCircle(x + 4, y - 12, 1.1, '#222');
}

function paintBeachBoardwalk(mods) {
  // bright midday sky, sea band, sand — large shapes that read small
  skyGradient('#7fd4f7', '#bdeffc', '#ffe9b8');
  sceneVignette('rgba(30,90,130,0.13)');
  if (!mods.has('sun')) { fillCircle(48, 36, 16, '#ffdf6b'); fillCircle(48, 36, 24, 'rgba(255,223,107,0.32)'); }
  drawCloud(112, 30, 0.95, 'rgba(255,255,255,0.95)');
  drawCloud(216, 22, 0.75, 'rgba(255,255,255,0.9)');
  drawCloud(330, 78, 0.6, 'rgba(255,255,255,0.85)');
  drawBird(150, 38, 1, '#3a6a8a'); drawBird(208, 54, 0.85, '#3a6a8a');
  if (mods.has('gulls')) drawBird(180, 44, 1.05, '#3a6a8a');
  drawBird(96, 58, 0.7, '#3a6a8a');
  // kite with a bow tail (colour + bow count are differences)
  const kiteColour = mods.has('kite') ? '#9b59b6' : '#e74c3c';
  fillTriangle(298, 30, 313, 48, 298, 66, kiteColour);
  fillTriangle(298, 30, 283, 48, 298, 66, '#f7dc6f');
  strokeLine(283, 48, 313, 48, 'rgba(0,0,0,0.2)', 1.6);
  g.strokeStyle = 'rgba(90,90,90,0.65)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(298, 66); g.quadraticCurveTo(286, 88, 280, 116); g.stroke();
  const bowCount = mods.has('kiteTail') ? 3 : 5;
  const bowSpots = [[293, 76], [289, 88], [286, 100], [283, 110], [281, 118]];
  for (let i = 0; i < bowCount; i++) {
    const bx = bowSpots[i][0], by = bowSpots[i][1];
    fillTriangle(bx - 5, by - 3, bx, by, bx - 5, by + 3, '#2ecc71');
    fillTriangle(bx + 5, by - 3, bx, by, bx + 5, by + 3, '#5dade2');
  }
  // sea with sparkle, foam edge and swimmers
  verticalGradient(0, 104, SCENE_W, 66, [[0, '#3fb6d9'], [0.55, '#57c8e8'], [1, '#a8e6f5']]);
  const waveRand = mulberry32(8808);
  for (let i = 0; i < 34; i++) {
    const wx = waveRand() * 340, wy = 110 + waveRand() * 52;
    strokeLine(wx, wy, wx + 10 + waveRand() * 8, wy, 'rgba(255,255,255,0.55)', 1.6);
  }
  drawWaterSparkle(8810, 108, 160, 18);
  fillCircle(96, 146, 5, '#f0c297'); fillEllipse(96, 153, 9, 3, 'rgba(255,255,255,0.7)');
  fillCircle(216, 152, 5, '#e8b08a'); fillEllipse(216, 159, 9, 3, 'rgba(255,255,255,0.7)');
  fillCircle(316, 140, 5, '#f0c297'); fillEllipse(316, 147, 9, 3, 'rgba(255,255,255,0.7)');
  drawSailboat(150, 140, 1.05, mods.has('sail') ? '#2a9d8f' : '#fdf6e3', 1);
  drawSailboat(262, 132, 0.82, '#f7dc6f', mods.has('sail2') ? 0.62 : 1);
  // wooden pier on the right with a fisher
  fillRectC(288, 148, 84, 8, '#a06a3a');
  for (let i = 0; i < 9; i++) strokeLine(292 + i * 9, 148, 292 + i * 9, 156, 'rgba(80,50,25,0.5)', 1.6);
  fillRectC(296, 156, 6, 26, '#7a4a2b'); fillRectC(330, 156, 6, 26, '#7a4a2b'); fillRectC(362, 156, 6, 26, '#7a4a2b');
  strokeLine(288, 138, 372, 138, '#8a5a33', 2.6);
  for (let i = 0; i < 6; i++) fillRectC(292 + i * 15, 138, 3.4, 11, '#8a5a33');
  drawPerson(344, 148, 0.8, '#27ae60', '#5d4037', '#e8b08a', '#f5b041');
  strokeLine(352, 128, 368, 116, '#5b3a24', 2.2);
  strokeLine(368, 116, 368, 140, 'rgba(240,240,240,0.7)', 1.1);
  // sand with speckles, shells and a boardwalk strip
  verticalGradient(0, 168, SCENE_W, 152, [[0, '#ffe6ae'], [1, '#f5cd7e']]);
  const foamRand = mulberry32(8811);
  for (let i = 0; i < 26; i++) fillEllipse(foamRand() * SCENE_W, 166 + foamRand() * 7, 8 + foamRand() * 9, 2.4, 'rgba(255,255,255,0.75)');
  fillRectC(0, 176, SCENE_W, 11, '#c99e67');
  for (let i = 0; i < 24; i++) strokeLine(4 + i * 15.5, 176, 4 + i * 15.5, 187, 'rgba(110,75,40,0.45)', 1.8);
  strokeLine(0, 181, SCENE_W, 181, 'rgba(110,75,40,0.3)', 1.4);
  const sandRand = mulberry32(8812);
  for (let i = 0; i < 110; i++) fillCircle(sandRand() * SCENE_W, 192 + sandRand() * 120, 1.3 + sandRand() * 1.2, 'rgba(190,140,70,0.35)');
  const shellRand = mulberry32(8813);
  for (let i = 0; i < 16; i++) {
    const sx = 14 + shellRand() * 344, sy = 250 + shellRand() * 58;
    fillEllipse(sx, sy, 4.4, 2.8, i % 2 ? '#fff3d6' : '#ffd9e8');
    strokeLine(sx - 3, sy, sx + 3, sy, 'rgba(190,140,90,0.5)', 1);
  }
  // palms frame the scene (right palm coconuts are a difference)
  drawPalmTree(18, 296, 10, 3);
  drawPalmTree(356, 298, -9, mods.has('coconut') ? 2 : 3);
  drawSoftShadow(24, 298, 26, 5);
  drawSoftShadow(350, 300, 26, 5);
  // tower, umbrellas, cart, castle — the large midground objects
  drawLifeguardTower(mods);
  drawSoftShadow(150, 250, 34, 6);
  drawBeachUmbrella(142, 198, 42, mods.has('umbrella') ? 5 : 8, '#e74c3c', '#fdf6e3', 248);
  drawPerson(126, 246, 0.85, '#2e86c1', '#e67e22', '#f0c297', null);
  fillEllipse(158, 244, 12, 5, '#ff8fab');
  drawSoftShadow(308, 246, 30, 5.4);
  drawBeachUmbrella(302, 194, 37, 7, mods.has('umbrella2') ? '#16a085' : '#e67e22', '#fdf6e3', 244);
  drawPerson(318, 242, 0.85, '#9b59b6', '#34495e', '#e8b08a', '#f7dc6f');
  drawIceCreamCart(mods);
  drawPerson(160, 248, 0.9, '#27ae60', '#5d4037', '#f0c297', '#e74c3c');
  drawSandcastle(mods);
  // surfboard stuck in the sand
  drawSoftShadow(242, 258, 13, 3.4);
  fillEllipse(242, 232, 8, 27, '#5dade2');
  fillEllipse(242, 232, 4.4, 22, '#f7dc6f');
  fillEllipse(242, 220, 3, 7, '#e74c3c');
  // towel (pattern is a difference), starfish and crab (appear), ball
  drawSoftShadow(196, 304, 32, 5);
  pathRoundRect(166, 282, 60, 20, 4); g.fillStyle = '#fdf6e3'; g.fill();
  if (mods.has('towel')) {
    for (let i = 0; i < 5; i++) fillCircle(176 + i * 11, 292, 3.4, '#5dade2');
    for (let i = 0; i < 4; i++) fillCircle(181 + i * 11, 298, 2.6, '#ff8fab');
  } else {
    fillRectC(166, 286, 60, 4, '#e74c3c'); fillRectC(166, 293, 60, 4, '#2e86c1'); fillRectC(166, 300, 60, 3, '#f5b041');
  }
  fillCircle(196, 290, 5, '#f0c297');
  if (mods.has('starfish')) drawStar(228, 266, 9, '#ff9f68');
  drawStar(52, 282, 6, '#ffb3a0');
  drawBeachBall(262, 290, mods);
  if (mods.has('crab')) drawCrab(322, 272);
  drawStandingGull(58, 272, 1.05);
  drawStandingGull(292, 258, 0.9);
  drawBunting(116, 152, 168, 194, ['#e74c3c', '#f5b041', '#2ecc71', '#5dade2']);
  drawBunting(234, 196, 272, 176, ['#ff8fab', '#5dade2', '#f5b041', '#2ecc71']);
  foregroundLayer('shells');
}

const SCENE_PAINTERS = [paintMorningMarket, paintWorkshop, paintParkPond, paintCozyKitchen, paintHarborDusk, paintLanternNightMarket, paintSnowyVillage, paintBeachBoardwalk];

function paintScene(levelIndex, mods) {
  SCENE_PAINTERS[levelIndex](mods);
}
