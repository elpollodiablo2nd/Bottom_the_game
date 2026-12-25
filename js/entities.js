"use strict";
// ============================================================
// ENTITIES - Player, Eddie, hazards, collectibles
// ============================================================

// ---------- Input ----------
const keys = {};
const keysPressed = {};
const IS_TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

// Touch state mirrors keyboard state
const touchState = { left: false, right: false, jump: false, ability: false };
const touchPressed = { jump: false, ability: false };

// Haptic feedback helper
function haptic(ms = 20) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); } catch(e) {} }
}

document.addEventListener('keydown', e => {
  if (!keys[e.code]) keysPressed[e.code] = true;
  keys[e.code] = true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

// ---------- Touch input ----------
// Virtual button zones in canvas coordinate space (960x540).
// Positioned above the dialogue box (which occupies y=460..530).
// Larger buttons for fat-finger friendliness on mobile.
const BTN_SIZE = 90;
const BTN_Y = H - 200; // Above dialogue box zone
const touchButtons = {
  left:   { x: 24,          y: BTN_Y, w: BTN_SIZE, h: BTN_SIZE, active: false, touchId: null },
  right:  { x: 24 + BTN_SIZE + 16, y: BTN_Y, w: BTN_SIZE, h: BTN_SIZE, active: false, touchId: null },
  jump:   { x: W - 24 - BTN_SIZE,     y: BTN_Y, w: BTN_SIZE, h: BTN_SIZE, active: false, touchId: null },
  ability:{ x: W - 24 - BTN_SIZE*2 - 16, y: BTN_Y, w: BTN_SIZE, h: BTN_SIZE, active: false, touchId: null },
  pause:  { x: W - 70, y: 16, w: 50, h: 50, active: false, touchId: null },
};

// Track which touch point is on which button (for multi-touch + sliding)
const activeTouches = new Map(); // touchId -> buttonName

function canvasCoords(t) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (t.clientX - r.left) * (canvas.width / r.width),
    y: (t.clientY - r.top) * (canvas.height / r.height),
  };
}

function buttonAt(x, y) {
  for (const name in touchButtons) {
    const b = touchButtons[name];
    // Circular hit test with slight padding
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const dx = x - cx, dy = y - cy;
    if (dx * dx + dy * dy <= (b.w / 2 + 10) * (b.w / 2 + 10)) return name;
  }
  return null;
}

function setButton(name, active) {
  const b = touchButtons[name];
  if (!b) return;
  if (b.active === active) return;
  b.active = active;
  if (name === 'left') touchState.left = active;
  if (name === 'right') touchState.right = active;
  if (name === 'jump') { touchState.jump = active; if (active) touchPressed.jump = true; }
  if (name === 'ability') { touchState.ability = active; if (active) touchPressed.ability = true; }
  if (active && name !== 'pause') haptic(15);
}

function releaseAllButtons() {
  for (const name in touchButtons) setButton(name, false);
  activeTouches.clear();
}

function handleTouchStart(e) {
  e.preventDefault();
  initAudio();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();

  // Ignore game touches in portrait — orientation warning is showing
  if (window.innerHeight > window.innerWidth) return;

  for (const t of e.changedTouches) {
    const { x: tx, y: ty } = canvasCoords(t);
    const btn = buttonAt(tx, ty);

    if (btn) {
      activeTouches.set(t.identifier, btn);
      if (btn === 'pause') {
        keysPressed['Escape'] = true;
        haptic(30);
      } else {
        setButton(btn, true);
      }
      continue;
    }

    // --- Menu / overlay screens: tap to navigate ---
    if (state === STATE.MENU) {
      handleMenuTap(tx, ty);
    } else if (state === STATE.LEVEL_COMPLETE || state === STATE.GAME_OVER ||
               state === STATE.WIN || state === STATE.LEVEL_INTRO ||
               state === STATE.CONTROLS || state === STATE.PAUSED) {
      keysPressed['Space'] = true;
      haptic(20);
    }
  }
}

