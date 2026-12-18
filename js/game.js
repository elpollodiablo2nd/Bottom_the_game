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
function update(dt) {
  globalTimer += dt;
  updateDialogue(dt);
  updateTransition(dt);
  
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
    { b: touchButtons.left,   label: '◀', color: '#ffcc00' },
    { b: touchButtons.right,  label: '▶', color: '#ffcc00' },
    { b: touchButtons.jump,   label: 'JUMP', color: '#44ff44' },
    { b: touchButtons.ability,label: 'E', color: '#ff6644' },
  ];
  
  for (const { b, label, color } of buttons) {
    ctx.fillStyle = b.active ? color + '88' : 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(b.x + b.w/2, b.y + b.h/2, b.w/2, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = b.active ? color : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = b.active ? '#000' : 'rgba(255,255,255,0.7)';
    ctx.font = label.length > 1 ? 'bold 16px "Courier New"' : 'bold 32px "Courier New"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, b.x + b.w/2, b.y + b.h/2);
  }
  ctx.textBaseline = 'alphabetic';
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
}

function drawMenu() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1a0a0a');
  grad.addColorStop(0.5, '#2a1010');
  grad.addColorStop(1, '#0a0505');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  
  ctx.fillStyle = 'rgba(255, 200, 100, 0.03)';
  ctx.beginPath();
  ctx.moveTo(W/2 - 100, 0); ctx.lineTo(W/2 + 100, 0);
  ctx.lineTo(W/2 + 300, H); ctx.lineTo(W/2 - 300, H);
  ctx.closePath(); ctx.fill();
  
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000';
  ctx.font = 'bold 72px "Courier New", monospace';
  ctx.fillText('BOTTOM', W/2 + 4, 154);
  ctx.fillStyle = '#ffcc00';
  ctx.fillText('BOTTOM', W/2, 150);
  ctx.fillStyle = '#ff4444';
  ctx.font = 'bold 28px "Courier New", monospace';
  ctx.fillText('T H E   G A M E', W/2, 195);
  ctx.fillStyle = '#888';
  ctx.font = '14px "Courier New", monospace';
  ctx.fillText('A chaotic adventure starring Richie & Eddie', W/2, 230);
  
  const bounce = Math.sin(globalTimer * 3) * 5;
  drawSprite(RICHIE_IDLE, W/2 - 280, 100 + bounce, 4, false, RICHIE_PAL);
  drawSprite(EDDIE_IDLE, W/2 + 220, 110 - bounce, 4, true, EDDIE_PAL);
  
  // Level select mode
  if (menuSelection === 3) {
    ctx.fillStyle = '#ffcc00';
    ctx.font = 'bold 28px "Courier New", monospace';
    ctx.fillText('SELECT LEVEL', W/2, 310);
    for (let i=0; i<levels.length; i++) {
      const y = 360 + i * 45;
      if (i === levelSelectIndex) {
        ctx.fillStyle = `rgba(255, 200, 0, ${0.15 + Math.sin(globalTimer*5)*0.1})`;
        ctx.fillRect(W/2 - 200, y - 28, 400, 38);
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 24px "Courier New", monospace';
        ctx.fillText('▶ ' + levels[i].name + ' ◀', W/2, y);
      } else {
        ctx.fillStyle = '#666';
        ctx.font = '20px "Courier New", monospace';
        ctx.fillText(levels[i].name, W/2, y);
      }
    }
    ctx.fillStyle = '#888';
    ctx.font = '14px "Courier New", monospace';
    ctx.fillText('LEFT/RIGHT to choose, SPACE to play, ESC to go back', W/2, H - 40);
    return;
  }
  
  const items = ['START GAME', 'LEVEL SELECT', 'CONTROLS'];
  for (let i=0; i<items.length; i++) {
    const y = 320 + i * 50;
    if (i === menuSelection) {
      ctx.fillStyle = `rgba(255, 200, 0, ${0.15 + Math.sin(globalTimer*5)*0.1})`;
      ctx.fillRect(W/2 - 150, y - 30, 300, 40);
      ctx.fillStyle = '#ffcc00';
      ctx.font = 'bold 28px "Courier New", monospace';
      ctx.fillText('▶ ' + items[i] + ' ◀', W/2, y);
    } else {
      ctx.fillStyle = '#666';
      ctx.font = '24px "Courier New", monospace';
      ctx.fillText(items[i], W/2, y);
    }
  }
  
  ctx.fillStyle = '#444';
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText('Inspired by the BBC comedy "Bottom" (1991-1995) - A fan tribute', W/2, H - 30);
  ctx.fillText('Arrow Keys + Space + E. Good luck. You\'ll need it.', W/2, H - 14);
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
  drawSprite(RICHIE_JUMP, W/2 - 120, H/2 + 30 - bounce, 4, false, RICHIE_PAL);
  drawSprite(EDDIE_JUMP, W/2 + 60, H/2 + 40 - bounce, 4, true, EDDIE_PAL);
  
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

document.addEventListener('click', initAudio, { once: true });
document.addEventListener('keydown', initAudio, { once: true });
