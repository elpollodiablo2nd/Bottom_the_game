"use strict";
// ============================================================
// SPRITES - Pixel art definitions and drawing
// ============================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const W = canvas.width;
const H = canvas.height;

// ---------- Utility ----------
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const lerp = (a,b,t) => a + (b-a)*t;
const rand = (a,b) => a + Math.random()*(b-a);
const randi = (a,b) => Math.floor(rand(a,b+1));
const choice = arr => arr[Math.floor(Math.random()*arr.length)];
function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function rect(x,y,w,h,color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); }

// Draw a pixel-art character from a string map
function drawSprite(map, x, y, scale, flip, palette) {
  const rows = map.split('\n');
  const h = rows.length;
  const w = Math.max(...rows.map(r=>r.length));
  ctx.save();
  if (flip) {
    ctx.translate(Math.round(x)+w*scale, Math.round(y));
    ctx.scale(-1,1);
  } else {
    ctx.translate(Math.round(x), Math.round(y));
  }
  for (let r=0; r<h; r++) {
    const row = rows[r];
    for (let c=0; c<row.length; c++) {
      const ch = row[c];
      if (ch===' '||ch==='.') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(c*scale, r*scale, scale, scale);
    }
  }
  ctx.restore();
}

// ============================================================
// RICHIE — tall, dark quiff, arched eyebrows, permanent sneer,
// sharp suit, white shirt, dark red tie
// ALL FRAMES: 14 wide × 25 tall
// ============================================================
// h/H=hair, s/S=skin, e=eye white, p=pupil, b=eyebrow,
// n=nose, m=mouth, j/J=jacket, w=shirt, t/T=tie, l=trousers, o=shoes, d=detail
const RICHIE_HEAD = `
....hhhhhh....
...hhhhhhhh...
..hhHhhhhhhh..
..hhhhhhhhhh..
..hssssssssh..
..hsbbssbbsh..
..hsepssepsh..
..hsssnsssSh..
...sssnnsss...
...smssssms...
....ssssss....
.....ssss.....
`;
const RICHIE_TORSO = `
....jjwwjj....
...jjjwwjjj...
..jjwjwwjwdj..
..jjwjttjwjj..
..jjwjttjwjj..
..jjwjttjwjj..
...jwjttjwj...
...jjjjjjjj...
`;
const RICHIE_LEGS_IDLE = `
....ll..ll....
....ll..ll....
....ll..ll....
....oo..oo....
...ooo..ooo...
`;
const RICHIE_LEGS_RUN1 = `
....ll..ll....
...ll....ll...
..ll......ll..
..oo......oo..
.ooo......ooo.
`;
const RICHIE_LEGS_RUN2 = `
....ll..ll....
....ll..ll....
.....l..l.....
.....o..o.....
....oo..oo....
`;
const RICHIE_LEGS_JUMP = `
...ll....ll...
..ll......ll..
..ll......ll..
..oo......oo..
.ooo......ooo.
`;

// Compose sprite parts, stripping leading/trailing newlines to avoid empty rows
const compose = (...parts) => parts.map(p => p.replace(/^\n+|\n+$/g, '')).join('\n');

const RICHIE_IDLE = compose(RICHIE_HEAD, RICHIE_TORSO, RICHIE_LEGS_IDLE);
const RICHIE_RUN1 = compose(RICHIE_HEAD, RICHIE_TORSO, RICHIE_LEGS_RUN1);
const RICHIE_RUN2 = compose(RICHIE_HEAD, RICHIE_TORSO, RICHIE_LEGS_RUN2);
const RICHIE_JUMP = compose(RICHIE_HEAD, RICHIE_TORSO, RICHIE_LEGS_JUMP);

// ============================================================
// EDDIE — shorter, scruffy side-tuft hair, stubble, big nose,
// dirty tan vest over shirt, baggy trousers
// ALL FRAMES: 13 wide × 21 tall
// ============================================================
// h=hair, s/S=skin/stubble, e=eye, p=pupil, n/N=nose, m=mouth,
// v/V=vest, w=shirt, b=trousers, o=shoes
const EDDIE_HEAD = `
...h.....h...
..hh.....hh..
..hhhhhhhhh..
..hsssssssh..
..hsesssesh..
..hssnnnssh..
..hsNnnnNsh..
...snnnnns...
...sSmmmSs...
....sssss....
`;
const EDDIE_TORSO = `
....vvvvv....
...vwwwwwv...
..vvwwwwwvv..
..vvwVVVwvv..
..vvwwwwwvv..
...vvvvvvv...
`;
const EDDIE_LEGS_IDLE = `
....bb.bb....
....bb.bb....
....bb.bb....
....oo.oo....
...ooo.ooo...
`;
const EDDIE_LEGS_RUN1 = `
....bb.bb....
...bb...bb...
..bb.....bb..
..oo.....oo..
.ooo.....ooo.
`;
const EDDIE_LEGS_RUN2 = `
....bb.bb....
....bb.bb....
.....b.b.....
.....o.o.....
....oo.oo....
`;
const EDDIE_LEGS_JUMP = `
...bb...bb...
..bb.....bb..
..bb.....bb..
..oo.....oo..
.ooo.....ooo.
`;

