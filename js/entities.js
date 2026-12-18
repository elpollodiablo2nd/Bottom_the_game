"use strict";
// ============================================================
// ENTITIES - Player, Eddie, hazards, collectibles
// ============================================================

// ---------- Input ----------
const keys = {};
const keysPressed = {};
document.addEventListener('keydown', e => {
  if (!keys[e.code]) keysPressed[e.code] = true;
  keys[e.code] = true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });
function consumePress(code) {
  if (keysPressed[code]) { keysPressed[code] = false; return true; }
  return false;
}
function clearPresses() { for (const k in keysPressed) keysPressed[k] = false; }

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
    super(x, y, 24, 42);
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
  }
  update(dt, level) {
    if (this.invincible > 0) this.invincible -= dt;
    if (this.abilityCooldown > 0) this.abilityCooldown -= dt;
    if (this.abilityActive > 0) this.abilityActive -= dt;

    let moveX = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) { moveX -= 1; this.facing = -1; }
    if (keys['ArrowRight'] || keys['KeyD']) { moveX += 1; this.facing = 1; }
    
    let spd = this.speed;
    if (this.abilityActive > 0) spd *= 1.8;
    this.vx = moveX * spd;

    if ((consumePress('ArrowUp') || consumePress('KeyW') || consumePress('Space')) && this.onGround) {
      this.vy = this.jumpPower;
      this.onGround = false;
      SFX.jump();
    }

    if (consumePress('KeyE') || consumePress('ShiftLeft') || consumePress('ShiftRight')) {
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
    let map = RICHIE_IDLE;
    if (this.state === 'run') map = this.animFrame === 0 ? RICHIE_RUN1 : RICHIE_RUN2;
    else if (this.state === 'jump') map = RICHIE_JUMP;
    drawSprite(map, this.x - 4, this.y - 4, 3, this.flip, RICHIE_PAL);
    if (this.abilityActive > 0) {
      ctx.strokeStyle = 'rgba(255, 220, 0, ' + (0.5 + Math.sin(globalTimer*20)*0.3) + ')';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x - 6, this.y - 6, this.w + 12, this.h + 12);
    }
  }
}

// ---------- Eddie (AI Companion) ----------
class Eddie extends Entity {
  constructor(x, y) {
    super(x, y, 22, 38);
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
    drawSprite(map, this.x - 3, this.y - 4, 3, this.flip, EDDIE_PAL);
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
  constructor(x, y) {
    super(x, y, 30, 30);
    this.vx = rand(-1, 1);
    this.growRate = rand(0.02, 0.05);
    this.maxSize = rand(50, 80);
    this.phase = rand(0, Math.PI*2);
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
    ctx.fillStyle = '#e8d4a8';
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy, this.w/2 + wobble, this.h/2 - wobble, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#d4bc88';
    ctx.beginPath();
    ctx.ellipse(this.cx - 5, this.cy - 5, this.w/4, this.h/4, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.fillRect(this.cx - 8, this.cy - 4, 4, 4);
    ctx.fillRect(this.cx + 4, this.cy - 4, 4, 4);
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
    if (aabb(this, player) && (keys['KeyE'] || keys['ShiftLeft'])) {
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
