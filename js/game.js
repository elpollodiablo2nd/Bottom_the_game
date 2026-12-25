"use strict";
// ============================================================
// GAME - Main loop, state machine, dialogue, rendering
// ============================================================

// ---------- Game State ----------
const STATE = { MENU:0, LEVEL_INTRO:1, PLAYING:2, PAUSED:3, LEVEL_COMPLETE:4, GAME_OVER:5, WIN:6, CONTROLS:7 };
let state = STATE.MENU;
let prevState = STATE.MENU;

let currentLevel = 0;
let score = 0;
let lives = 3;
let globalTimer = 0;

// ---------- Dialogue System ----------
let dialogueQueue = [];
let dialogueActive = null;
let dialogueCharIndex = 0;

function say(speaker, text, duration=3) {
  dialogueQueue.push({ speaker, text, duration, timer:0 });
}
function updateDialogue(dt) {
  if (dialogueActive) {
    dialogueActive.timer += dt;
    dialogueCharIndex += dt * 40;
    if (dialogueActive.timer > dialogueActive.duration + 1) dialogueActive = null;
  } else if (dialogueQueue.length > 0) {
    dialogueActive = dialogueQueue.shift();
    dialogueActive.timer = 0;
    dialogueCharIndex = 0;
  }
}
function drawDialogue() {
  if (!dialogueActive) return;
  const d = dialogueActive;
  const visibleChars = Math.floor(dialogueCharIndex);
  const text = d.text.substring(0, visibleChars);
  const boxH = 70;
  const boxY = H - boxH - 10;
  const speakerColor = d.speaker === 'RICHIE' ? '#ff6666' : d.speaker === 'EDDIE' ? '#66ff66' : '#ffcc00';
  
  rect(20, boxY, W-40, boxH, 'rgba(0,0,0,0.85)');
  rect(20, boxY, W-40, 3, speakerColor);
  rect(20, boxY+boxH-3, W-40, 3, speakerColor);
  
  ctx.fillStyle = speakerColor;
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(d.speaker + ':', 35, boxY + 28);
  
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px "Courier New", monospace';
  const words = text.split(' ');
  let line = '';
  let ly = boxY + 52;
  for (const word of words) {
    const test = line + word + ' ';
    if (ctx.measureText(test).width > W - 80) {
      ctx.fillText(line, 35, ly);
      line = word + ' ';
      ly += 22;
    } else line = test;
  }
  ctx.fillText(line, 35, ly);
}

// ---------- Game Variables ----------
let player = null;
let eddie = null;
let level = null;
let camera = { x: 0, y: 0 };
let levels = [];
let stateTimer = 0;
let menuSelection = 0;
let levelSelectIndex = 0;
let transitionAlpha = 0;
let transitioning = false;
let transitionCallback = null;

function initLevels() {
  levels = [createGasLevel(), createApocalypseLevel(), createDoughLevel(), createHalloweenLevel()];
}

function startGame() {
  score = 0;
  lives = 3;
  currentLevel = 0;
  loadLevel(0);
}

function loadLevel(index) {
  currentLevel = index;
  level = levels[index];
  level.reset();
  player = new Player(level.spawnX, level.spawnY);
  eddie = new Eddie(level.spawnX + 50, level.spawnY);
  camera.x = 0;
  state = STATE.LEVEL_INTRO;
  stateTimer = 0;
  dialogueQueue = [];
  dialogueActive = null;
  for (const line of level.intro) say(line.speaker, line.text, 3);
}

function nextLevel() {
  if (currentLevel + 1 < levels.length) loadLevel(currentLevel + 1);
  else { state = STATE.WIN; stateTimer = 0; SFX.complete(); }
}

function transitionTo(callback) {
  if (transitioning) return;
  transitioning = true;
  transitionCallback = callback;
  transitionAlpha = 0;
}
function updateTransition(dt) {
  if (!transitioning) return;
  transitionAlpha += dt * 3;
  if (transitionAlpha >= 1 && transitionCallback) {
    transitionCallback();
    transitionCallback = null;
  }
  if (transitionAlpha >= 2) { transitioning = false; transitionAlpha = 0; }
}
function drawTransition() {
  if (!transitioning) return;
  const a = transitionAlpha <= 1 ? transitionAlpha : 2 - transitionAlpha;
  ctx.fillStyle = `rgba(0,0,0,${clamp(a,0,1)})`;
  ctx.fillRect(0, 0, W, H);
}