function handleMenuTap(tx, ty) {
  haptic(20);
  if (menuSelection === 3) {
    // Level select: items at y = 360 + i*38, highlighted box from y-24 to y+8
    for (let i = 0; i < levels.length; i++) {
      const itemY = 360 + i * 38;
      if (ty >= itemY - 28 && ty <= itemY + 12 && tx >= W/2 - 200 && tx <= W/2 + 200) {
        if (levelSelectIndex === i) {
          keysPressed['Space'] = true; // Tap again to confirm
        } else {
          levelSelectIndex = i;
          SFX.select();
        }
        return;
      }
    }
    // Back: tap outside the panel
    if (ty < 280 || ty > 510) { menuSelection = 1; SFX.select(); }
    return;
  }

  // Main menu: buttons at y = 310 + i*52, each 40px tall from y-24 to y+16
  const menuItems = [
    { y0: 286, y1: 330, idx: 0 },  // START GAME   (y=310)
    { y0: 338, y1: 382, idx: 1 },  // LEVEL SELECT (y=362)
    { y0: 390, y1: 434, idx: 2 },  // CONTROLS     (y=414)
  ];
  for (const item of menuItems) {
    if (ty >= item.y0 && ty <= item.y1 && tx >= W/2 - 160 && tx <= W/2 + 160) {
      if (menuSelection === item.idx) {
        keysPressed['Space'] = true; // Tap selected item again to confirm
      } else {
        menuSelection = item.idx;
        SFX.select();
      }
      return;
    }
  }
}

function handleTouchMove(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const prevBtn = activeTouches.get(t.identifier);
    if (!prevBtn) continue;
    const { x: tx, y: ty } = canvasCoords(t);
    const newBtn = buttonAt(tx, ty);
    // Slide between buttons: release old, press new
    if (newBtn !== prevBtn) {
      setButton(prevBtn, false);
      if (newBtn && newBtn !== 'pause') {
        activeTouches.set(t.identifier, newBtn);
        setButton(newBtn, true);
      } else if (newBtn === 'pause') {
        activeTouches.delete(t.identifier);
      } else {
        activeTouches.delete(t.identifier);
      }
    }
  }
}

function handleTouchEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const btn = activeTouches.get(t.identifier);
    if (btn) {
      setButton(btn, false);
      activeTouches.delete(t.identifier);
    }
  }
  // Safety: release all if no touches remain
  if (e.touches.length === 0) releaseAllButtons();
}

canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
canvas.addEventListener('touchcancel', handleTouchEnd, { passive: false });

function consumePress(code) {
  if (keysPressed[code]) { keysPressed[code] = false; return true; }
  return false;
}
function clearPresses() {
  for (const k in keysPressed) keysPressed[k] = false;
  touchPressed.jump = false;
  touchPressed.ability = false;
}

// ---------- Base Entity ----------
class Entity {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.vx = 0; this.vy = 0;
    this.onGround = false;
    this.alive = true;
    this.flip = false;
  }
  get cx() { return this.x + this.w/2; }
  get cy() { return this.y + this.h/2; }
}

