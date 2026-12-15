'use strict';
/* Double Take — visual effects ("juice").
   Particle bursts on a find, expanding rings, floating score text, a
   red X flash + trauma-decay shake on a wrong click, and a confetti
   celebration on the level-complete / win screens. Everything here is
   decoration: effects never change game state. With
   prefers-reduced-motion the shake and the falling confetti are
   replaced by still marks, and nothing flashes above 3 Hz. */

const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let particles = [];    // spark burst pieces {x, y, vx, vy, t, life, c}
let rings = [];        // expanding find rings {x, y, t}
let floaters = [];     // floating score text {x, y, text, t, c}
let confetti = [];     // celebration pieces {x, y, vx, vy, rot, vr, w, h, c, t, life}
let wrongFlash = null; // red X on a wrong click {x, y, t}
let shake = 0;         // screen-shake trauma, decays to 0

const CONFETTI_COLOURS = ['#ff5d8f', '#ffd166', '#7dff9a', '#5dade2', '#c39bd3', '#ff9f68'];

function spawnBurst(x, y) {
  if (REDUCED_MOTION) return;
  for (let i = 0; i < 16; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 40 + Math.random() * 110;
    particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
      t: 0, life: 0.55 + Math.random() * 0.3,
      c: ['#7dff9a', '#ffe066', '#8ad8ff', '#ffb3d9'][i % 4],
    });
  }
}

function spawnRing(x, y) {
  rings.push({ x, y, t: 0 });
}

function spawnFloater(x, y, text, colour) {
  floaters.push({ x, y, text, t: 0, c: colour });
}

function spawnWrongFlash(x, y) {
  wrongFlash = { x, y, t: 0 };
  if (!REDUCED_MOTION) shake = Math.min(1, shake + 0.45);
}

/* Confetti rains from the top of the stage and from two side cannons.
   With reduced motion the pieces hang still as a static celebration. */
function spawnConfetti() {
  for (let i = 0; i < 90; i++) {
    confetti.push({
      x: Math.random() * 768, y: -12 - Math.random() * 150,
      vx: (Math.random() - 0.5) * 46, vy: 52 + Math.random() * 90,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 7,
      w: 5 + Math.random() * 5, h: 3 + Math.random() * 4,
      c: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
      t: 0, life: 2.6 + Math.random() * 1.4,
    });
  }
  for (let i = 0; i < 26; i++) {
    const fromLeft = i % 2 === 0;
    confetti.push({
      x: fromLeft ? 8 : 760, y: 300 + Math.random() * 60,
      vx: (fromLeft ? 1 : -1) * (90 + Math.random() * 130),
      vy: -(150 + Math.random() * 170),
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
      w: 5 + Math.random() * 5, h: 3 + Math.random() * 4,
      c: CONFETTI_COLOURS[(i + 2) % CONFETTI_COLOURS.length],
      t: 0, life: 2.4 + Math.random() * 1.2,
    });
  }
}

function clearEffects() {
  particles = []; floaters = []; rings = []; confetti = [];
  wrongFlash = null; shake = 0;
}

function updateEffects(dt) {
  shake = Math.max(0, shake - dt * 1.8);
  rings = rings.filter(r => (r.t += dt) < 0.5);
  particles = particles.filter(p => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    return p.t < p.life;
  });
  floaters = floaters.filter(f => (f.t += dt) < 0.9);
  if (wrongFlash && (wrongFlash.t += dt) > 0.45) wrongFlash = null;
  confetti = confetti.filter(p => {
    p.t += dt;
    if (!REDUCED_MOTION) {
      p.x += p.vx * dt + Math.sin((p.t * 3) + p.rot) * 22 * dt;
      p.y += p.vy * dt;
      p.vy = Math.min(p.vy + 150 * dt, 120);
      p.rot += p.vr * dt;
    }
    return p.t < p.life;
  });
}

function shakeOffset() {
  if (shake <= 0 || REDUCED_MOTION) return { x: 0, y: 0 };
  const s = shake * shake * 7;
  return { x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s };
}

function drawEffects() {
  for (const ring of rings) {
    const p = ring.t / 0.5;
    g.strokeStyle = 'rgba(39,174,96,' + (1 - p) + ')'; g.lineWidth = 3;
    g.beginPath(); g.arc(ring.x, ring.y, 10 + p * 30, 0, Math.PI * 2); g.stroke();
  }
  for (const particle of particles) {
    g.globalAlpha = Math.max(0, 1 - particle.t / particle.life);
    fillCircle(particle.x, particle.y, 3.2, particle.c);
  }
  g.globalAlpha = 1;
  for (const floater of floaters) {
    g.globalAlpha = Math.max(0, 1 - floater.t / 0.9);
    drawText(floater.text, floater.x, floater.y - floater.t * 34, 16, floater.c);
  }
  g.globalAlpha = 1;
  if (wrongFlash) {
    const p = wrongFlash.t / 0.45;
    g.globalAlpha = Math.max(0, 1 - p);
    strokeLine(wrongFlash.x - 9, wrongFlash.y - 9, wrongFlash.x + 9, wrongFlash.y + 9, '#e74c3c', 4);
    strokeLine(wrongFlash.x + 9, wrongFlash.y - 9, wrongFlash.x - 9, wrongFlash.y + 9, '#e74c3c', 4);
    g.globalAlpha = 1;
  }
}

/* Drawn after the end-of-level overlay so the celebration falls in
   front of the panel. Pieces fade out over their last half second. */
function drawConfetti() {
  for (const piece of confetti) {
    g.save();
    g.globalAlpha = Math.max(0, Math.min(1, (piece.life - piece.t) / 0.5));
    g.translate(piece.x, piece.y);
    g.rotate(piece.rot);
    g.fillStyle = piece.c;
    g.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    g.restore();
  }
  g.globalAlpha = 1;
}