// ============================================================
// UPDATE
// ============================================================
let prevStateForMusic = -1;
let isPortrait = false;

function checkOrientation() {
  if (!IS_TOUCH) { isPortrait = false; return; }
  isPortrait = window.innerHeight > window.innerWidth;
}
window.addEventListener('resize', checkOrientation);
window.addEventListener('orientationchange', checkOrientation);
checkOrientation();

function update(dt) {
  globalTimer += dt;
  updateDialogue(dt);
  checkOrientation();

  // Portrait mode on touch: freeze everything, show rotate warning
  if (isPortrait) {
    clearPresses();
    updateTransition(dt);
    return;
  }

  updateTransition(dt);

  // Music management: play theme on menu, stop during gameplay
  if (state !== prevStateForMusic) {
    if (state === STATE.MENU && prevStateForMusic !== STATE.CONTROLS) {
      playTheme();
    } else if (prevStateForMusic === STATE.MENU && state !== STATE.MENU && state !== STATE.CONTROLS) {
      stopTheme();
    }
    prevStateForMusic = state;
  }

  switch (state) {
    case STATE.MENU: updateMenu(dt); break;
    case STATE.LEVEL_INTRO:
      stateTimer += dt;
      if (stateTimer > 1 && dialogueQueue.length === 0 && !dialogueActive) state = STATE.PLAYING;
      if (consumePress('Space') || consumePress('Enter')) {
        dialogueQueue = []; dialogueActive = null; state = STATE.PLAYING;
      }
      break;
    case STATE.PLAYING: updatePlaying(dt); break;
    case STATE.PAUSED:
      if (consumePress('Escape') || consumePress('KeyP')) { state = STATE.PLAYING; SFX.select(); }
      break;
    case STATE.LEVEL_COMPLETE:
      stateTimer += dt;
      if (stateTimer > 2 && (consumePress('Space') || consumePress('Enter'))) transitionTo(() => nextLevel());
      break;
    case STATE.GAME_OVER:
      stateTimer += dt;
      if (stateTimer > 1 && (consumePress('Space') || consumePress('Enter')))
        transitionTo(() => { state = STATE.MENU; menuSelection = 0; });
      break;
    case STATE.WIN:
      stateTimer += dt;
      if (stateTimer > 2 && (consumePress('Space') || consumePress('Enter')))
        transitionTo(() => { state = STATE.MENU; menuSelection = 0; });
      break;
    case STATE.CONTROLS:
      if (consumePress('Space') || consumePress('Enter') || consumePress('Escape')) {
        state = STATE.MENU;
        dialogueQueue = []; dialogueActive = null;
      }
      break;
  }
  clearPresses();
}

function updateMenu(dt) {
  // Level select submenu mode
  if (menuSelection === 3) {
    if (consumePress('ArrowLeft') || consumePress('KeyA')) { levelSelectIndex = (levelSelectIndex - 1 + levels.length) % levels.length; SFX.select(); }
    if (consumePress('ArrowRight') || consumePress('KeyD')) { levelSelectIndex = (levelSelectIndex + 1) % levels.length; SFX.select(); }
    if (consumePress('Escape')) { menuSelection = 1; SFX.select(); }
    if (consumePress('Space') || consumePress('Enter')) {
      initAudio();
      transitionTo(() => { score = 0; lives = 3; loadLevel(levelSelectIndex); });
    }
    return;
  }
  
  // Main menu
  if (consumePress('ArrowUp') || consumePress('KeyW')) { menuSelection = (menuSelection - 1 + 3) % 3; SFX.select(); }
  if (consumePress('ArrowDown') || consumePress('KeyS')) { menuSelection = (menuSelection + 1) % 3; SFX.select(); }
  if (consumePress('Space') || consumePress('Enter')) {
    initAudio();
    SFX.select();
    if (menuSelection === 0) {
      transitionTo(() => startGame());
    } else if (menuSelection === 1) {
      levelSelectIndex = 0;
      menuSelection = 3;
    } else {
      state = STATE.CONTROLS;
      dialogueQueue = [
        {speaker:'RICHIE', text:'ARROWS or WASD to move. SPACE to jump. E or SHIFT for ability.', duration:5, timer:0},
        {speaker:'EDDIE', text:'And try not to die! Ha ha! ...I\'m joking. Or am I?', duration:4, timer:0},
        {speaker:'RICHIE', text:'ESC pauses. Now get on with it!', duration:3, timer:0},
      ];
      dialogueActive = null;
    }
  }
}