// ---------- Player (Richie) ----------
class Player extends Entity {
  constructor(x, y) {
    super(x, y, 32, 56);
    this.speed = 4.5;
    this.jumpPower = -15;
    this.health = 3;
    this.maxHealth = 3;
    this.invincible = 0;
    this.animFrame = 0;
    this.animTimer = 0;
    this.state = 'idle';
    this.abilityCooldown = 0;
    this.abilityActive = 0;
    this.facing = 1;
    this.codeBrownTimer = 0;
    this.isDevil = false;
  }
  update(dt, level) {
    if (this.invincible > 0) this.invincible -= dt;
    if (this.abilityCooldown > 0) this.abilityCooldown -= dt;
    if (this.abilityActive > 0) this.abilityActive -= dt;
    if (this.codeBrownTimer > 0) this.codeBrownTimer -= dt;
    this.isDevil = level.isDevil || false;

    let moveX = 0;
    if (keys['ArrowLeft'] || keys['KeyA'] || touchState.left) { moveX -= 1; this.facing = -1; }
    if (keys['ArrowRight'] || keys['KeyD'] || touchState.right) { moveX += 1; this.facing = 1; }
    
    let spd = this.speed;
    if (this.abilityActive > 0) spd *= 1.8;
    this.vx = moveX * spd;

    if ((consumePress('ArrowUp') || consumePress('KeyW') || consumePress('Space') || touchPressed.jump) && this.onGround) {
      this.vy = this.jumpPower;
      this.onGround = false;
      SFX.jump();
    }

    if (consumePress('KeyE') || consumePress('ShiftLeft') || consumePress('ShiftRight') || touchPressed.ability || touchState.ability) {
      if (this.abilityCooldown <= 0 && level.onAbility) {
        level.onAbility(this);
        this.abilityCooldown = level.abilityCooldown || 3;
      }
    }

    this.vy += 0.7;
    if (this.vy > 18) this.vy = 18;

    this.x += this.vx;
    for (const p of level.platforms) {
      if (aabb(this, p)) {
        if (this.vx > 0) this.x = p.x - this.w;
        else if (this.vx < 0) this.x = p.x + p.w;
        this.vx = 0;
      }
    }
    this.x = clamp(this.x, 0, level.width - this.w);

    this.y += this.vy;
    this.onGround = false;
    for (const p of level.platforms) {
      if (aabb(this, p)) {
        if (this.vy > 0) {
          this.y = p.y - this.h;
          this.onGround = true;
          if (this.vy > 5) SFX.land();
        } else if (this.vy < 0) {
          this.y = p.y + p.h;
        }
        this.vy = 0;
      }
    }

    if (this.y > H + 100) {
      this.damage(1);
      this.x = level.spawnX; this.y = level.spawnY;
      this.vx = 0; this.vy = 0;
    }

    if (!this.onGround) this.state = 'jump';
    else if (Math.abs(this.vx) > 0.5) this.state = 'run';
    else this.state = 'idle';

    this.animTimer += dt;
    if (this.animTimer > 0.12) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 2;
    }
    this.flip = this.facing < 0;
  }
  damage(n) {
    if (this.invincible > 0) return;
    this.health -= n;
    this.invincible = 1.5;
    SFX.hurt();
    if (this.health <= 0) this.alive = false;
  }
  draw() {
    if (this.invincible > 0 && Math.floor(this.invincible * 10) % 2 === 0) return;
    let map, pal, offX, offY;
    if (this.isDevil) {
      pal = DEVIL_PAL;
      offX = DEVIL_DRAW_OFFSET_X; offY = DEVIL_DRAW_OFFSET_Y;
      if (this.state === 'run') map = this.animFrame === 0 ? DEVIL_RUN1 : DEVIL_RUN2;
      else if (this.state === 'jump') map = DEVIL_JUMP;
      else map = DEVIL_IDLE;
    } else {
      pal = RICHIE_PAL;
      offX = RICHIE_DRAW_OFFSET_X; offY = RICHIE_DRAW_OFFSET_Y;
      if (this.state === 'run') map = this.animFrame === 0 ? RICHIE_RUN1 : RICHIE_RUN2;
      else if (this.state === 'jump') map = RICHIE_JUMP;
      else map = RICHIE_IDLE;
    }
    drawSprite(map, this.x + offX, this.y + offY, SPRITE_SCALE, this.flip, pal);
    
    // Code brown stain overlay
    if (this.codeBrownTimer > 0) {
      ctx.fillStyle = `rgba(90, 60, 20, ${Math.min(0.7, this.codeBrownTimer * 0.3)})`;
      ctx.beginPath();
      ctx.ellipse(this.cx, this.y + this.h - 8, 14, 9, 0, 0, Math.PI*2);
      ctx.fill();
      // Stink lines
      ctx.strokeStyle = `rgba(120, 90, 40, ${0.4 + Math.sin(globalTimer*8)*0.2})`;
      ctx.lineWidth = 2;
      for (let i=0; i<3; i++) {
        const sx = this.cx - 10 + i * 10;
        ctx.beginPath();
        ctx.moveTo(sx, this.y + this.h);
        ctx.quadraticCurveTo(sx + Math.sin(globalTimer*5 + i)*4, this.y + this.h + 10, sx, this.y + this.h + 20);
        ctx.stroke();
      }
    }
    
    if (this.abilityActive > 0) {
      ctx.strokeStyle = this.isDevil ? 'rgba(255, 60, 0, ' + (0.5 + Math.sin(globalTimer*20)*0.3) + ')' : 'rgba(255, 220, 0, ' + (0.5 + Math.sin(globalTimer*20)*0.3) + ')';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x - 6, this.y - 6, this.w + 12, this.h + 12);
    }
  }
}

