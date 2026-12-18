"use strict";
// ============================================================
// AUDIO - Web Audio API synthesized sound effects
// ============================================================

let audioCtx = null;
function initAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  }
}
function beep(freq, dur, type='square', vol=0.08, slideTo=null) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(audioCtx.destination);
  o.type = type;
  o.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
  g.gain.setValueAtTime(vol, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  o.start();
  o.stop(audioCtx.currentTime + dur);
}
const SFX = {
  jump: () => beep(300, 0.15, 'square', 0.06, 600),
  land: () => beep(120, 0.08, 'sine', 0.08, 60),
  hurt: () => { beep(200, 0.2, 'sawtooth', 0.1, 80); beep(150, 0.25, 'square', 0.08, 50); },
  pickup: () => { beep(600, 0.08, 'square', 0.06); setTimeout(()=>beep(900, 0.12, 'square', 0.06), 80); },
  valve: () => { beep(200, 0.05, 'square', 0.04); setTimeout(()=>beep(250, 0.05, 'square', 0.04), 60); },
  explosion: () => { beep(80, 0.5, 'sawtooth', 0.15, 30); beep(40, 0.6, 'square', 0.12, 20); },
  match: () => beep(2000, 0.03, 'sawtooth', 0.03, 800),
  eeedig: () => { beep(400, 0.1, 'sawtooth', 0.05, 200); setTimeout(()=>beep(300, 0.15, 'sawtooth', 0.05, 150), 100); },
  complete: () => { [523,659,784,1047].forEach((f,i)=>setTimeout(()=>beep(f,0.2,'square',0.07),i*120)); },
  gameover: () => { [400,350,300,200].forEach((f,i)=>setTimeout(()=>beep(f,0.3,'sawtooth',0.08),i*200)); },
  knead: () => beep(100, 0.1, 'sine', 0.1, 50),
  countdown: () => beep(800, 0.1, 'square', 0.05),
  select: () => beep(500, 0.06, 'square', 0.05),
  eddieScream: () => { beep(800, 0.3, 'sawtooth', 0.06, 1200); setTimeout(()=>beep(1000,0.2,'sawtooth',0.05,600),150); },
};