function updatePlaying(dt) {
  if (consumePress('Escape') || consumePress('KeyP')) { state = STATE.PAUSED; SFX.select(); return; }
  
  player.update(dt, level);
  eddie.update(dt, level, player);
  level.update(dt, player, eddie);
  
  const targetX = clamp(player.cx - W/2, 0, level.width - W);
  camera.x = lerp(camera.x, targetX, 0.1);
  
  if (!player.alive || player.health <= 0) {
    lives--;
    if (lives <= 0) { state = STATE.GAME_OVER; stateTimer = 0; SFX.gameover(); }
    else {
      player.health = player.maxHealth;
      player.alive = true;
      player.x = level.spawnX; player.y = level.spawnY;
      player.invincible = 2;
      say('EDDIE', choice(['You all right, Richie?','That looked like it hurt!','Have another go, champion!']), 2);
    }
  }
  
  if (level.completed && state === STATE.PLAYING) {
    state = STATE.LEVEL_COMPLETE;
    stateTimer = 0;
    score += Math.floor(level.timer) * 10;
    SFX.complete();
  }
  if (level.failed && state === STATE.PLAYING) player.damage(3);
}

// ============================================================
// DRAW
// ============================================================
function drawTouchControls() {
  if (!IS_TOUCH) return;
  if (state !== STATE.PLAYING && state !== STATE.PAUSED) return;

  const buttons = [
    { b: touchButtons.left,    label: '◀',    color: '#ffcc00', size: 36 },
    { b: touchButtons.right,   label: '▶',    color: '#ffcc00', size: 36 },
    { b: touchButtons.jump,    label: 'JUMP', color: '#44ff44', size: 20 },
    { b: touchButtons.ability, label: 'E',    color: '#ff6644', size: 36 },
    { b: touchButtons.pause,   label: 'II',   color: '#888888', size: 20 },
  ];

  for (const { b, label, color, size } of buttons) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.w / 2;
    // Outer glow when active
    if (b.active) {
      ctx.fillStyle = color + '33';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Button body
    ctx.fillStyle = b.active ? color + 'aa' : 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Border
    ctx.strokeStyle = b.active ? '#ffffff' : color + '66';
    ctx.lineWidth = b.active ? 3 : 2;
    ctx.stroke();
    // Label
    ctx.fillStyle = b.active ? '#000000' : 'rgba(255,255,255,0.85)';
    ctx.font = `bold ${size}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 1);
  }
  ctx.textBaseline = 'alphabetic';
}

// Portrait orientation warning for mobile
function drawOrientationWarning() {
  if (!IS_TOUCH) return;
  if (window.innerWidth >= window.innerHeight) return; // Landscape = fine

  ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
  ctx.fillRect(0, 0, W, H);

  // Rotating phone icon
  const cx = W / 2, cy = H / 2 - 60;
  const angle = Math.sin(globalTimer * 2) * 0.3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#ffcc00';
  ctx.lineWidth = 4;
  ctx.strokeRect(-30, -50, 60, 100);
  ctx.fillStyle = '#ffcc00';
  ctx.fillRect(-5, 40, 10, 4);
  ctx.restore();

  // Rotation arrow
  ctx.strokeStyle = '#ffcc00';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 80, -0.5, 1.5);
  ctx.stroke();
  ctx.fillStyle = '#ffcc00';
  ctx.beginPath();
  ctx.moveTo(cx + 70, cy + 40);
  ctx.lineTo(cx + 85, cy + 30);
  ctx.lineTo(cx + 75, cy + 55);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffcc00';
  ctx.font = 'bold 32px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ROTATE YOUR DEVICE', W / 2, H / 2 + 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px "Courier New", monospace';
  ctx.fillText('Bottom is best played in landscape', W / 2, H / 2 + 120);
  ctx.fillStyle = '#888888';
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('Turn your phone sideways 📐', W / 2, H / 2 + 155);
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  
  switch (state) {
    case STATE.MENU: drawMenu(); break;
    case STATE.LEVEL_INTRO:
    case STATE.PLAYING:
    case STATE.PAUSED:
      drawGame();
      if (state === STATE.LEVEL_INTRO) drawLevelIntro();
      if (state === STATE.PAUSED) drawPause();
      break;
    case STATE.LEVEL_COMPLETE: drawGame(); drawLevelComplete(); break;
    case STATE.GAME_OVER: drawGame(); drawGameOver(); break;
    case STATE.WIN: drawWin(); break;
    case STATE.CONTROLS: drawMenu(); drawDialogue(); break;
  }
  
  if (state !== STATE.CONTROLS) drawDialogue();
  drawTouchControls();
  drawTransition();

  // Portrait orientation warning overlays everything on touch devices
  if (isPortrait) drawOrientationWarning();
}

// ---- Pixel-art title screen background (homage to the original show) ----
// Pre-rendered to an offscreen canvas for performance
const titleBgCanvas = document.createElement('canvas');
titleBgCanvas.width = W;
titleBgCanvas.height = H;
const tbg = titleBgCanvas.getContext('2d');
let titleBgRendered = false;

function renderTitleBackground() {
  if (titleBgRendered) return;
  titleBgRendered = true;
  const c = tbg;

  // Deep dramatic gradient - dark reds and blacks like the show's title sequence
  const grad = c.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0d0303');
  grad.addColorStop(0.4, '#1a0808');
  grad.addColorStop(0.7, '#2a0d0d');
  grad.addColorStop(1, '#0a0202');
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);

  // Pixelated backdrop wall with subtle brick pattern
  c.fillStyle = 'rgba(60, 20, 20, 0.15)';
  for (let y = 0; y < H; y += 16) {
    for (let x = (y / 16) % 2 === 0 ? 0 : -16; x < W; x += 32) {
      c.fillRect(x, y, 30, 14);
    }
  }

  // Dramatic spotlight beams from top
  for (let i = 0; i < 3; i++) {
    const sx = W/2 + (i - 1) * 200;
    const beamGrad = c.createLinearGradient(sx, 0, sx + (i-1)*80, H);
    beamGrad.addColorStop(0, 'rgba(255, 220, 150, 0.08)');
    beamGrad.addColorStop(1, 'rgba(255, 220, 150, 0)');
    c.fillStyle = beamGrad;
    c.beginPath();
    c.moveTo(sx - 30, 0);
    c.lineTo(sx + 30, 0);
    c.lineTo(sx + 120 + (i-1)*80, H);
    c.lineTo(sx - 120 + (i-1)*80, H);
    c.closePath();
    c.fill();
  }

  // Stage floor with perspective lines
  c.fillStyle = '#150505';
  c.fillRect(0, H - 80, W, 80);
  c.strokeStyle = 'rgba(100, 40, 40, 0.3)';
  c.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    c.beginPath();
    c.moveTo(W/2 + (i - 6) * 30, H - 80);
    c.lineTo(W/2 + (i - 6) * 120, H);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0, H - 40); c.lineTo(W, H - 40);
  c.stroke();

  // Pixel-art "BOTTOM" logo - large block letters with 3D shadow
  drawPixelText(c, 'BOTTOM', W/2, 95, 12, '#ffcc00', '#8a6800', '#3a2800');

  // "THE GAME" subtitle in pixel font
  drawPixelText(c, 'THE GAME', W/2, 175, 5, '#ff4444', '#8a1010', '#3a0808');

  // Decorative pixel border frame
  c.strokeStyle = '#ffcc00';
  c.lineWidth = 4;
  c.strokeRect(8, 8, W - 16, H - 16);
  c.strokeStyle = '#8a6800';
  c.lineWidth = 2;
  c.strokeRect(14, 14, W - 28, H - 28);
  // Corner accents
  c.fillStyle = '#ffcc00';
  for (const [cx, cy] of [[8,8],[W-24,8],[8,H-24],[W-24,H-24]]) {
    c.fillRect(cx, cy, 16, 16);
  }
  c.fillStyle = '#1a0808';
  for (const [cx, cy] of [[12,12],[W-20,12],[12,H-20],[W-20,H-20]]) {
    c.fillRect(cx, cy, 8, 8);
  }
}

// Draw blocky pixel-art text (5x7 pixel font, scaled)
function drawPixelText(c, text, centerX, y, scale, color, shadowColor, deepShadow) {
  const FONT = {
    'B': ['11110','10001','10001','11110','10001','10001','11110'],
    'O': ['01110','10001','10001','10001','10001','10001','01110'],
    'T': ['11111','00100','00100','00100','00100','00100','00100'],
    'M': ['10001','11011','10101','10101','10001','10001','10001'],
    'H': ['10001','10001','10001','11111','10001','10001','10001'],
    'E': ['11111','10000','10000','11110','10000','10000','11111'],
    'G': ['01110','10001','10000','10111','10001','10001','01110'],
    'A': ['01110','10001','10001','11111','10001','10001','10001'],
    ' ': ['00000','00000','00000','00000','00000','00000','00000'],
  };
  const charW = 6 * scale; // 5 pixels + 1 space
  const totalW = text.length * charW - scale;
  let startX = centerX - totalW / 2;

  for (const ch of text) {
    const glyph = FONT[ch] || FONT[' '];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === '1') {
          const px = startX + col * scale;
          const py = y + row * scale;
          // Deep shadow (offset down-right)
          c.fillStyle = deepShadow;
          c.fillRect(px + scale, py + scale, scale, scale);
          // Mid shadow
          c.fillStyle = shadowColor;
          c.fillRect(px + scale * 0.5, py + scale * 0.5, scale, scale);
          // Main color
          c.fillStyle = color;
          c.fillRect(px, py, scale, scale);
          // Top highlight
          c.fillStyle = 'rgba(255,255,255,0.25)';
          c.fillRect(px, py, scale, Math.max(1, scale * 0.3));
        }
      }
    }
    startX += charW;
  }
}

function drawMenu() {
  renderTitleBackground();

  // Draw pre-rendered background
  ctx.drawImage(titleBgCanvas, 0, 0);

  // Animated spotlight sweep
  const sweepX = W/2 + Math.sin(globalTimer * 0.5) * 200;
  const sweepGrad = ctx.createLinearGradient(sweepX, 0, sweepX, H);
  sweepGrad.addColorStop(0, 'rgba(255, 230, 160, 0.06)');
  sweepGrad.addColorStop(1, 'rgba(255, 230, 160, 0)');
  ctx.fillStyle = sweepGrad;
  ctx.beginPath();
  ctx.moveTo(sweepX - 40, 0);
  ctx.lineTo(sweepX + 40, 0);
  ctx.lineTo(sweepX + 140, H);
  ctx.lineTo(sweepX - 140, H);
  ctx.closePath();
  ctx.fill();

  // Floating dust particles in the spotlight
  for (let i = 0; i < 30; i++) {
    const dx = ((i * 173 + globalTimer * 15 * (1 + i % 3)) % W);
    const dy = ((i * 97 + globalTimer * 8 * (1 + i % 2)) % (H - 100));
    const alpha = 0.1 + Math.sin(globalTimer * 2 + i) * 0.08;
    ctx.fillStyle = `rgba(255, 230, 180, ${alpha})`;
    ctx.fillRect(dx, dy, 2, 2);
  }

  // Richie and Eddie in dramatic poses on either side of the title
  const bounce = Math.sin(globalTimer * 2) * 4;
  const lean = Math.sin(globalTimer * 1.5) * 0.05;

  // Richie (left) - arms crossed, judgmental stare
  ctx.save();
  ctx.translate(W/2 - 310, 200 + bounce);
  ctx.rotate(-lean);
  drawSprite(RICHIE_IDLE, 0, 0, 5, false, RICHIE_PAL);
  ctx.restore();

  // Eddie (right) - goofy pose, looking the other way
  ctx.save();
  ctx.translate(W/2 + 230, 210 - bounce);
  ctx.rotate(lean);
  drawSprite(EDDIE_IDLE, 0, 0, 5, true, EDDIE_PAL);
  ctx.restore();

  // Character name labels
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 100, 100, 0.8)';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText('RICHIE', W/2 - 275, 390 + bounce);
  ctx.fillStyle = 'rgba(100, 255, 100, 0.8)';
  ctx.fillText('EDDIE', W/2 + 265, 395 - bounce);

  // Level select mode
  if (menuSelection === 3) {
    // Darken background for readability
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(W/2 - 250, 280, 500, 230);
    ctx.strokeStyle = '#ffcc00';
    ctx.lineWidth = 2;
    ctx.strokeRect(W/2 - 250, 280, 500, 230);

    ctx.fillStyle = '#ffcc00';
    ctx.font = 'bold 28px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SELECT LEVEL', W/2, 315);
    for (let i = 0; i < levels.length; i++) {
      const y = 360 + i * 38;
      if (i === levelSelectIndex) {
        ctx.fillStyle = `rgba(255, 200, 0, ${0.15 + Math.sin(globalTimer*5)*0.1})`;
        ctx.fillRect(W/2 - 200, y - 24, 400, 32);
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 22px "Courier New", monospace';
        ctx.fillText('▶ ' + levels[i].name + ' ◀', W/2, y);
      } else {
        ctx.fillStyle = '#999';
        ctx.font = '18px "Courier New", monospace';
        ctx.fillText(levels[i].name, W/2, y);
      }
    }
    ctx.fillStyle = '#888';
    ctx.font = '13px "Courier New", monospace';
    ctx.fillText('TAP or ←/→ to choose, SPACE to play, ESC to go back', W/2, H - 30);
    return;
  }

  // Menu items with pixel-art style buttons
  const items = ['START GAME', 'LEVEL SELECT', 'CONTROLS'];
  for (let i = 0; i < items.length; i++) {
    const y = 310 + i * 52;
    const selected = i === menuSelection;
    const btnW = 300, btnH = 40;
    const btnX = W/2 - btnW/2;

    if (selected) {
      // Glowing selected button
      const glow = 0.2 + Math.sin(globalTimer * 5) * 0.1;
      ctx.fillStyle = `rgba(255, 200, 0, ${glow})`;
      ctx.fillRect(btnX - 6, y - 28, btnW + 12, btnH + 8);
      ctx.fillStyle = '#2a1a00';
      ctx.fillRect(btnX, y - 24, btnW, btnH);
      ctx.strokeStyle = '#ffcc00';
      ctx.lineWidth = 3;
      ctx.strokeRect(btnX, y - 24, btnW, btnH);
      ctx.fillStyle = '#ffcc00';
      ctx.font = 'bold 24px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('▶ ' + items[i] + ' ◀', W/2, y + 3);
    } else {
      ctx.fillStyle = 'rgba(20, 10, 10, 0.8)';
      ctx.fillRect(btnX, y - 24, btnW, btnH);
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 2;
      ctx.strokeRect(btnX, y - 24, btnW, btnH);
      ctx.fillStyle = '#888';
      ctx.font = '20px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(items[i], W/2, y + 3);
    }
  }

  // Footer
  ctx.fillStyle = '#555';
  ctx.font = '12px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Inspired by the BBC comedy "Bottom" (1991-1995) — A fan tribute', W/2, H - 28);
  ctx.fillStyle = '#444';
  ctx.fillText(IS_TOUCH ? 'Tap to select • On-screen controls during play' : 'Arrow Keys + Space + E • Good luck. You\'ll need it.', W/2, H - 12);

  // Music note indicator
  if (musicPlaying) {
    ctx.fillStyle = `rgba(255, 204, 0, ${0.5 + Math.sin(globalTimer * 4) * 0.3})`;
    ctx.font = '16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('♪', 24, H - 20);
    ctx.fillText('♫', 40, H - 28 + Math.sin(globalTimer * 3) * 4);
  }
}

function drawGame() {
  if (!level || !player) return;
  level.draw(ctx, camera);
  
  ctx.save();
  ctx.translate(-Math.round(camera.x), 0);
  
  for (const p of level.platforms) {
    if (p.x - camera.x < W + 100 && p.x + p.w - camera.x > -100) level.drawPlatform(ctx, p);
  }
  for (const e of level.entities) {
    if (e.draw) {
      if (e.x - camera.x < W + 100 && e.x + (e.w||50) - camera.x > -100) e.draw(ctx);
    }
  }
  eddie.draw();
  player.draw();
  for (const p of level.particles) p.draw();
  
  ctx.restore();
  
  drawHUD();
  level.drawHUD(ctx, player);
}

function drawHUD() {
  for (let i=0; i<player.maxHealth; i++) {
    const x = 20 + i * 36, y = 54;
    if (i < player.health) {
      rect(x, y, 28, 32, '#cc8800');
      rect(x, y, 28, 8, '#ffeecc');
      rect(x+2, y+8, 24, 22, '#ffaa00');
      ctx.fillStyle = '#fff';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ALE', x+14, y+24);
    } else {
      ctx.strokeStyle = '#553300'; ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 28, 32);
    }
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px "Courier New"';
  ctx.textAlign = 'left';
  ctx.fillText(`× ${lives}`, 20 + player.maxHealth * 36 + 10, 80);
  
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffcc00';
  ctx.font = 'bold 22px "Courier New"';
  ctx.fillText(`SCORE: ${score}`, W - 20, 36);
  ctx.fillStyle = '#888';
  ctx.font = '14px "Courier New"';
  ctx.fillText(level.name, W - 20, 58);
  
  const cd = player.abilityCooldown;
  const maxCd = level.abilityCooldown;
  const abilityY = H - 50;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(20, abilityY - 20, 220, 36);
  ctx.fillStyle = cd <= 0 ? '#44ff44' : '#666';
  ctx.font = 'bold 14px "Courier New"';
  ctx.textAlign = 'left';
  ctx.fillText(`[E] ${level.abilityName}`, 28, abilityY);
  if (cd > 0) {
    rect(28, abilityY + 6, 200 * (1 - cd/maxCd), 4, '#ffcc00');
    rect(28 + 200 * (1 - cd/maxCd), abilityY + 6, 200 * (cd/maxCd), 4, '#333');
  } else rect(28, abilityY + 6, 200, 4, '#44ff44');
}

function drawLevelIntro() {
  const alpha = clamp(stateTimer * 2, 0, 1);
  ctx.fillStyle = `rgba(0,0,0,${0.7 * alpha})`;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffcc00';
  ctx.font = 'bold 48px "Courier New", monospace';
  ctx.fillText(level.name, W/2, H/2 - 40);
  ctx.fillStyle = '#fff';
  ctx.font = '20px "Courier New", monospace';
  ctx.fillText(level.subtitle, W/2, H/2 + 10);
  ctx.fillStyle = '#ff8888';
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText(`ABILITY: ${level.abilityName}`, W/2, H/2 + 50);
  ctx.fillStyle = '#aaa';
  ctx.font = '14px "Courier New", monospace';
  ctx.fillText(level.abilityDesc, W/2, H/2 + 75);
  ctx.globalAlpha = 1;
  if (stateTimer > 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(globalTimer*5)*0.3})`;
    ctx.font = '14px "Courier New", monospace';
    ctx.fillText('Press SPACE to skip', W/2, H - 40);
  }
}