// ---------- Eddie (AI Companion) ----------
class Eddie extends Entity {
  constructor(x, y) {
    super(x, y, 28, 48);
    this.speed = 2.8;
    this.animFrame = 0;
    this.animTimer = 0;
    this.state = 'idle';
    this.flip = false;
    this.actionTimer = rand(2, 5);
    this.action = null;
    this.screamTimer = 0;
  }
  update(dt, level, player) {
    this.actionTimer -= dt;
    if (this.screamTimer > 0) this.screamTimer -= dt;

    const dx = player.cx - this.cx;
    const dist = Math.abs(dx);
    let moveX = 0;

    if (this.action === 'flee') {
      moveX = dx > 0 ? -1 : 1;
      if (this.actionTimer <= 0) { this.action = null; this.actionTimer = rand(2,4); }
    } else if (this.action === 'charge') {
      moveX = dx > 0 ? 1 : -1;
      if (this.actionTimer <= 0) { this.action = null; this.actionTimer = rand(2,4); }
    } else if (dist > 80) {
      moveX = dx > 0 ? 1 : -1;
    } else if (dist < 30) {
      moveX = dx > 0 ? -0.5 : 0.5;
    } else if (this.actionTimer <= 0) {
      const r = Math.random();
      if (r < 0.3) { this.action = 'wander'; this.actionTimer = rand(1,2); }
      else if (r < 0.5) { this.action = 'flee'; this.actionTimer = rand(0.5,1); SFX.eddieScream(); this.screamTimer = 1; }
      else { this.action = null; this.actionTimer = rand(2,4); }
      if (level.onEddieAction) level.onEddieAction(this);
    } else if (this.action === 'wander') {
      moveX = Math.sin(globalTimer * 3) > 0 ? 1 : -1;
      if (this.actionTimer <= 0) this.action = null;
    }

    if (moveX !== 0) this.flip = moveX < 0;
    this.vx = moveX * this.speed;
    this.vy += 0.7;
    if (this.vy > 18) this.vy = 18;

    if (this.onGround && player.y < this.y - 40 && dist < 60 && Math.random() < 0.03) {
      this.vy = -11;
    }

    this.x += this.vx;
    for (const p of level.platforms) {
      if (aabb(this, p)) {
        if (this.vx > 0) this.x = p.x - this.w;
        else if (this.vx < 0) this.x = p.x + p.w;
        this.vx = 0;
      }
    }
    this.x = clamp(this.x, 0, level.width - this.w);

    this.y += this.vy;
    this.onGround = false;
    for (const p of level.platforms) {
      if (aabb(this, p)) {
        if (this.vy > 0) { this.y = p.y - this.h; this.onGround = true; }
        else if (this.vy < 0) { this.y = p.y + p.h; }
        this.vy = 0;
      }
    }

    if (this.y > H + 100) { this.x = player.x; this.y = player.y - 50; this.vy = 0; }

    if (!this.onGround) this.state = 'jump';
    else if (Math.abs(this.vx) > 0.5) this.state = 'run';
    else this.state = 'idle';

    this.animTimer += dt;
    if (this.animTimer > 0.15) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 2;
    }

    if (level.updateEddie) level.updateEddie(this, dt, player);
  }
  draw() {
    let map = EDDIE_IDLE;
    if (this.state === 'run') map = this.animFrame === 0 ? EDDIE_RUN1 : EDDIE_RUN2;
    else if (this.state === 'jump') map = EDDIE_JUMP;
    drawSprite(map, this.x + EDDIE_DRAW_OFFSET_X, this.y + EDDIE_DRAW_OFFSET_Y, SPRITE_SCALE, this.flip, EDDIE_PAL);
    if (this.screamTimer > 0) {
      ctx.fillStyle = '#ff0';
      ctx.font = 'bold 20px "Courier New"';
      ctx.textAlign = 'center';
      ctx.fillText('AAAH!', this.cx, this.y - 15 - Math.sin(globalTimer*20)*3);
    }
  }
}

