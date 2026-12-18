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
// LEVEL 3: DOUGH (Counterfeit Money Operation)
// ============================================================
function createDoughLevel() {
  const lvl = new Level({
    name: 'DOUGH',
    subtitle: 'Episode 3: "Dough" - The Counterfeit Operation',
    width: 2200,
    timeLimit: 110,
    abilityCooldown: 4,
    abilityName: 'FAST FINGERS',
    abilityDesc: 'Instantly complete nearby printing stations',
    spawnX: 60, spawnY: 300,
    platforms: [
      {x:0, y:460, w:2200, h:80, type:'ground'},
      {x:200, y:380, w:200, h:20, type:'counter'},
      {x:500, y:310, w:150, h:20, type:'shelf'},
      {x:750, y:380, w:200, h:20, type:'counter'},
      {x:1050, y:310, w:150, h:20, type:'shelf'},
      {x:1300, y:380, w:200, h:20, type:'counter'},
      {x:1600, y:310, w:150, h:20, type:'shelf'},
      {x:1850, y:380, w:200, h:20, type:'counter'},
    ],
    intro: [
      {speaker:'EDDIE', text:'Richie! I\'ve been cooking up some dough! Real money, this time!'},
      {speaker:'RICHIE', text:'You mean COUNTERFEIT money, you chemical-frying buffoon!'},
      {speaker:'EDDIE', text:'It\'s ever so easy! Just mix the chemicals and print!'},
      {speaker:'RICHIE', text:'Gather the ingredients, cook the batches! Before the POLICE kick down the door!'},
    ],
  });

  lvl.batchesNeeded = 6;
  lvl.batchesCooked = 0;
  lvl.spillTimer = 4;
  lvl.policeTimer = 110;

  lvl.onReset = function(lvl) {
    lvl.batchesCooked = 0;
    lvl.spillTimer = 4;
    lvl.policeTimer = 110;
    // Printing/cooking stations on counters
    const stations = [
      {x:250,y:350},{x:320,y:350},
      {x:800,y:350},{x:870,y:350},
      {x:1350,y:350},{x:1420,y:350},
    ];
    for (const s of stations) {
      const d = new Entity(s.x, s.y, 36, 28);
      d.type = 'printStation';
      d.cooked = false;
      d.cookProgress = 0;
      d.bob = rand(0, Math.PI*2);
      d.update = function(dt, player) {
        this.bob += dt * 2;
        if (!this.cooked && aabb(this, player) && (keys['KeyE'] || keys['ShiftLeft'] || touchState.ability)) {
          this.cookProgress += 0.025;
          if (Math.floor(this.cookProgress * 10) !== Math.floor((this.cookProgress - 0.025) * 10)) SFX.valve();
          if (this.cookProgress >= 1) {
            this.cooked = true;
            lvl.batchesCooked++;
            score += 400;
            SFX.pickup();
            lvl.particles.push(new Particle(this.cx, this.cy, '#44ff44', 15, 4, 0.6));
            lvl.particles.push(new Particle(this.cx, this.cy, '#ffcc00', 10, 3, 0.5));
            say('RICHIE', choice(['Another batch!','Beautiful forgeries!','We\'re gonna be RICH!']), 1.5);
            if (lvl.batchesCooked >= lvl.batchesNeeded) lvl.completed = true;
          }
        } else if (!this.cooked) {
          this.cookProgress = Math.max(0, this.cookProgress - 0.008);
        }
      };
      d.draw = function(ctx) {
        const x = this.x;
        const y = this.y + Math.sin(this.bob) * 2;
        // Printing press / chemistry setup
        rect(x, y + 8, 36, 20, '#333');
        rect(x + 4, y + 4, 28, 8, '#555');
        if (this.cooked) {
          // Stack of counterfeit notes
          for (let i=0; i<4; i++) {
            rect(x + 6 + i, y - 2 - i*2, 24, 8, '#88cc88');
            rect(x + 8 + i, y - 1 - i*2, 20, 2, '#44aa44');
          }
          ctx.fillStyle = '#44ff44';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('✓', x + 18, y - 14);
        } else {
          // Bubbling chemical mixture
          const bub = Math.sin(this.bob * 3) * 2;
          ctx.fillStyle = '#44aa44';
          ctx.beginPath();
          ctx.ellipse(x + 18, y + 2 + bub, 12, 6, 0, 0, Math.PI*2);
          ctx.fill();
          ctx.fillStyle = '#88ff88';
          ctx.beginPath();
          ctx.arc(x + 12, y - 2 + bub, 3, 0, Math.PI*2);
          ctx.arc(x + 22, y - 4 - bub, 2, 0, Math.PI*2);
          ctx.fill();
          // Progress bar
          if (this.cookProgress > 0) {
            rect(x - 4, y - 16, 44, 6, '#333');
            rect(x - 4, y - 16, 44 * this.cookProgress, 6, '#44ff44');
          }
          // Prompt
          ctx.fillStyle = '#44ff44';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('HOLD E', x + 18, y - 22);
        }
      };
      lvl.entities.push(d);
    }
  };

  lvl.onAbility = function(player) {
    player.abilityActive = 2;
    say('RICHIE', 'FAST FINGERS! Watch the MASTER at work!', 2);
    SFX.select();
    for (const e of lvl.entities) {
      if (e.type === 'printStation' && !e.cooked) {
        const dx = e.cx - player.cx, dy = e.cy - player.cy;
        if (dx*dx + dy*dy < 130*130) e.cookProgress = 1;
      }
    }
  };

  lvl.onEddieAction = function(eddie) {
    if (Math.random() < 0.35) {
      say('EDDIE', choice(['I added extra chemicals!','Is this the right powder?','It\'s fizzing! That\'s good, right?']), 2);
      // Eddie causes a chemical spill
      lvl.spillTimer = Math.max(0.5, lvl.spillTimer - 1.5);
    }
  };

  lvl.update = function(dt, player, eddie) {
    // Chemical spills from Eddie's mistakes
    lvl.spillTimer -= dt;
    if (lvl.spillTimer <= 0) {
      lvl.spillTimer = rand(4, 6);
      lvl.entities.push(new DoughBlob(rand(100, lvl.width-100), rand(200, 400), 'chemical'));
      say('EDDIE', 'Oops! Spilled the acid!', 1.5);
    }

    for (const e of lvl.entities) {
      if (e.type === 'printStation') {
        e.update(dt, player);
      } else if (e instanceof DoughBlob) {
        // Recolor as chemical spill (green)
        e.update(dt, player);
        if (aabb(e, player)) {
          player.damage(1);
          player.vx = (player.cx < e.cx ? -1 : 1) * 8;
          player.vy = -6;
          say('RICHIE', 'MY EYES! THE CHEMICALS!', 1);
        }
        if (player.abilityActive > 0 && aabb(e, {x:player.x-30,y:player.y-30,w:player.w+60,h:player.h+60})) {
          e.alive = false;
          score += 100;
          lvl.particles.push(new Particle(e.cx, e.cy, '#44aa44', 20, 5, 0.6));
          SFX.knead();
        }
      } else if (e.update) e.update(dt);
    }

    for (const p of lvl.particles) p.update(dt);
    lvl.particles = lvl.particles.filter(p => p.alive);
    lvl.entities = lvl.entities.filter(e => e.alive);

    lvl.timer -= dt;
    lvl.policeTimer -= dt;
    if (lvl.timer <= 0 && !lvl.completed) lvl.failed = true;

    // Police warning
    if (lvl.policeTimer < 15 && Math.floor(lvl.policeTimer) !== Math.floor(lvl.policeTimer + dt)) {
      SFX.countdown();
    }
  };

  lvl.draw = function(ctx, camera) {
    // Dingy flat turned drug-lab aesthetic
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#1a2a1a');
    bgGrad.addColorStop(1, '#0a1a0a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
    // Green chemical haze
    ctx.fillStyle = `rgba(40, 120, 40, ${0.04 + Math.sin(globalTimer*1.5)*0.02})`;
    ctx.fillRect(0, 0, W, H);
    // Tile pattern
    ctx.fillStyle = 'rgba(100, 180, 100, 0.04)';
    for (let x = -camera.x % 60; x < W; x += 60)
      for (let y = 0; y < 400; y += 60) ctx.fillRect(x, y, 58, 58);
    // Bubbling beakers on background shelves
    for (let i=0; i<8; i++) {
      const bx = ((i * 200) - camera.x * 0.5) % (W + 200);
      const bub = Math.sin(globalTimer*3 + i) * 3;
      ctx.fillStyle = 'rgba(80, 200, 80, 0.2)';
      ctx.beginPath();
      ctx.arc(bx, 100 + bub, 8, 0, Math.PI*2);
      ctx.fill();
    }
    // Police light flashing when time low
    if (lvl.policeTimer < 15) {
      const flash = Math.sin(globalTimer * 10) > 0;
      ctx.fillStyle = flash ? 'rgba(255,0,0,0.08)' : 'rgba(0,0,255,0.08)';
      ctx.fillRect(0, 0, W, H);
    }
  };

  lvl.drawPlatform = function(ctx, p) {
    const x = p.x;
    if (p.type === 'ground') {
      rect(x, p.y, p.w, p.h, '#1a2a1a');
      rect(x, p.y, p.w, 6, '#2a3a2a');
      for (let bx = 0; bx < p.w; bx += 40) {
        if ((bx / 40) % 2 === 0) {
          ctx.fillStyle = 'rgba(100,200,100,0.03)';
          ctx.fillRect(x + bx, p.y + 6, 40, p.h - 6);
        }
      }
    } else if (p.type === 'counter') {
      rect(x, p.y, p.w, 10, '#4a6a4a');
      rect(x, p.y + 10, p.w, p.h + 50, '#2a3a2a');
      rect(x, p.y, p.w, 3, '#6a8a6a');
      ctx.strokeStyle = '#1a2a1a'; ctx.lineWidth = 2;
      for (let dx = 20; dx < p.w - 20; dx += 60) ctx.strokeRect(x + dx, p.y + 20, 50, 40);
      // Chemical bottles on counter
      ctx.fillStyle = '#44aa44'; ctx.fillRect(x + 10, p.y - 16, 10, 16);
      ctx.fillStyle = '#aa4444'; ctx.fillRect(x + 30, p.y - 12, 8, 12);
      ctx.fillStyle = '#4444aa'; ctx.fillRect(x + p.w - 20, p.y - 18, 12, 18);
    } else if (p.type === 'shelf') {
      rect(x, p.y, p.w, 8, '#3a5a3a');
      rect(x + 4, p.y + 8, 6, 20, '#1a2a1a');
      rect(x + p.w - 10, p.y + 8, 6, 20, '#1a2a1a');
      // Lab equipment
      ctx.fillStyle = '#88cc88'; ctx.fillRect(x + 15, p.y - 20, 16, 20);
      ctx.fillStyle = '#cc8888'; ctx.fillRect(x + 45, p.y - 16, 14, 16);
      ctx.fillStyle = '#8888cc'; ctx.fillRect(x + 75, p.y - 22, 18, 22);
      // Bubbles
      ctx.fillStyle = 'rgba(160,255,160,0.4)';
      ctx.beginPath();
      ctx.arc(x + 23, p.y - 24 + Math.sin(globalTimer*4)*2, 3, 0, Math.PI*2);
      ctx.fill();
    }
  };

  lvl.drawHUD = function(ctx, player) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "Courier New"';
    ctx.textAlign = 'left';
    ctx.fillText(`BATCHES: ${lvl.batchesCooked}/${lvl.batchesNeeded}`, 20, 36);
    const t = Math.max(0, Math.ceil(lvl.policeTimer));
    ctx.fillStyle = t < 15 ? '#ff4444' : '#ffcc00';
    ctx.font = 'bold 24px "Courier New"';
    ctx.textAlign = 'center';
    ctx.fillText(`POLICE IN: ${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`, W/2, 36);
    if (t < 15 && t > 0) {
      ctx.fillStyle = '#ff4444';
      ctx.font = 'bold 20px "Courier New"';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ POLICE RAID IMMINENT ⚠', W/2, 65);
    }
    const spills = lvl.entities.filter(e => e instanceof DoughBlob).length;
    if (spills > 0) {
      ctx.fillStyle = '#44ff44';
      ctx.font = 'bold 16px "Courier New"';
      ctx.textAlign = 'right';
      ctx.fillText(`CHEM SPILLS: ${spills}`, W - 20, 36);
    }
  };

  return lvl;
}