const EDDIE_IDLE = compose(EDDIE_HEAD, EDDIE_TORSO, EDDIE_LEGS_IDLE);
const EDDIE_RUN1 = compose(EDDIE_HEAD, EDDIE_TORSO, EDDIE_LEGS_RUN1);
const EDDIE_RUN2 = compose(EDDIE_HEAD, EDDIE_TORSO, EDDIE_LEGS_RUN2);
const EDDIE_JUMP = compose(EDDIE_HEAD, EDDIE_TORSO, EDDIE_LEGS_JUMP);

// ============================================================
// PALETTES
// ============================================================
const RICHIE_PAL = {
  h:'#1a0f08', H:'#3a2a1a',           // dark quiff + highlight
  s:'#e8b88a', S:'#c89868',           // skin + shadow
  e:'#ffffff', p:'#1a0a0a',           // eye white + pupil
  b:'#1a0f08',                         // heavy dark eyebrows
  n:'#c89868', m:'#8a4a3a',           // nose shadow + sneer mouth
  j:'#1a1a2e', J:'#2a2a4e',           // dark navy suit
  w:'#e8e8f0',                         // white shirt
  t:'#8a0a0a', T:'#aa1a1a',           // dark red tie
  l:'#1a1a2e', o:'#0a0a0a',           // trousers + shoes
  d:'#2a2a4e',                         // pocket/lapel detail
};
const EDDIE_PAL = {
  h:'#5a3a1a',                         // scruffy brown hair
  s:'#d8a878', S:'#b88858',           // ruddy skin + stubble shadow
  e:'#ffffff', p:'#1a0a0a',
  n:'#c89868', N:'#e8c8a8',           // big nose + highlight
  m:'#6a3a2a',                         // mouth
  v:'#6a5a3a', V:'#4a3a2a',           // dirty tan vest
  w:'#b8b8a8',                         // off-white shirt
  b:'#3a2a1a', o:'#1a0f08',           // baggy trousers + shoes
};

// ============================================================
// RED DEVIL RICHIE (Halloween) — same build, red palette
// ALL FRAMES: 15 wide × 25 tall (extra col for horns/tail)
// ============================================================
const DEVIL_HEAD = `
..H.........H..
..HH.......HH..
..Hrh.....hrH..
...rrrrrrrr....
...rssssssr....
...rsbbssbsr...
...rsepssepsr..
...rsssnsssr...
....ssnnsss....
....smsssms....
.....sssss.....
......sss......
`;
const DEVIL_TORSO = `
....rrwwrr.....
...rrrwwrrr....
..rrrwttwrrr..t
..rrrwttwrrr..t
..rrrwttwrrr..t
..rrrwttwrrr..t
...rrwttwrr...t
...rrrrrrr.....
`;
const DEVIL_LEGS_IDLE = `
....rr..rr.....
....rr..rr.....
....rr..rr.....
....pp..pp.....
...ppp..ppp....
`;
const DEVIL_LEGS_RUN1 = `
....rr..rr.....
...rr....rr....
..rr......rr...
..pp......pp...
.ppp......ppp..
`;
const DEVIL_LEGS_RUN2 = `
....rr..rr.....
....rr..rr.....
.....r..r......
.....p..p......
....pp..pp.....
`;
const DEVIL_LEGS_JUMP = `
...rr....rr....
..rr......rr...
..rr......rr...
..pp......pp...
.ppp......ppp..
`;

const DEVIL_IDLE = compose(DEVIL_HEAD, DEVIL_TORSO, DEVIL_LEGS_IDLE);
const DEVIL_RUN1 = compose(DEVIL_HEAD, DEVIL_TORSO, DEVIL_LEGS_RUN1);
const DEVIL_RUN2 = compose(DEVIL_HEAD, DEVIL_TORSO, DEVIL_LEGS_RUN2);
const DEVIL_JUMP = compose(DEVIL_HEAD, DEVIL_TORSO, DEVIL_LEGS_JUMP);

const DEVIL_PAL = {
  H:'#ffcc00',  // yellow horns
  h:'#880000',  // horn base / dark red
  r:'#cc1111',  // red costume
  R:'#880000',  // dark red trim
  s:'#ff4444',  // red skin
  S:'#cc2222',  // red skin shadow
  e:'#ffff00',  // yellow eyes
  p:'#000000',  // pupils
  b:'#880000',  // eyebrows
  n:'#cc2222',  // nose
  m:'#660000',  // mouth
  w:'#ff8888',  // shirt (pinkish)
  t:'#ffcc00',  // tie (yellow)
  T:'#ffdd33',
};

// ============================================================
// Sprite render scale and draw offsets
// ============================================================
// Richie: 14w × 25h @4x = 56×100px visual, entity 32×56
const SPRITE_SCALE = 4;
const RICHIE_DRAW_OFFSET_X = -12;
const RICHIE_DRAW_OFFSET_Y = -48;
// Eddie: 13w × 21h @4x = 52×84px visual, entity 28×48
const EDDIE_DRAW_OFFSET_X = -12;
const EDDIE_DRAW_OFFSET_Y = -40;
// Devil: 15w × 25h @4x = 60×100px visual, entity 32×56
const DEVIL_DRAW_OFFSET_X = -14;
const DEVIL_DRAW_OFFSET_Y = -48;