// ---------- Hazards & Objects ----------
class GasCloud extends Entity {
  constructor(x, y) {
    super(x, y, 40, 40);
    this.life = rand(4, 8);
    this.maxLife = this.life;
    this.vx = rand(-0.3, 0.3);
    this.vy = rand(-0.5, -0.1);
    this.phase = rand(0, Math.PI*2);
  }
  update(dt) {
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
    this.x += this.vx + Math.sin(globalTimer*2 + this.phase)*0.2;
    this.y += this.vy;
    this.w = 40 + Math.sin(globalTimer*3 + this.phase)*8;
    this.h = 40 + Math.cos(globalTimer*2.5 + this.phase)*8;
  }
  draw() {
    const alpha = clamp(this.life / this.maxLife, 0, 1) * 0.5;
    ctx.fillStyle = `rgba(140, 200, 80, ${alpha})`;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.w/2, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = `rgba(180, 220, 100, ${alpha * 0.6})`;
    ctx.beginPath();
    ctx.arc(this.cx - 5, this.cy - 5, this.w/3, 0, Math.PI*2);
    ctx.fill();
  }
}

class Match extends Entity {
  constructor(x, y, vx, vy) {
    super(x, y, 8, 4);
    this.vx = vx; this.vy = vy;
    this.life = 3;
    this.trail = [];
  }
  update(dt) {
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
    this.trail.push({x:this.cx, y:this.cy, life:0.3});
    if (this.trail.length > 10) this.trail.shift();
    for (const t of this.trail) t.life -= dt;
    this.vy += 0.15;
    this.x += this.vx;
    this.y += this.vy;
  }
  draw() {
    for (const t of this.trail) {
      if (t.life <= 0) continue;
      ctx.fillStyle = `rgba(255, ${Math.floor(200*t.life/0.3)}, 0, ${t.life/0.3})`;
      ctx.fillRect(t.x-2, t.y-2, 4, 4);
    }
    rect(this.x, this.y, this.w, this.h, '#ff4400');
    rect(this.x+6, this.y-2, 4, 8, '#ffaa00');
  }
}

class DoughBlob extends Entity {
  constructor(x, y, variant='dough') {
    super(x, y, 30, 30);
    this.vx = rand(-1, 1);
    this.growRate = rand(0.02, 0.05);
    this.maxSize = rand(50, 80);
    this.phase = rand(0, Math.PI*2);
    this.variant = variant;
  }
  update(dt, player) {
    const dx = player.cx - this.cx;
    this.vx = clamp(dx * 0.005, -1.2, 1.2);
    this.x += this.vx;
    this.y += Math.sin(globalTimer*3 + this.phase) * 0.5;
    if (this.w < this.maxSize) {
      this.w += this.growRate * 60 * dt;
      this.h += this.growRate * 60 * dt;
    }
  }
  draw() {
    const wobble = Math.sin(globalTimer*5 + this.phase) * 3;
    const isChemical = this.variant === 'chemical';
    const mainColor = isChemical ? '#44aa44' : '#e8d4a8';
    const darkColor = isChemical ? '#2a7a2a' : '#d4bc88';
    const bubbleColor = isChemical ? '#88ff88' : '#d4bc88';
    
    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy, this.w/2 + wobble, this.h/2 - wobble, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.ellipse(this.cx - 5, this.cy - 5, this.w/4, this.h/4, 0, 0, Math.PI*2);
    ctx.fill();
    
    if (isChemical) {
      // Bubbling chemical spill
      ctx.fillStyle = bubbleColor;
      for (let i=0; i<3; i++) {
        const bx = this.cx - 10 + i * 10;
        const by = this.cy - 8 + Math.sin(globalTimer*6 + i*2 + this.phase) * 4;
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI*2);
        ctx.fill();
      }
      // Skull warning
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('☠', this.cx, this.cy + 4);
    } else {
      // Menacing dough eyes
      ctx.fillStyle = '#000';
      ctx.fillRect(this.cx - 8, this.cy - 4, 4, 4);
      ctx.fillRect(this.cx + 4, this.cy - 4, 4, 4);
    }
  }
}

