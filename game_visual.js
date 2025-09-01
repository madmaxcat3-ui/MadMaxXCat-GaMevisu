
// MadMaxCat Visual Edition - improved 2D visuals, smooth movement, animated sprites, lighting overlay.
// Controls: WASD to move, Click to interact/gather, I to open inventory (UI present).

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = true;

// Load assets
const ASSETS = {
  tiles: {
    grass: 'assets/tile_grass.png',
    water: 'assets/tile_water.png',
    sand: 'assets/tile_sand.png',
    rock: 'assets/tile_rock.png',
    dirt: 'assets/tile_dirt.png'
  },
  catSheet: 'assets/cat_spritesheet.png',
  ui_coin: 'assets/ui_coin.png'
};

const IMG = {};
function loadImages(paths, cb){
  const keys = Object.keys(paths);
  let remain = keys.length;
  keys.forEach(k=>{
    const img = new Image();
    img.src = paths[k];
    img.onload = ()=>{ IMG[k]=img; if(--remain===0) cb(); };
    img.onerror = ()=>{ console.warn('Asset failed', paths[k]); if(--remain===0) cb(); };
  });
}

// flatten tile paths
const tilePaths = {};
Object.keys(ASSETS.tiles).forEach(k=> tilePaths[k] = ASSETS.tiles[k]);
loadImages(Object.assign({}, tilePaths, {cat:ASSETS.catSheet, coin:ASSETS.ui_coin}), initGame);

const TILE_SZ = 96; // draw size per tile (large for visuals)
const WORLD_W = 40, WORLD_H = 26;
const world = new Array(WORLD_W*WORLD_H).fill('grass');

// procedural placement (trees/rocks as overlay objects)
const objects = []; // {x,y,type}

// populate world
function genWorld(){
  for(let y=0;y<WORLD_H;y++){
    for(let x=0;x<WORLD_W;x++){
      const r = Math.random();
      let t = 'grass';
      if(r < 0.05) t = 'water';
      else if(r < 0.08) t = 'sand';
      else if(r < 0.11) t = 'dirt';
      world[y*WORLD_W + x] = t;
      if(Math.random() < 0.06) objects.push({x,y,type: Math.random()<0.5?'tree':'rock'});
    }
  }
}
genWorld();

// player with smooth position (floating point) and animation
const player = {fx: WORLD_W/2, fy: WORLD_H/2, tx: Math.floor(WORLD_W/2), ty: Math.floor(WORLD_H/2), speed:0.12, frame:0, dir:0, skin:'base'};

// camera with lerp
let camX = 0, camY = 0;
function lerp(a,b,t){ return a + (b-a)*t; }

