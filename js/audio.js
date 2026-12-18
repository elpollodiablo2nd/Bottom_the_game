"use strict";
// ============================================================
// AUDIO - Web Audio API synthesized sound effects + music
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

// ============================================================
// MUSIC - Original chiptune main theme (dramatic, minor key)
// Inspired by the over-the-top orchestral style of the show
// ============================================================

// Note frequencies
const NOTE = {
  C3:130.81, D3:146.83, E3:164.81, F3:174.61, G3:196.00, A3:220.00, B3:246.94,
  C4:261.63, D4:293.66, E4:329.63, F4:349.23, G4:392.00, A4:440.00, B4:493.88,
  C5:523.25, D5:587.33, E5:659.25, F5:698.46, G5:783.99, A5:880.00, B5:987.77,
  C6:1046.50, D6:1174.66, E6:1318.51, G6:1567.98,
  Bb3:233.08, Eb4:311.13, Ab4:415.30, Bb4:466.16, Eb5:622.25,
  Cs4:277.18, Fs4:369.99, Gs4:415.30, Cs5:554.37, Fs5:739.99,
};

// Music state
let musicPlaying = false;
let musicTimer = null;
let musicStep = 0;
let musicNextTime = 0;
let currentTrack = null;

// Schedule a single note with envelope
function playNote(freq, time, dur, type='square', vol=0.04) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(audioCtx.destination);
  o.type = type;
  o.frequency.setValueAtTime(freq, time);
  // ADSR-ish envelope
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.01);
  g.gain.setValueAtTime(vol, time + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.001, time + dur);
  o.start(time);
  o.stop(time + dur + 0.05);
}

// Timpani-like drum hit
function playDrum(time, vol=0.12, pitch=80) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(audioCtx.destination);
  o.type = 'sine';
  o.frequency.setValueAtTime(pitch, time);
  o.frequency.exponentialRampToValueAtTime(pitch * 0.3, time + 0.15);
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
  o.start(time);
  o.stop(time + 0.25);
}

// Snare/noise hit
function playSnare(time, vol=0.06) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(audioCtx.destination);
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(200, time);
  o.frequency.exponentialRampToValueAtTime(80, time + 0.08);
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
  o.start(time);
  o.stop(time + 0.1);
}

// ---- MAIN THEME ----
// Dramatic minor-key theme. 16 steps per bar, 4 bars loop.
// Tempo: 140 BPM, 16th notes = 0.107s per step
const THEME_BPM = 140;
const THEME_STEP_DUR = 60 / THEME_BPM / 4; // 16th note

// Lead melody (dramatic, soaring) - null = rest
const THEME_LEAD = [
  // Bar 1: Dramatic opening
  NOTE.A4, null, NOTE.C5, null, NOTE.E5, null, NOTE.D5, NOTE.C5,
  NOTE.B4, null, NOTE.G4, null, NOTE.A4, null, null, null,
  // Bar 2: Rising tension
  NOTE.A4, null, NOTE.C5, null, NOTE.E5, null, NOTE.G5, null,
  NOTE.F5, NOTE.E5, NOTE.D5, NOTE.C5, NOTE.B4, null, NOTE.G4, null,
  // Bar 3: Climax
  NOTE.A5, null, NOTE.G5, NOTE.E5, NOTE.F5, null, NOTE.D5, null,
  NOTE.E5, null, NOTE.C5, null, NOTE.D5, NOTE.E5, NOTE.F5, null,
  // Bar 4: Resolution
  NOTE.E5, null, NOTE.D5, NOTE.C5, NOTE.B4, null, NOTE.A4, null,
  NOTE.G4, NOTE.A4, NOTE.B4, NOTE.C5, NOTE.A4, null, null, null,
];

// Bass line (driving eighth notes)
const THEME_BASS = [
  // Bar 1
  NOTE.A3, null, NOTE.A3, null, NOTE.E3, null, NOTE.E3, null,
  NOTE.F3, null, NOTE.F3, null, NOTE.G3, null, NOTE.G3, null,
  // Bar 2
  NOTE.A3, null, NOTE.A3, null, NOTE.C4, null, NOTE.C4, null,
  NOTE.D3, null, NOTE.D3, null, NOTE.E3, null, NOTE.E3, null,
  // Bar 3
  NOTE.F3, null, NOTE.F3, null, NOTE.G3, null, NOTE.G3, null,
  NOTE.A3, null, NOTE.A3, null, NOTE.E3, null, NOTE.E3, null,
  // Bar 4
  NOTE.F3, null, NOTE.F3, null, NOTE.G3, null, NOTE.G3, null,
  NOTE.A3, null, NOTE.E3, null, NOTE.A3, null, null, null,
];

// Drum pattern: K=kick(timpani), S=snare, h=hihat(tick), .=rest
const THEME_DRUMS = [
  'K...S...K...S...',
  'K...S...K.K.S...',
  'K...S...K...S...',
  'K.K.S...K.K.S.SS',
];

// Harmony pad (sustained chords, every 2 bars)
const THEME_PAD = [
  { step: 0,  notes: [NOTE.A3, NOTE.C4, NOTE.E4], dur: THEME_STEP_DUR * 32 },
  { step: 32, notes: [NOTE.F3, NOTE.A3, NOTE.C4], dur: THEME_STEP_DUR * 16 },
  { step: 48, notes: [NOTE.G3, NOTE.B3, NOTE.D4], dur: THEME_STEP_DUR * 16 },
];

function scheduleThemeStep(step, time) {
  const s = step % 64; // 4 bars * 16 steps

  // Lead
  const leadNote = THEME_LEAD[s];
  if (leadNote) playNote(leadNote, time, THEME_STEP_DUR * 1.8, 'square', 0.035);

  // Bass
  const bassNote = THEME_BASS[s];
  if (bassNote) playNote(bassNote, time, THEME_STEP_DUR * 0.9, 'sawtooth', 0.025);

  // Drums
  const bar = Math.floor(s / 16);
  const drumChar = THEME_DRUMS[bar][s % 16];
  if (drumChar === 'K') playDrum(time, 0.1, 70);
  else if (drumChar === 'S') playSnare(time, 0.04);

  // Pad chords
  for (const pad of THEME_PAD) {
    if (pad.step === s) {
      for (const n of pad.notes) playNote(n, time, pad.dur, 'triangle', 0.012);
    }
  }
}

function musicScheduler() {
  if (!musicPlaying || !audioCtx) return;
  while (musicNextTime < audioCtx.currentTime + 0.15) {
    scheduleThemeStep(musicStep, musicNextTime);
    musicNextTime += THEME_STEP_DUR;
    musicStep = (musicStep + 1) % 64;
  }
  musicTimer = setTimeout(musicScheduler, 40);
}

function playTheme() {
  initAudio();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().then(() => { if (!musicPlaying) playTheme(); });
    return;
  }
  if (musicPlaying) return;
  musicPlaying = true;
  musicStep = 0;
  musicNextTime = audioCtx.currentTime + 0.1;
  musicScheduler();
}

function stopTheme() {
  musicPlaying = false;
  if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
}