function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcc00';
  ctx.font = 'bold 48px "Courier New", monospace';
  ctx.fillText('PAUSED', W/2, H/2 - 20);
  ctx.fillStyle = '#fff';
  ctx.font = '18px "Courier New", monospace';
  ctx.fillText('Press ESC to resume', W/2, H/2 + 30);
  ctx.fillStyle = '#888';
  ctx.font = '14px "Courier New", monospace';
  ctx.fillText('Even Richie needs a sit down sometimes', W/2, H/2 + 60);
}

function drawLevelComplete() {
  const alpha = clamp(stateTimer * 2, 0, 1);
  ctx.fillStyle = `rgba(0,0,0,${0.75 * alpha})`;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#44ff44';
  ctx.font = 'bold 54px "Courier New", monospace';
  ctx.fillText('LEVEL COMPLETE!', W/2, H/2 - 60);
  ctx.fillStyle = '#ffcc00';
  ctx.font = 'bold 28px "Courier New", monospace';
  ctx.fillText(level.name + ' - SURVIVED!', W/2, H/2 - 10);
  ctx.fillStyle = '#fff';
  ctx.font = '22px "Courier New", monospace';
  ctx.fillText(`Time Bonus: ${Math.floor(level.timer) * 10}`, W/2, H/2 + 30);
  ctx.fillText(`Total Score: ${score}`, W/2, H/2 + 60);
  const quotes = [
    '"You turned the gas off. HIGHLY unusual." - Eddie',
    '"We\'re all going to die! ...Nah, just kidding." - Eddie',
    '"These notes are almost convincing! Almost!" - Richie',
    '"The devil went brown! HA! I mean... SHAME." - Eddie',
  ];
  ctx.fillStyle = '#aaa';
  ctx.font = 'italic 16px "Courier New", monospace';
  ctx.fillText(quotes[currentLevel] || '', W/2, H/2 + 100);
  ctx.globalAlpha = 1;
  if (stateTimer > 2) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(globalTimer*5)*0.3})`;
    ctx.font = '16px "Courier New", monospace';
    ctx.fillText('Press SPACE to continue', W/2, H - 60);
  }
}

function drawGameOver() {
  const alpha = clamp(stateTimer * 2, 0, 1);
  ctx.fillStyle = `rgba(40,0,0,${0.85 * alpha})`;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ff4444';
  ctx.font = 'bold 64px "Courier New", monospace';
  ctx.fillText('GAME OVER', W/2, H/2 - 40);
  ctx.fillStyle = '#fff';
  ctx.font = '22px "Courier New", monospace';
  ctx.fillText(`Final Score: ${score}`, W/2, H/2 + 10);
  const quips = [
    '"He were never much good anyway." - Eddie',
    '"I blame the gas." - The Coroner',
    '"Told you it was alive!" - Eddie, re: the dough',
  ];
  ctx.fillStyle = '#aaa';
  ctx.font = 'italic 18px "Courier New", monospace';
  ctx.fillText(quips[Math.floor(globalTimer) % quips.length], W/2, H/2 + 50);
  ctx.globalAlpha = 1;
  if (stateTimer > 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(globalTimer*5)*0.3})`;
    ctx.font = '16px "Courier New", monospace';
    ctx.fillText('Press SPACE to return to menu', W/2, H - 60);
  }
}

