"use strict";
// ============================================================
// LEVELS - Episode-based level definitions
// ============================================================

class Level {
  constructor(def) {
    Object.assign(this, def);
    this.platforms = def.platforms || [];
    this.entities = [];
    this.particles = [];
    this.timer = def.timeLimit || 0;
    this.completed = false;
    this.failed = false;
    this.spawnX = def.spawnX || 60;
    this.spawnY = def.spawnY || 200;
  }
  reset() {
    this.entities = [];
    this.particles = [];
    this.timer = this.timeLimit || 0;
    this.completed = false;
    this.failed = false;
    if (this.onReset) this.onReset(this);
  }
}

// ============================================================
// LEVEL 1: GAS
// ============================================================
function createGasLevel() {
  const lvl = new Level({
    name: 'GAS',
    subtitle: 'Episode 1: "Gas"',
    width: 2400,
    timeLimit: 90,
    abilityCooldown: 4,
    abilityName: 'FAST HANDS',
    abilityDesc: 'Double valve-turning speed for 3 seconds',
    spawnX: 60, spawnY: 300,
    platforms: [
      {x:0, y:460, w:2400, h:80, type:'ground'},
      {x:200, y:380, w:140, h:20, type:'table'},
      {x:450, y:310, w:120, h:20, type:'shelf'},
      {x:700, y:380, w:140, h:20, type:'sofa'},
      {x:950, y:310, w:120, h:20, type:'shelf'},
      {x:1200, y:380, w:140, h:20, type:'table'},
      {x:1450, y:310, w:120, h:20, type:'shelf'},
      {x:1700, y:380, w:140, h:20, type:'sofa'},
      {x:1950, y:310, w:120, h:20, type:'shelf'},
      {x:2200, y:380, w:140, h:20, type:'table'},
    ],
    intro: [
      {speaker:'EDDIE', text:'Richie! The boiler\'s making a funny noise again!'},
      {speaker:'RICHIE', text:'That\'s not funny, you daft prat. It\'s the GAS.'},
      {speaker:'EDDIE', text:'Oh. I\'ll just get my matches then...'},
      {speaker:'RICHIE', text:'EDDIE! NO! Turn the three valves before this place GOES UP!'},
    ],
  });
  
  lvl.valvesNeeded = 3;
  lvl.valvesTurned = 0;
  lvl.gasTimer = 0;
  lvl.matchTimer = 3;
  
  lvl.onReset = function(lvl) {
    lvl.valvesTurned = 0;
    lvl.gasTimer = 0;
    lvl.matchTimer = 3;
    const valvePositions = [{x:490,y:270},{x:990,y:270},{x:1990,y:270}];
    for (const vp of valvePositions) lvl.entities.push(new Valve(vp.x, vp.y));
  };
  
  lvl.onAbility = function(player) {
    player.abilityActive = 3;
    say('RICHIE', 'FAST HANDS! Watch and learn, you buffoon!', 2);
    SFX.select();
  };
  
  lvl.onEddieAction = function(eddie) {
    if (Math.random() < 0.4 && lvl.matchTimer <= 0) {
      lvl.matchTimer = rand(4, 7);
      lvl.entities.push(new Match(eddie.cx, eddie.cy, rand(-2,2), rand(-4,-2)));
      SFX.match();
      say('EDDIE', choice(['Just checking for leaks!','It\'s dark in here!','I found me matches!']), 1.5);
    }
  };
  
  lvl.update = function(dt, player, eddie) {
    lvl.gasTimer -= dt;
    if (lvl.gasTimer <= 0) {
      lvl.gasTimer = rand(1.5, 3);
      lvl.entities.push(new GasCloud(rand(100, lvl.width-100), rand(350, 440)));
    }
    lvl.matchTimer -= dt;
    
    for (const e of lvl.entities) {
      if (e instanceof Valve) {
        e.update(dt, player);
        if (e.turned && !e.counted) {
          e.counted = true;
          lvl.valvesTurned++;
          score += 500;
          say('RICHIE', choice(['One down!','That\'s one!','Not so difficult, is it?']), 1.5);
          if (lvl.valvesTurned >= lvl.valvesNeeded) lvl.completed = true;
        }
      } else if (e instanceof GasCloud) {
        e.update(dt);
        if (aabb(e, player)) player.damage(1);
        for (const m of lvl.entities) {
          if (m instanceof Match && m.alive && aabb(e, m)) {
            m.alive = false; e.alive = false;
            lvl.particles.push(new Particle(e.cx, e.cy, '#ff6600', 30, 6, 0.8));
            lvl.particles.push(new Particle(e.cx, e.cy, '#ffcc00', 20, 4, 0.6));
            SFX.explosion();
            player.damage(1);
            if (aabb({x:e.cx-60,y:e.cy-60,w:120,h:120}, eddie)) {
              eddie.screamTimer = 2;
              say('EDDIE', 'I\'M ON FIRE! I\'M ON FIRE!', 2);
            }
          }
        }
      } else if (e instanceof Match) {
        e.update(dt);
        if (aabb(e, player)) { e.alive = false; player.damage(1); }
        for (const p of lvl.platforms) { if (aabb(e, p)) { e.alive = false; break; } }
      } else if (e.update) e.update(dt);
    }
    
    for (const p of lvl.particles) p.update(dt);
    lvl.particles = lvl.particles.filter(p => p.alive);
    lvl.entities = lvl.entities.filter(e => e.alive);
    
    lvl.timer -= dt;
    if (lvl.timer <= 0 && !lvl.completed) lvl.failed = true;
  };
  
  lvl.draw = function(ctx, camera) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#2a1a1a');
    bgGrad.addColorStop(1, '#1a0a0a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(80, 60, 40, 0.15)';
    for (let x = -camera.x % 40; x < W; x += 40)
      for (let y = 0; y < 460; y += 40) ctx.fillRect(x, y, 20, 20);
    const gasLevel = lvl.entities.filter(e => e instanceof GasCloud).length;
    if (gasLevel > 0) {
      ctx.fillStyle = `rgba(120, 180, 60, ${Math.min(0.15, gasLevel * 0.03)})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  
  lvl.drawPlatform = function(ctx, p) {
    const x = p.x;
    if (p.type === 'ground') {
      rect(x, p.y, p.w, p.h, '#3a2a1a');
      rect(x, p.y, p.w, 8, '#5a4a2a');
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      for (let bx = 0; bx < p.w; bx += 60) ctx.fillRect(x + bx, p.y + 8, 2, p.h - 8);
    } else if (p.type === 'table') {
      rect(x, p.y, p.w, 8, '#6a4a2a');
      rect(x + 8, p.y + 8, 8, p.h + 60, '#4a2a1a');
      rect(x + p.w - 16, p.y + 8, 8, p.h + 60, '#4a2a1a');
    } else if (p.type === 'shelf') {
      rect(x, p.y, p.w, 8, '#5a3a1a');
      rect(x + 4, p.y + 8, 6, 20, '#3a1a0a');
      rect(x + p.w - 10, p.y + 8, 6, 20, '#3a1a0a');
    } else if (p.type === 'sofa') {
      rect(x, p.y, p.w, p.h, '#6a2a2a');
      rect(x, p.y - 20, p.w, 24, '#7a3a3a');
      rect(x - 8, p.y - 10, 12, p.h + 10, '#5a1a1a');
      rect(x + p.w - 4, p.y - 10, 12, p.h + 10, '#5a1a1a');
    }
  };
  
  lvl.drawHUD = function(ctx, player) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "Courier New"';
    ctx.textAlign = 'left';
    ctx.fillText(`VALVES: ${lvl.valvesTurned}/${lvl.valvesNeeded}`, 20, 36);
    const t = Math.max(0, Math.ceil(lvl.timer));
    ctx.fillStyle = t < 15 ? '#ff4444' : '#ffcc00';
    ctx.font = 'bold 28px "Courier New"';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`, W/2, 40);
    if (t < 15 && t > 0) {
      ctx.fillStyle = `rgba(255,0,0,${0.2 + Math.sin(globalTimer*10)*0.2})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  
  return lvl;
}

// ============================================================
// LEVEL 2: APOCALYPSE
// ============================================================
function createApocalypseLevel() {
  const lvl = new Level({
    name: 'APOCALYPSE',
    subtitle: 'Episode 2: "Apocalypse" - New Year\'s Eve 1999',
    width: 2800,
    timeLimit: 120,
    abilityCooldown: 5,
    abilityName: 'PANIC SPRINT',
    abilityDesc: 'Burst of incredible speed for 2.5 seconds',
    spawnX: 60, spawnY: 300,
    platforms: [
      {x:0, y:460, w:2800, h:80, type:'ground'},
      {x:250, y:370, w:100, h:20, type:'crate'},
      {x:450, y:300, w:120, h:20, type:'crate'},
      {x:700, y:380, w:140, h:20, type:'sofa'},
      {x:950, y:320, w:100, h:20, type:'shelf'},
      {x:1200, y:390, w:120, h:20, type:'table'},
      {x:1450, y:310, w:100, h:20, type:'crate'},
      {x:1700, y:370, w:140, h:20, type:'sofa'},
      {x:1950, y:300, w:120, h:20, type:'shelf'},
      {x:2200, y:380, w:100, h:20, type:'crate'},
      {x:2450, y:330, w:120, h:20, type:'table'},
    ],
    intro: [
      {speaker:'RICHIE', text:'EDDIE! It\'s New Year\'s Eve 1999! The computers say the WORLD IS ENDING!'},
      {speaker:'EDDIE', text:'Does that mean no more telly?'},
      {speaker:'RICHIE', text:'WORSE! NO MORE PUB! Gather the supplies! Build the barricade!'},
      {speaker:'EDDIE', text:'I\'ll get the crisps...'},
    ],
  });
  
  lvl.suppliesNeeded = 6;
  lvl.suppliesCollected = 0;
  lvl.debrisTimer = 2;
  lvl.barricadeX = 2600;
  lvl.midnightTimer = 120;
  
  lvl.onReset = function(lvl) {
    lvl.suppliesCollected = 0;
    lvl.debrisTimer = 2;
    lvl.midnightTimer = 120;
    const supplyTypes = ['can','bottle','paper','can','bottle','paper'];
    const positions = [
      {x:300,y:340},{x:500,y:270},{x:750,y:350},
      {x:1000,y:290},{x:1500,y:280},{x:2000,y:270},
    ];
    for (let i=0; i<supplyTypes.length; i++)
      lvl.entities.push(new SupplyItem(positions[i].x, positions[i].y, supplyTypes[i]));
  };
  
  lvl.onAbility = function(player) {
    player.abilityActive = 2.5;
    say('RICHIE', 'PANIC! Everyone PANIC!', 1.5);
    SFX.select();
  };
  
  lvl.onEddieAction = function(eddie) {
    if (Math.random() < 0.3) {
      say('EDDIE', choice(['ARE WE ALL GONNA DIE?','I haven\'t paid me TV licence!','BLAME THE MILLENNIUM BUG!']), 2);
      SFX.eddieScream();
      eddie.screamTimer = 1.5;
    }
  };
  
  lvl.update = function(dt, player, eddie) {
    lvl.debrisTimer -= dt;
    if (lvl.debrisTimer <= 0) {
      lvl.debrisTimer = rand(0.8, 2);
      lvl.entities.push(new Debris(rand(0, lvl.width), -50));
    }
    
    for (const e of lvl.entities) {
      if (e instanceof SupplyItem) {
        e.update(dt);
        if (!e.collected && aabb(e, player)) {
          e.collected = true; e.alive = false;
          lvl.suppliesCollected++;
          score += 300;
          SFX.pickup();
          lvl.particles.push(new Particle(e.cx, e.cy, '#ffcc00', 15, 4, 0.5));
          say('RICHIE', choice(['Good! That\'s one!','Mine now!','Finders keepers!']), 1);
        }
        if (!e.collected && aabb(e, eddie)) e.x += (e.cx < eddie.cx ? -1 : 1) * 2;
      } else if (e instanceof Debris) {
        e.update(dt);
        if (aabb(e, player)) {
          e.alive = false; player.damage(1);
          lvl.particles.push(new Particle(e.cx, e.cy, '#888', 15, 4, 0.5));
          SFX.hurt();
        }
        if (aabb(e, eddie)) {
          e.alive = false; eddie.screamTimer = 1;
          lvl.particles.push(new Particle(e.cx, e.cy, '#888', 10, 3, 0.4));
        }
        for (const p of lvl.platforms) {
          if (aabb(e, p) && e.vy > 0) {
            e.alive = false;
            lvl.particles.push(new Particle(e.cx, p.y, '#888', 8, 3, 0.4));
            break;
          }
        }
      } else if (e.update) e.update(dt);
    }
    
    for (const p of lvl.particles) p.update(dt);
    lvl.particles = lvl.particles.filter(p => p.alive);
    lvl.entities = lvl.entities.filter(e => e.alive);
    
    if (lvl.suppliesCollected >= lvl.suppliesNeeded && player.x > lvl.barricadeX - 100)
      lvl.completed = true;
    
    lvl.timer -= dt;
    lvl.midnightTimer -= dt;
    if (lvl.timer <= 0 && !lvl.completed) lvl.failed = true;
    if (lvl.midnightTimer < 10 && Math.floor(lvl.midnightTimer) !== Math.floor(lvl.midnightTimer + dt)) SFX.countdown();
  };
  
  lvl.draw = function(ctx, camera) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#1a0a2a');
    bgGrad.addColorStop(0.5, '#2a0a1a');
    bgGrad.addColorStop(1, '#0a0a0a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (let i=0; i<50; i++) {
      const sx = ((i * 137) % W) - (camera.x * 0.1) % W;
      const sy = (i * 53) % 200;
      ctx.globalAlpha = 0.5 + Math.sin(globalTimer*3 + i)*0.5;
      ctx.fillRect((sx + W) % W, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0a0a1a';
    for (let i=0; i<20; i++) {
      const bx = ((i * 80) - camera.x * 0.3) % (W + 100);
      const bh = 60 + (i * 37) % 80;
      ctx.fillRect(bx - 50, 460 - bh, 60, bh);
    }
    ctx.fillStyle = `rgba(255, 40, 0, ${0.1 + Math.sin(globalTimer)*0.05})`;
    ctx.fillRect(0, 380, W, 80);
    const bx = lvl.barricadeX - camera.x;
    if (bx > -200 && bx < W + 200) {
      rect(bx, 380, 20, 80, '#5a4a2a');
      rect(bx + 30, 370, 20, 90, '#5a4a2a');
      rect(bx - 10, 400, 80, 15, '#6a5a3a');
      rect(bx - 10, 430, 80, 15, '#6a5a3a');
      ctx.fillStyle = '#ffcc00';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SAFE ZONE', bx + 25, 360);
    }
  };
  
  lvl.drawPlatform = function(ctx, p) {
    const x = p.x;
    if (p.type === 'ground') {
      rect(x, p.y, p.w, p.h, '#1a1a1a');
      rect(x, p.y, p.w, 6, '#2a2a2a');
    } else if (p.type === 'crate') {
      rect(x, p.y, p.w, p.h + 40, '#5a3a1a');
      ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = 2;
      ctx.strokeRect(x+2, p.y+2, p.w-4, p.h+36);
      ctx.beginPath();
      ctx.moveTo(x+2, p.y+2); ctx.lineTo(x+p.w-2, p.y+p.h+38);
      ctx.moveTo(x+p.w-2, p.y+2); ctx.lineTo(x+2, p.y+p.h+38);
      ctx.stroke();
    } else if (p.type === 'shelf') {
      rect(x, p.y, p.w, 8, '#4a2a1a');
      rect(x + 4, p.y + 8, 6, 20, '#2a0a0a');
      rect(x + p.w - 10, p.y + 8, 6, 20, '#2a0a0a');
    } else if (p.type === 'sofa') {
      rect(x, p.y, p.w, p.h, '#3a2a3a');
      rect(x, p.y - 20, p.w, 24, '#4a3a4a');
    } else if (p.type === 'table') {
      rect(x, p.y, p.w, 8, '#4a3a2a');
      rect(x + 8, p.y + 8, 8, p.h + 60, '#2a1a0a');
      rect(x + p.w - 16, p.y + 8, 8, p.h + 60, '#2a1a0a');
    }
  };
  
  lvl.drawHUD = function(ctx, player) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "Courier New"';
    ctx.textAlign = 'left';
    ctx.fillText(`SUPPLIES: ${lvl.suppliesCollected}/${lvl.suppliesNeeded}`, 20, 36);
    if (lvl.suppliesCollected >= lvl.suppliesNeeded) {
      ctx.fillStyle = '#44ff44';
      ctx.font = 'bold 16px "Courier New"';
      ctx.fillText('GET TO THE BARRICADE! →', 20, 60);
    }
    const t = Math.max(0, Math.ceil(lvl.midnightTimer));
    ctx.fillStyle = t < 15 ? '#ff4444' : '#ffcc00';
    ctx.font = 'bold 24px "Courier New"';
    ctx.textAlign = 'center';
    ctx.fillText(`MIDNIGHT IN: ${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`, W/2, 36);
    if (t < 10 && t > 0) {
      ctx.fillStyle = `rgba(255,0,0,${0.15 + Math.sin(globalTimer*15)*0.15})`;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ff4444';
      ctx.font = 'bold 48px "Courier New"';
      ctx.textAlign = 'center';
      ctx.fillText('THE END IS NIGH!', W/2, H/2 - 100);
    }
  };
  
  return lvl;
}

// ============================================================
// LEVEL 3: DOUGH
// ============================================================
function createDoughLevel() {
  const lvl = new Level({
    name: 'DOUGH',
    subtitle: 'Episode 3: "Dough"',
    width: 2000,
    timeLimit: 100,
    abilityCooldown: 4,
    abilityName: 'AGGRESSIVE KNEAD',
    abilityDesc: 'Power-knead, instantly completing nearby dough',
    spawnX: 60, spawnY: 300,
    platforms: [
      {x:0, y:460, w:2000, h:80, type:'ground'},
      {x:200, y:380, w:200, h:20, type:'counter'},
      {x:500, y:320, w:150, h:20, type:'shelf'},
      {x:750, y:380, w:200, h:20, type:'counter'},
      {x:1050, y:300, w:150, h:20, type:'shelf'},
      {x:1300, y:380, w:200, h:20, type:'counter'},
      {x:1600, y:320, w:150, h:20, type:'shelf'},
    ],
    intro: [
      {speaker:'EDDIE', text:'Richie! I\'ve made bread! It\'s ever so easy!'},
      {speaker:'RICHIE', text:'You\'ve made WHAT? That\'s not bread, that\'s a SCIENCE EXPERIMENT!'},
      {speaker:'EDDIE', text:'It\'s rising! It\'s ALIVE!'},
      {speaker:'RICHIE', text:'Knead the dough at the counters! Before it takes over the FLAT!'},
    ],
  });
  
  lvl.doughNeeded = 8;
  lvl.doughKneaded = 0;
  lvl.blobTimer = 3;
  
  lvl.onReset = function(lvl) {
    lvl.doughKneaded = 0;
    lvl.blobTimer = 3;
    const spots = [
      {x:250,y:355},{x:320,y:355},{x:800,y:355},{x:870,y:355},
      {x:1350,y:355},{x:1420,y:355},{x:550,y:295},{x:1100,y:275},
    ];
    for (const s of spots) {
      const d = new Entity(s.x, s.y, 30, 25);
      d.type = 'doughSpot';
      d.kneaded = false;
      d.kneadProgress = 0;
      d.bob = rand(0, Math.PI*2);
      d.update = function(dt, player) {
        this.bob += dt * 2;
        if (!this.kneaded && aabb(this, player) && (keys['KeyE'] || keys['ShiftLeft'] || keys['Space'])) {
          this.kneadProgress += 0.03;
          if (Math.floor(this.kneadProgress * 8) !== Math.floor((this.kneadProgress - 0.03) * 8)) SFX.knead();
          if (this.kneadProgress >= 1) {
            this.kneaded = true;
            lvl.doughKneaded++;
            score += 200;
            SFX.pickup();
            lvl.particles.push(new Particle(this.cx, this.cy, '#e8d4a8', 10, 3, 0.5));
            if (lvl.doughKneaded >= lvl.doughNeeded) lvl.completed = true;
          }
        } else if (!this.kneaded) {
          this.kneadProgress = Math.max(0, this.kneadProgress - 0.01);
        }
      };
      d.draw = function(ctx) {
        const x = this.x;
        const y = this.y + Math.sin(this.bob) * 2;
        if (this.kneaded) {
          ctx.fillStyle = '#d4bc88';
          ctx.beginPath();
          ctx.ellipse(x + 15, y + 15, 16, 10, 0, 0, Math.PI*2);
          ctx.fill();
          ctx.fillStyle = '#44aa44';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('✓', x + 15, y + 5);
        } else {
          const puff = 1 + Math.sin(this.bob * 2) * 0.1 + this.kneadProgress * 0.3;
          ctx.fillStyle = '#e8d4a8';
          ctx.beginPath();
          ctx.ellipse(x + 15, y + 12, 15 * puff, 12 * puff, 0, 0, Math.PI*2);
          ctx.fill();
          ctx.fillStyle = '#d4bc88';
          ctx.beginPath();
          ctx.ellipse(x + 10, y + 8, 6, 5, 0, 0, Math.PI*2);
          ctx.fill();
          if (this.kneadProgress > 0) {
            rect(x - 5, y - 12, 40, 6, '#333');
            rect(x - 5, y - 12, 40 * this.kneadProgress, 6, '#ffcc00');
          }
        }
      };
      lvl.entities.push(d);
    }
  };
  
  lvl.onAbility = function(player) {
    player.abilityActive = 2;
    say('RICHIE', 'RIGH! Now watch how a PROFESSIONAL kneads!', 2);
    SFX.select();
    for (const e of lvl.entities) {
      if (e.type === 'doughSpot' && !e.kneaded) {
        const dx = e.cx - player.cx, dy = e.cy - player.cy;
        if (dx*dx + dy*dy < 120*120) e.kneadProgress = 1;
      }
    }
  };
  
  lvl.onEddieAction = function(eddie) {
    if (Math.random() < 0.3) {
      say('EDDIE', choice(['Nice dough, innit?','I could eat this all day!','It\'s got a nice texture!']), 2);
      lvl.blobTimer = Math.max(0.5, lvl.blobTimer - 1);
    }
  };
  
  lvl.update = function(dt, player, eddie) {
    lvl.blobTimer -= dt;
    if (lvl.blobTimer <= 0) {
      lvl.blobTimer = rand(3, 5);
      lvl.entities.push(new DoughBlob(rand(100, lvl.width-100), rand(200, 400)));
      say('EDDIE', 'It\'s multiplying!', 1);
    }
    
    for (const e of lvl.entities) {
      if (e.type === 'doughSpot') {
        e.update(dt, player);
      } else if (e instanceof DoughBlob) {
        e.update(dt, player);
        if (aabb(e, player)) {
          player.damage(1);
          player.vx = (player.cx < e.cx ? -1 : 1) * 8;
          player.vy = -6;
        }
        if (player.abilityActive > 0 && aabb(e, {x:player.x-30,y:player.y-30,w:player.w+60,h:player.h+60})) {
          e.alive = false;
          score += 100;
          lvl.particles.push(new Particle(e.cx, e.cy, '#e8d4a8', 20, 5, 0.6));
          SFX.knead();
        }
      } else if (e.update) e.update(dt);
    }
    
    for (const p of lvl.particles) p.update(dt);
    lvl.particles = lvl.particles.filter(p => p.alive);
    lvl.entities = lvl.entities.filter(e => e.alive);
    
    lvl.timer -= dt;
    if (lvl.timer <= 0 && !lvl.completed) lvl.failed = true;
  };
  
  lvl.draw = function(ctx, camera) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#3a2a1a');
    bgGrad.addColorStop(1, '#1a0f0a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(200, 180, 140, 0.05)';
    for (let x = -camera.x % 60; x < W; x += 60)
      for (let y = 0; y < 400; y += 60) ctx.fillRect(x, y, 58, 58);
    ctx.fillStyle = `rgba(255, 120, 0, ${0.05 + Math.sin(globalTimer*2)*0.02})`;
    ctx.fillRect(0, 300, W, 160);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    for (let i=0; i<20; i++) {
      const fx = ((i * 83 + globalTimer * 10) % W);
      const fy = (i * 47 + Math.sin(globalTimer + i) * 20) % 400;
      ctx.fillRect(fx, fy, 2, 2);
    }
  };
  
  lvl.drawPlatform = function(ctx, p) {
    const x = p.x;
    if (p.type === 'ground') {
      rect(x, p.y, p.w, p.h, '#2a1a0a');
      rect(x, p.y, p.w, 6, '#4a2a1a');
      for (let bx = 0; bx < p.w; bx += 40) {
        if ((bx / 40) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(x + bx, p.y + 6, 40, p.h - 6);
        }
      }
    } else if (p.type === 'counter') {
      rect(x, p.y, p.w, 10, '#8a6a4a');
      rect(x, p.y + 10, p.w, p.h + 50, '#5a3a2a');
      rect(x, p.y, p.w, 3, '#aa8a6a');
      ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = 2;
      for (let dx = 20; dx < p.w - 20; dx += 60) ctx.strokeRect(x + dx, p.y + 20, 50, 40);
    } else if (p.type === 'shelf') {
      rect(x, p.y, p.w, 8, '#6a4a2a');
      rect(x + 4, p.y + 8, 6, 20, '#3a1a0a');
      rect(x + p.w - 10, p.y + 8, 6, 20, '#3a1a0a');
      ctx.fillStyle = '#88aa66'; ctx.fillRect(x + 15, p.y - 20, 16, 20);
      ctx.fillStyle = '#aa8866'; ctx.fillRect(x + 45, p.y - 16, 14, 16);
      ctx.fillStyle = '#668888'; ctx.fillRect(x + 75, p.y - 22, 18, 22);
    }
  };
  
  lvl.drawHUD = function(ctx, player) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "Courier New"';
    ctx.textAlign = 'left';
    ctx.fillText(`DOUGH KNEADED: ${lvl.doughKneaded}/${lvl.doughNeeded}`, 20, 36);
    const t = Math.max(0, Math.ceil(lvl.timer));
    ctx.fillStyle = t < 15 ? '#ff4444' : '#ffcc00';
    ctx.font = 'bold 28px "Courier New"';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`, W/2, 40);
    const blobs = lvl.entities.filter(e => e instanceof DoughBlob).length;
    if (blobs > 0) {
      ctx.fillStyle = '#e8d4a8';
      ctx.font = 'bold 16px "Courier New"';
      ctx.textAlign = 'right';
      ctx.fillText(`DOUGH BLOBS: ${blobs}`, W - 20, 36);
    }
  };
  
  return lvl;
}
