'use strict';
/* Double Take — scene painters.
   Five hand-drawn canvas scenes in a 372x320 coordinate space. Each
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

/* ================= SCENE 1: Morning Market ================= */

function paintMorningMarket(mods) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#ffe3b3'], [0.45, '#ffd9a0'], [0.72, '#f7c489'], [1, '#e8a86b']]);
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
  drawBunting(8, 120, 150, 104, ['#e74c3c', '#f5b041', '#2ecc71', '#5dade2', '#af7ac5']);
  drawBunting(230, 104, 366, 122, ['#f5b041', '#e74c3c', '#5dade2', '#2ecc71', '#af7ac5']);
  // ground
  verticalGradient(0, 236, SCENE_W, 84, [[0, '#d9a05b'], [1, '#b97e3f']]);
  const groundRand = mulberry32(77);
  for (let i = 0; i < 26; i++) fillEllipse(groundRand() * SCENE_W, 244 + groundRand() * 66, 7 + groundRand() * 8, 3 + groundRand() * 2, 'rgba(120,75,35,0.25)');
  fillEllipse(96, 292, 34, 7, 'rgba(140,190,230,0.55)');
  fillEllipse(96, 290, 24, 4, 'rgba(200,230,250,0.6)');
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
}

/* ================= SCENE 2: The Workshop ================= */

function paintWorkshop(mods) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#e8d5b5'], [0.6, '#dcc39a'], [1, '#c9a86f']]);
  fillRectC(0, 250, SCENE_W, 70, '#8a6a45');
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
  // workbench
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
  // picnic table, basket, mushrooms, frisbee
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
}

/* ================= SCENE 4: Cozy Kitchen ================= */

function paintCozyKitchen(mods) {
  verticalGradient(0, 0, SCENE_W, SCENE_H, [[0, '#fdf0d8'], [0.55, '#f7e3bc'], [1, '#eecfa0']]);
  fillRectC(0, 262, SCENE_W, 58, '#c98d5a');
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
  // stove + kettle (difference colour)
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
}

const SCENE_PAINTERS = [paintMorningMarket, paintWorkshop, paintParkPond, paintCozyKitchen, paintHarborDusk];

function paintScene(levelIndex, mods) {
  SCENE_PAINTERS[levelIndex](mods);
}