class Debris extends Entity {
  constructor(x, y) {
    super(x, y, rand(16,32), rand(16,32));
    this.vy = rand(1, 3);
    this.vx = rand(-1, 1);
    this.rot = rand(0, Math.PI*2);
    this.rotSpeed = rand(-0.1, 0.1);
    this.color = choice(['#666', '#555', '#777', '#884422']);
    this.warningY = rand(50, 200);
  }
  update(dt) {
    this.x += this.vx;
    this.y += this.vy;
    this.rot += this.rotSpeed;
    if (this.y > H + 50) this.alive = false;
  }
  draw() {
    if (this.y < this.warningY) {
      ctx.fillStyle = 'rgba(255,0,0,' + (0.3 + Math.sin(globalTimer*15)*0.3) + ')';
      ctx.fillRect(this.cx - 2, 0, 4, this.warningY);
    }
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.rotate(this.rot);
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.w/2, -this.h/2, this.w, this.h);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-this.w/2, -this.h/2, this.w, 4);
    ctx.restore();
  }
}

class SupplyItem extends Entity {
  constructor(x, y, type) {
    super(x, y, 24, 24);
    this.type = type;
    this.bob = rand(0, Math.PI*2);
    this.collected = false;
  }
  update(dt) { this.bob += dt * 3; }
  draw() {
    const yOff = Math.sin(this.bob) * 4;
    const y = this.y + yOff;
    if (this.type === 'can') {
      rect(this.x+4, y+4, 16, 18, '#aa2222');
      rect(this.x+4, y+4, 16, 4, '#ccc');
      rect(this.x+4, y+18, 16, 4, '#ccc');
      ctx.fillStyle = '#fff';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BEANS', this.cx, y+16);
    } else if (this.type === 'bottle') {
      rect(this.x+8, y+2, 8, 6, '#88aa44');
      rect(this.x+6, y+8, 12, 16, '#88aa44');
      rect(this.x+8, y+10, 8, 8, '#fff');
    } else {
      rect(this.x+2, y+6, 20, 14, '#ddd');
      rect(this.x+4, y+8, 16, 2, '#999');
      rect(this.x+4, y+12, 16, 2, '#999');
      rect(this.x+4, y+16, 10, 2, '#999');
    }
    ctx.fillStyle = 'rgba(255,255,0,' + (0.5 + Math.sin(this.bob*2)*0.3) + ')';
    ctx.fillRect(this.cx + 12, y - 2, 3, 3);
    ctx.fillRect(this.cx + 13, y - 3, 1, 5);
  }
}

class Valve extends Entity {
  constructor(x, y) {
    super(x, y, 28, 28);
    this.turned = false;
    this.progress = 0;
    this.angle = 0;
    this.counted = false;
  }
  update(dt, player) {
    if (this.turned) return;
    if (aabb(this, player) && (keys['KeyE'] || keys['ShiftLeft'] || touchState.ability)) {
      this.progress += 0.02;
      this.angle += 0.1;
      if (Math.floor(this.progress * 10) !== Math.floor((this.progress - 0.02) * 10)) SFX.valve();
      if (this.progress >= 1) { this.turned = true; SFX.pickup(); }
    } else {
      this.progress = Math.max(0, this.progress - 0.005);
    }
  }
  draw() {
    const cx = this.cx, cy = this.cy;
    rect(cx - 6, cy + 10, 12, 30, '#666');
    rect(cx - 8, cy + 36, 16, 8, '#555');
    ctx.fillStyle = this.turned ? '#44aa44' : '#aa4444';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI*2);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.angle);
    ctx.strokeStyle = this.turned ? '#88ff88' : '#ff8888';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i=0; i<4; i++) {
      const a = (i/4) * Math.PI*2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a)*12, Math.sin(a)*12);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI*2);
    ctx.stroke();
    ctx.restore();
    if (!this.turned && this.progress > 0) {
      rect(cx - 16, cy - 24, 32, 6, '#333');
      rect(cx - 16, cy - 24, 32 * this.progress, 6, '#ffcc00');
    }
    if (this.turned) {
      ctx.fillStyle = '#44ff44';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✓', cx, cy - 20);
    }
  }
}

class Particle {
  constructor(x, y, color, count=1, speed=3, life=0.5) {
    this.particles = [];
    for (let i=0; i<count; i++) {
      const a = rand(0, Math.PI*2);
      const s = rand(0.5, speed);
      this.particles.push({
        x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s - 1,
        life: rand(life*0.5, life), maxLife: life, color, size: rand(2, 5),
      });
    }
  }
  update(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx; p.y += p.vy; p.vy += 0.1;
    }
    this.particles = this.particles.filter(p => p.life > 0);
  }
  get alive() { return this.particles.length > 0; }
  draw() {
    for (const p of this.particles) {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}
