'use strict';
/* Double Take — sound.
   Tiny WebAudio bleeps generated in code: no audio files, no network.
   The context is created lazily on the first sound so browsers that
   require a user gesture never block the game from starting. */

let audioContext = null;
let soundMuted = false;

function ensureAudioContext() {
  if (!audioContext) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (Ctor) audioContext = new Ctor();
  }
  return audioContext;
}

function playTone(fromHz, toHz, seconds, waveType, volume, delaySeconds) {
  if (soundMuted) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const start = ctx.currentTime + (delaySeconds || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = waveType || 'sine';
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, toHz), start + seconds);
    gain.gain.setValueAtTime(volume || 0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch (err) { /* sound is decoration; never break the game for it */ }
}

function playFindChime() {
  playTone(660, 990, 0.12, 'sine', 0.14);
  playTone(990, 1320, 0.14, 'sine', 0.10, 0.07);
}

function playWrongBuzz() { playTone(160, 90, 0.20, 'square', 0.07); }

function playHintTone() { playTone(880, 880, 0.25, 'sine', 0.08); }

function playCountdownTick() { playTone(1200, 1200, 0.05, 'sine', 0.05); }

function playWinArpeggio() {
  [523, 659, 784, 1046].forEach((hz, i) => playTone(hz, hz, 0.22, 'triangle', 0.12, i * 0.11));
}

function playButtonClick() { playTone(440, 520, 0.06, 'sine', 0.06); }

function toggleSoundMuted() { soundMuted = !soundMuted; return soundMuted; }

function setSoundMuted(value) { soundMuted = !!value; }
