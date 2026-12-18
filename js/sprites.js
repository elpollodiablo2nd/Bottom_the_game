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

// ---------- Richie sprites ----------
// Tall, thin, dark hair, suit vest, permanent sneer
const RICHIE_IDLE = `
..hhhh...
.hhhhhh..
.hsssh...
.hsese...
..sss....
..bbb....
.bwwwwb..
bwwwwwwb.
bw WW wb.
.bwwwwb..
..bbbb...
..b..b...
..b..b...
..l..l...
.ll..ll..
`;
const RICHIE_RUN1 = `
..hhhh...
.hhhhhh..
.hsssh...
.hsese...
..sss....
..bbb....
.bwwwwb..
bwwwwwwb.
bw WW wb.
.bwwwwb..
..bbbb...
..b..b...
.b...b...
ll...ll..
`;
const RICHIE_RUN2 = `
..hhhh...
.hhhhhh..
.hsssh...
.hsese...
..sss....
..bbb....
.bwwwwb..
bwwwwwwb.
bw WW wb.
.bwwwwb..
..bbbb...
..b..b...
..b..b...
..ll.ll..
..l...l..
`;
const RICHIE_JUMP = `
..hhhh...
.hhhhhh..
.hsssh...
.hsese...
..sss....
..bbb....
.bwwwwb..
bwwwwwwb.
bw WW wb.
.bwwwwb..
..bbbb...
.b....b..
ll....ll.
`;

// ---------- Eddie sprites ----------
// Shorter, scruffy, side hair, dirty vest
const EDDIE_IDLE = `
...hh...
..hhhh..
..ssss..
.seses..
..sss...
..bbb...
.bvvvvb.
bvvvvvvb
bv VV vb
.bvvvvb.
..bbbb..
..b..b..
..b..b..
.ll..ll.
`;
const EDDIE_RUN1 = `
...hh...
..hhhh..
..ssss..
.seses..
..sss...
..bbb...
.bvvvvb.
bvvvvvvb
bv VV vb
.bvvvvb.
..bbbb..
..b..b..
.b....b.
ll....ll
`;
const EDDIE_RUN2 = `
...hh...
..hhhh..
..ssss..
.seses..
..sss...
..bbb...
.bvvvvb.
bvvvvvvb
bv VV vb
.bvvvvb.
..bbbb..
..b..b..
..b..b..
..ll.ll.
..l...l.
`;
const EDDIE_JUMP = `
...hh...
..hhhh..
..ssss..
.seses..
..sss...
..bbb...
.bvvvvb.
bvvvvvvb
bv VV vb
.bvvvvb.
..bbbb..
.b....b.
ll....ll
`;

// ---------- Palettes ----------
const RICHIE_PAL = {
  h:'#2a1a0a', s:'#e8b88a', e:'#000000',
  b:'#1a1a2e', w:'#c0c0d0', W:'#8a0a0a', l:'#1a1a2e',
};
const EDDIE_PAL = {
  h:'#5a3a1a', s:'#d8a878', e:'#000000',
  b:'#3a2a1a', v:'#6a5a3a', V:'#4a3a2a', l:'#3a2a1a',
};