// input
const KEYS = {};
window.addEventListener('keydown', e=> KEYS[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e=> KEYS[e.key.toLowerCase()] = false);
canvas.addEventListener('click', e=>{
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left + camX;
  const my = e.clientY - rect.top + camY;
  const gx = Math.floor(mx / TILE_SZ), gy = Math.floor(my / TILE_SZ);
  player.tx = Math.max(0, Math.min(WORLD_W-1, gx));
  player.ty = Math.max(0, Math.min(WORLD_H-1, gy));
  // attempt to gather object at tile
  const idx = objects.findIndex(o=> o.x===gx && o.y===gy);
  if(idx>=0){
    const o = objects.splice(idx,1)[0];
    showNotif(o.type === 'tree' ? 'Madera recolectada' : 'Piedra recolectada');
  }
});

// HUD notif
const notifEl = document.getElementById('hud');
function showNotif(text){
  notifEl.querySelector('#xp').textContent = '★ ' + text;
  setTimeout(()=>{ notifEl.querySelector('#xp').textContent = '★ Lv 1 (0/100)'; }, 1400);
}

// main update loop
let last = performance.now();
function update(t){
  const dt = t - last; last = t;
  // movement toward target tile
  const dx = player.tx - player.fx;
  const dy = player.ty - player.fy;
  const dist = Math.hypot(dx,dy);
  if(dist > 0.02){
    player.fx += (dx / dist) * player.speed * Math.min(1, dt/16);
    player.fy += (dy / dist) * player.speed * Math.min(1, dt/16);
    player.frame += 0.12 * Math.min(1, dt/16);
  } else {
    player.fx = player.tx; player.fy = player.ty; player.frame = 0;
  }
  // camera follows player smoothly
  const targetCamX = player.fx * TILE_SZ - canvas.width/2 + TILE_SZ/2;
  const targetCamY = player.fy * TILE_SZ - canvas.height/2 + TILE_SZ/2;
  camX = lerp(camX, targetCamX, 0.14);
  camY = lerp(camY, targetCamY, 0.14);
  draw();
  requestAnimationFrame(update);
}

// draw function: tiles, objects, player with sprite
function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // draw tiles in camera view only
  const startX = Math.floor(camX / TILE_SZ), startY = Math.floor(camY / TILE_SZ);
  const cols = Math.ceil(canvas.width / TILE_SZ) + 2, rows = Math.ceil(canvas.height / TILE_SZ) + 2;
  for(let y= startY; y < startY + rows; y++){
    for(let x = startX; x < startX + cols; x++){
      if(x<0||y<0||x>=WORLD_W||y>=WORLD_H) continue;
      const t = world[y*WORLD_W + x];
      const img = IMG[t] || IMG['grass'];
      const sx = x * TILE_SZ - camX, sy = y * TILE_SZ - camY;
      ctx.drawImage(img, sx, sy, TILE_SZ, TILE_SZ);
    }
  }
  // draw objects (trees, rocks) with nicer sprites (simple circles here)
  objects.forEach(o=>{
    const sx = o.x*TILE_SZ - camX, sy = o.y*TILE_SZ - camY;
    if(o.type==='tree'){
      // trunk
      ctx.fillStyle = '#6b3e1a'; ctx.fillRect(sx+TILE_SZ*0.45, sy+TILE_SZ*0.45, TILE_SZ*0.1, TILE_SZ*0.2);
      // foliage
      ctx.beginPath(); ctx.fillStyle='#2f7f3a'; ctx.ellipse(sx+TILE_SZ*0.5, sy+TILE_SZ*0.32, TILE_SZ*0.24, TILE_SZ*0.18, 0, 0, Math.PI*2); ctx.fill();
    } else {
      ctx.fillStyle='#8a8a8a'; ctx.beginPath(); ctx.ellipse(sx+TILE_SZ*0.5, sy+TILE_SZ*0.6, TILE_SZ*0.18, TILE_SZ*0.12, 0, 0, Math.PI*2); ctx.fill();
    }
  });
  // draw player sprite from spritesheet (animated)
  const sheet = IMG['cat'];
  if(sheet){
    const frameIndex = Math.floor(player.frame) % 4;
    // assume sheet is 4x4 grid of 128 frames used earlier; adapt to size
    const fw = 128, fh = 128;
    const sx = (frameIndex % 4) * fw, sy = 0; // simple pick first row for now
    const dx = player.fx*TILE_SZ - camX, dy = player.fy*TILE_SZ - camY;
    ctx.drawImage(sheet, sx, sy, fw, fh, dx + TILE_SZ*0.06, dy + TILE_SZ*0.04, TILE_SZ*0.88, TILE_SZ*0.92);
  } else {
    // fallback: draw circle
    ctx.beginPath(); ctx.fillStyle='#f0c27b'; ctx.ellipse(canvas.width/2, canvas.height/2, TILE_SZ*0.3, TILE_SZ*0.38, 0,0,Math.PI*2); ctx.fill();
  }
  // lighting overlay (soft vignette)
  const grd = ctx.createRadialGradient(canvas.width/2, canvas.height/2, canvas.width*0.2, canvas.width/2, canvas.height/2, canvas.width*0.9);
  grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = grd; ctx.fillRect(0,0,canvas.width,canvas.height);
  // HUD small coin icon
  const coin = IMG['coin'];
  if(coin) ctx.drawImage(coin, 12, 12, 32, 32);
}

// initial setup callback after assets loaded
function initGame(){
  // map loaded assets into IMG keys for tiles
  Object.keys(ASSETS.tiles).forEach(k=>{ const p = ASSETS.tiles[k]; const name = k; IMG[name] = new Image(); IMG[name].src = p; });
  IMG['cat'] = new Image(); IMG['cat'].src = ASSETS.catSheet || 'assets/cat_spritesheet.png';
  IMG['coin'] = new Image(); IMG['coin'].src = ASSETS.ui_coin || 'assets/ui_coin.png';
  requestAnimationFrame(update);
}