// ============================================================
// LEVEL 4: HALLOWEEN (Richie as the Red Devil)
// ============================================================
function createHalloweenLevel() {
  const lvl = new Level({
    name: 'HALLOWEEN',
    subtitle: 'Episode 4: "Halloween" - Richie as the Red Devil',
    width: 2400,
    timeLimit: 100,
    abilityCooldown: 5,
    abilityName: 'DEVILISH ROAR',
    abilityDesc: 'Scare away nearby ghosts and reset panic meter',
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
      {speaker:'EDDIE', text:'Richie! Love the devil costume! Very... red.'},
      {speaker:'RICHIE', text:'I AM THE RED DEVIL! Tremble before my pitchfork!'},
      {speaker:'EDDIE', text:'There\'s a party full of ghosts and ghouls. And a spell of... digestive unrest.'},
      {speaker:'RICHIE', text:'Collect the treats! Survive the spooks! And for God\'s sake — DON\'T PANIC!'},
    ],
  });

  lvl.treatsNeeded = 8;
  lvl.treatsCollected = 0;
  lvl.panic = 0;
  lvl.maxPanic = 100;
  lvl.ghostTimer = 3;
  lvl.codeBrownCooldown = 0;
  lvl.isDevil = true;
  lvl.exitX = 2320;

  lvl.onReset = function(lvl) {
    lvl.treatsCollected = 0;
    lvl.panic = 0;
    lvl.ghostTimer = 3;
    lvl.codeBrownCooldown = 0;
    // Spawn treats
    const treatPositions = [
      {x:250,y:350},{x:500,y:280},{x:750,y:350},{x:1000,y:280},
      {x:1250,y:350},{x:1500,y:280},{x:1750,y:350},{x:2000,y:280},
    ];
    const treatTypes = ['can','bottle','paper','can','bottle','paper','can','bottle'];
    for (let i=0; i<treatPositions.length; i++) {
      const t = new SupplyItem(treatPositions[i].x, treatPositions[i].y, treatTypes[i]);
      t.isTreat = true;
      lvl.entities.push(t);
    }
  };

  lvl.onAbility = function(player) {
    player.abilityActive = 2;
    lvl.panic = Math.max(0, lvl.panic - 50);
    say('RICHIE', 'BEHOLD! THE ROAR OF THE RED DEVIL!', 2);
    SFX.eddieScream();
    // Scare away nearby ghosts
    for (const e of lvl.entities) {
      if (e.type === 'ghost') {
        const dx = e.cx - player.cx, dy = e.cy - player.cy;
        if (dx*dx + dy*dy < 200*200) {
          e.alive = false;
          score += 150;
          lvl.particles.push(new Particle(e.cx, e.cy, '#ffffff', 20, 5, 0.6));
        }
      }
    }
  };

  lvl.onEddieAction = function(eddie) {
    if (Math.random() < 0.25) {
      if (lvl.panic > 60) {
        say('EDDIE', choice(['You\'re looking a bit... brown, Richie.','Is that the devil costume or...?','I can SMELL the devil!']), 2);
      } else {
        say('EDDIE', choice(['Boo! Happy Halloween!','Nice horns! Do they itch?','I\'m going as me self. Scary enough!']), 2);
      }
    }
  };

  // Trigger the infamous code brown event
  lvl.triggerCodeBrown = function(player, eddie) {
    if (lvl.codeBrownCooldown > 0) return;
    lvl.codeBrownCooldown = 8;
    lvl.panic = 0;
    player.codeBrownTimer = 3;
    SFX.explosion();
    SFX.eddieScream();
    // Brown particle eruption
    for (let i=0; i<5; i++) {
      lvl.particles.push(new Particle(player.cx, player.y + player.h - 10, '#6a4a1a', 15, 4, 0.8));
    }
    lvl.particles.push(new Particle(player.cx, player.y + player.h - 10, '#4a2a0a', 20, 3, 1.0));
    say('EDDIE', choice([
      'RICHIE! The devil\'s gone BROWN!',
      'I think the devil just... soil\'d himself!',
      'That\'s not part of the costume, is it?',
      'Hell hath no fury like a blocked boiler!',
    ]), 3);
    say('RICHIE', 'I AM THE RED DEVIL! AND I HAVE BEEN BETRAYED BY MY OWN BOWELS!', 3);
    score = Math.max(0, score - 200);
  };

  lvl.update = function(dt, player, eddie) {
    if (lvl.codeBrownCooldown > 0) lvl.codeBrownCooldown -= dt;

    // Spawn ghosts
    lvl.ghostTimer -= dt;
    if (lvl.ghostTimer <= 0) {
      lvl.ghostTimer = rand(2.5, 4);
      const g = new Entity(rand(100, lvl.width-100), rand(100, 300), 30, 36);
      g.type = 'ghost';
      g.vx = rand(-1, 1);
      g.vy = 0;
      g.phase = rand(0, Math.PI*2);
      g.update = function(dt, player) {
        this.phase += dt * 2;
        // Drift towards player
        const dx = player.cx - this.cx;
        const dy = player.cy - this.cy;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist > 1) {
          this.x += (dx / dist) * 0.8;
          this.y += (dy / dist) * 0.8 + Math.sin(this.phase) * 0.5;
        }
      };
      g.draw = function(ctx) {
        const bob = Math.sin(this.phase * 2) * 4;
        const x = this.cx, y = this.cy + bob;
        // Sheet ghost
        ctx.fillStyle = 'rgba(220, 220, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(x, y - 8, 14, Math.PI, 0);
        ctx.lineTo(x + 14, y + 14);
        for (let i=0; i<4; i++) {
          ctx.lineTo(x + 14 - (i+1)*7, y + 14 + (i%2===0 ? 5 : -5));
        }
        ctx.lineTo(x - 14, y + 14);
        ctx.closePath();
        ctx.fill();
        // Eyes
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(x - 5, y - 8, 3, 5, 0, 0, Math.PI*2);
        ctx.ellipse(x + 5, y - 8, 3, 5, 0, 0, Math.PI*2);
        ctx.fill();
        // Mouth (scary O)
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 4, 6, 0, 0, Math.PI*2);
        ctx.fill();
        // "BOO" text
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BOO!', x, y - 28);
      };
      lvl.entities.push(g);
    }

    for (const e of lvl.entities) {
      if (e.type === 'ghost') {
        e.update(dt, player);
        const dist = Math.sqrt((e.cx-player.cx)**2 + (e.cy-player.cy)**2);
        // Ghost contact: damage + big panic spike
        if (aabb(e, player)) {
          player.damage(1);
          lvl.panic += 30;
          e.alive = false;
          lvl.particles.push(new Particle(e.cx, e.cy, '#ffffff', 15, 4, 0.5));
          say('RICHIE', 'A GHOST! I AM THE DEVIL! I SHOULD NOT BE SCARED!', 1.5);
        } else if (dist < 120) {
          // Proximity raises panic
          lvl.panic += dt * 15;
        }
        // Ability destroys ghosts handled in onAbility
      } else if (e instanceof SupplyItem && e.isTreat) {
        e.update(dt);
        if (!e.collected && aabb(e, player)) {
          e.collected = true; e.alive = false;
          lvl.treatsCollected++;
          score += 250;
          SFX.pickup();
          lvl.particles.push(new Particle(e.cx, e.cy, '#ff8800', 15, 4, 0.5));
          say('RICHIE', choice(['A treat! For the DEVIL!','Mine! All mine!','Trick or treat!']), 1);
        }
      } else if (e.update) e.update(dt);
    }

    // Panic decays slowly when safe
    const nearbyGhosts = lvl.entities.filter(e => e.type === 'ghost' && 
      Math.sqrt((e.cx-player.cx)**2 + (e.cy-player.cy)**2) < 150).length;
    if (nearbyGhosts === 0) lvl.panic = Math.max(0, lvl.panic - dt * 5);

    // Code brown check
    if (lvl.panic >= lvl.maxPanic) {
      lvl.triggerCodeBrown(player, eddie);
    }

    for (const p of lvl.particles) p.update(dt);
    lvl.particles = lvl.particles.filter(p => p.alive);
    lvl.entities = lvl.entities.filter(e => e.alive);

    // Win: collect all treats AND reach exit
    if (lvl.treatsCollected >= lvl.treatsNeeded && player.x > lvl.exitX - 80) {
      lvl.completed = true;
    }

    lvl.timer -= dt;
    if (lvl.timer <= 0 && !lvl.completed) lvl.failed = true;
  };

  lvl.draw = function(ctx, camera) {
    // Dark Halloween night
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0a0a1a');
    bgGrad.addColorStop(0.5, '#1a0a2a');
    bgGrad.addColorStop(1, '#0a0505');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Full moon
    const moonX = W - 120 - camera.x * 0.1;
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.arc(moonX, 80, 40, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,200,180,0.3)';
    ctx.beginPath();
    ctx.arc(moonX - 10, 75, 8, 0, Math.PI*2);
    ctx.arc(moonX + 12, 90, 6, 0, Math.PI*2);
    ctx.arc(moonX + 5, 65, 4, 0, Math.PI*2);
    ctx.fill();

    // Stars
    ctx.fillStyle = '#fff';
    for (let i=0; i<40; i++) {
      const sx = ((i * 137) % W) - (camera.x * 0.05) % W;
      const sy = (i * 53) % 200;
      ctx.globalAlpha = 0.3 + Math.sin(globalTimer*2 + i)*0.3;
      ctx.fillRect((sx + W) % W, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Spooky trees silhouettes
    ctx.fillStyle = '#0a0a0a';
    for (let i=0; i<10; i++) {
      const tx = ((i * 250) - camera.x * 0.3) % (W + 200);
      ctx.fillRect(tx - 50, 280, 12, 180);
      ctx.beginPath();
      ctx.arc(tx - 44, 280, 30, 0, Math.PI*2);
      ctx.arc(tx - 60, 300, 20, 0, Math.PI*2);
      ctx.arc(tx - 28, 300, 20, 0, Math.PI*2);
      ctx.fill();
    }

    // Pumpkins on the ground
    for (let i=0; i<12; i++) {
      const px = ((i * 180 + 50) - camera.x * 0.7) % (W + 100);
      if (px < -50 || px > W + 50) continue;
      const flicker = 0.6 + Math.sin(globalTimer*5 + i*2)*0.3;
      ctx.fillStyle = '#ff6600';
      ctx.beginPath();
      ctx.ellipse(px, 445, 16, 12, 0, 0, Math.PI*2);
      ctx.fill();
      // Jack-o-lantern face
      ctx.fillStyle = `rgba(255, 220, 0, ${flicker})`;
      ctx.fillRect(px - 8, 440, 4, 4);
      ctx.fillRect(px + 4, 440, 4, 4);
      ctx.fillRect(px - 6, 450, 12, 3);
      // Glow
      ctx.fillStyle = `rgba(255, 140, 0, ${flicker * 0.15})`;
      ctx.beginPath();
      ctx.arc(px, 445, 30, 0, Math.PI*2);
      ctx.fill();
    }

    // Cobwebs in corners
    ctx.strokeStyle = 'rgba(200,200,200,0.15)';
    ctx.lineWidth = 1;
    for (let cx = -camera.x % 300; cx < W; cx += 300) {
      ctx.beginPath();
      ctx.moveTo(cx, 0); ctx.lineTo(cx + 60, 60);
      ctx.moveTo(cx, 0); ctx.lineTo(cx + 80, 30);
      ctx.moveTo(cx, 0); ctx.lineTo(cx + 30, 80);
      ctx.stroke();
    }

    // Exit sign
    const ex = lvl.exitX - camera.x;
    if (ex > -100 && ex < W + 100) {
      ctx.fillStyle = `rgba(255, 80, 0, ${0.6 + Math.sin(globalTimer*4)*0.3})`;
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', ex, 400);
      ctx.fillText('↓', ex, 425);
    }

    // Brown cloud lingering after code brown
    if (player && player.codeBrownTimer > 0) {
      ctx.fillStyle = `rgba(100, 70, 30, ${0.1 + Math.sin(globalTimer*3)*0.05})`;
      ctx.fillRect(0, 0, W, H);
    }
  };

  lvl.drawPlatform = function(ctx, p) {
    const x = p.x;
    if (p.type === 'ground') {
      rect(x, p.y, p.w, p.h, '#1a0a1a');
      rect(x, p.y, p.w, 6, '#2a1a2a');
    } else if (p.type === 'table') {
      rect(x, p.y, p.w, 8, '#3a1a2a');
      rect(x + 8, p.y + 8, 8, p.h + 60, '#1a0a1a');
      rect(x + p.w - 16, p.y + 8, 8, p.h + 60, '#1a0a1a');
      // Candle on table
      ctx.fillStyle = '#ffcc00';
      ctx.fillRect(x + p.w/2 - 2, p.y - 12, 4, 12);
      ctx.fillStyle = `rgba(255, 200, 0, ${0.6 + Math.sin(globalTimer*8 + x)*0.3})`;
      ctx.beginPath();
      ctx.ellipse(x + p.w/2, p.y - 16, 3, 5, 0, 0, Math.PI*2);
      ctx.fill();
    } else if (p.type === 'shelf') {
      rect(x, p.y, p.w, 8, '#2a1a2a');
      rect(x + 4, p.y + 8, 6, 20, '#0a0a0a');
      rect(x + p.w - 10, p.y + 8, 6, 20, '#0a0a0a');
      // Skull on shelf
      ctx.fillStyle = '#ddd';
      ctx.beginPath();
      ctx.arc(x + 30, p.y - 8, 8, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.fillRect(x + 26, p.y - 10, 3, 3);
      ctx.fillRect(x + 32, p.y - 10, 3, 3);
    } else if (p.type === 'sofa') {
      rect(x, p.y, p.w, p.h, '#2a0a1a');
      rect(x, p.y - 20, p.w, 24, '#3a1a2a');
      rect(x - 8, p.y - 10, 12, p.h + 10, '#1a050a');
      rect(x + p.w - 4, p.y - 10, 12, p.h + 10, '#1a050a');
    }
  };

  lvl.drawHUD = function(ctx, player) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "Courier New"';
    ctx.textAlign = 'left';
    ctx.fillText(`TREATS: ${lvl.treatsCollected}/${lvl.treatsNeeded}`, 20, 36);
    if (lvl.treatsCollected >= lvl.treatsNeeded) {
      ctx.fillStyle = '#ff8800';
      ctx.font = 'bold 16px "Courier New"';
      ctx.fillText('GET TO THE EXIT! →', 20, 60);
    }

    // Panic meter
    const panicPct = lvl.panic / lvl.maxPanic;
    const meterX = W/2 - 150, meterY = 20, meterW = 300, meterH = 24;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(meterX - 4, meterY - 4, meterW + 8, meterH + 8);
    ctx.fillStyle = '#333';
    ctx.fillRect(meterX, meterY, meterW, meterH);
    // Panic fill: green -> yellow -> orange -> brown
    let panicColor;
    if (panicPct < 0.3) panicColor = '#44ff44';
    else if (panicPct < 0.6) panicColor = '#ffcc00';
    else if (panicPct < 0.85) panicColor = '#ff6600';
    else panicColor = '#6a4a1a';
    ctx.fillStyle = panicColor;
    ctx.fillRect(meterX, meterY, meterW * panicPct, meterH);
    // Warning stripes at high panic
    if (panicPct > 0.7) {
      ctx.fillStyle = `rgba(255, 0, 0, ${0.3 + Math.sin(globalTimer*15)*0.3})`;
      ctx.fillRect(meterX, meterY, meterW * panicPct, meterH);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px "Courier New"';
    ctx.textAlign = 'center';
    ctx.fillText('PANIC', W/2, meterY + 17);
    if (panicPct > 0.85) {
      ctx.fillStyle = `rgba(255, 100, 0, ${0.5 + Math.sin(globalTimer*10)*0.3})`;
      ctx.font = 'bold 18px "Courier New"';
      ctx.fillText('⚠ CODE BROWN IMMINENT ⚠', W/2, meterY + 45);
    }

    // Timer
    const t = Math.max(0, Math.ceil(lvl.timer));
    ctx.fillStyle = t < 15 ? '#ff4444' : '#ffcc00';
    ctx.font = 'bold 24px "Courier New"';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`, W - 20, 36);
  };

  return lvl;
}