function drawWin() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1a2a0a');
  grad.addColorStop(1, '#0a1a05');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  
  const colors = ['#ff0','#f00','#0f0','#00f','#f0f','#0ff'];
  for (let i=0; i<80; i++) {
    const cx = (i * 97 + globalTimer * 50 * (1 + i%3)) % W;
    const cy = (i * 53 + globalTimer * 80 * (1 + i%2)) % H;
    ctx.fillStyle = colors[i % colors.length];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(globalTimer * 3 + i);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
  
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000';
  ctx.font = 'bold 56px "Courier New", monospace';
  ctx.fillText('YOU WIN!', W/2 + 3, H/2 - 97);
  ctx.fillStyle = '#ffcc00';
  ctx.fillText('YOU WIN!', W/2, H/2 - 100);
  ctx.fillStyle = '#fff';
  ctx.font = '22px "Courier New", monospace';
  ctx.fillText('You survived GAS, APOCALYPSE, DOUGH & HALLOWEEN!', W/2, H/2 - 50);
  ctx.fillText(`Final Score: ${score}`, W/2, H/2 - 15);
  
  const bounce = Math.abs(Math.sin(globalTimer * 4)) * 20;
  drawSprite(RICHIE_JUMP, W/2 - 120, H/2 + 10 - bounce, 3, false, RICHIE_PAL);
  drawSprite(EDDIE_JUMP, W/2 + 60, H/2 + 20 - bounce, 3, true, EDDIE_PAL);
  
  ctx.fillStyle = '#aaa';
  ctx.font = 'italic 18px "Courier New", monospace';
  ctx.fillText('"Same time next week?" - Richie', W/2, H/2 + 130);
  ctx.fillText('"I\'ll bring the matches!" - Eddie', W/2, H/2 + 155);
  
  if (stateTimer > 2) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(globalTimer*5)*0.3})`;
    ctx.font = '16px "Courier New", monospace';
    ctx.fillText('Press SPACE to return to menu', W/2, H - 40);
  }
}

// ============================================================
// MAIN LOOP
// ============================================================
let lastTime = 0;
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;
  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}

// ---------- Boot ----------
initLevels();
requestAnimationFrame(gameLoop);

// Audio requires user gesture — start theme on first interaction
function firstInteraction() {
  initAudio();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  if (state === STATE.MENU) playTheme();
}
document.addEventListener('click', firstInteraction);
document.addEventListener('keydown', firstInteraction);
document.addEventListener('touchstart', firstInteraction, { passive: true });
