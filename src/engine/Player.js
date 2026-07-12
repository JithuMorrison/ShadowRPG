import { Sprite } from './Sprite.js';
import { TS, CHAR_SRC, CHAR_DRAW, PLAYER_KEY } from './constants.js';

// Player moves at this many world-pixels per second
const SPEED     = 120;
const RUN_MULT  = 1.75;

// Frame counts derived from measured sheet widths / 64
// Idle: 256/64=4  Walk: 384/64=6  Run: 384/64=6  Slice: 512/64=8  Hit: 256/64=4  Death: 512/64=8
const FRAMES = { idle: 4, walk: 6, run: 6, slice: 8, hit: 4, death: 8 };

function mkSprite(img, frames, fps, loop = true) {
  if (!img) return null;
  return new Sprite({ img, frames, fps, loop, srcW: CHAR_SRC, srcH: CHAR_SRC, dstW: CHAR_DRAW, dstH: CHAR_DRAW });
}

export class Player {
  constructor(imgs, id = 'local') {
    this.id      = id;
    this.x       = 0;   // world-pixel top-left
    this.y       = 0;
    this.facing  = 'down';
    this.flipX   = false;
    this.moving  = false;
    this.running = false;
    this.attacking   = false;
    this.attackTimer = 0;
    this.hp    = 100;
    this.maxHp = 100;
    this.invincible = 0;
    this.name = id === 'local' ? 'Hero' : `P-${id.slice(0,4)}`;

    this.anims = {
      idle_down:  mkSprite(imgs.PLAYER_IDLE_DOWN,  FRAMES.idle,  4),
      idle_side:  mkSprite(imgs.PLAYER_IDLE_SIDE,  FRAMES.idle,  4),
      idle_up:    mkSprite(imgs.PLAYER_IDLE_UP,    FRAMES.idle,  4),
      walk_down:  mkSprite(imgs.PLAYER_WALK_DOWN,  FRAMES.walk,  8),
      walk_side:  mkSprite(imgs.PLAYER_WALK_SIDE,  FRAMES.walk,  8),
      walk_up:    mkSprite(imgs.PLAYER_WALK_UP,    FRAMES.walk,  8),
      run_down:   mkSprite(imgs.PLAYER_RUN_DOWN,   FRAMES.run,  12),
      run_side:   mkSprite(imgs.PLAYER_RUN_SIDE,   FRAMES.run,  12),
      run_up:     mkSprite(imgs.PLAYER_RUN_UP,     FRAMES.run,  12),
      slice_down: mkSprite(imgs.PLAYER_SLICE_DOWN, FRAMES.slice, 10, false),
      slice_side: mkSprite(imgs.PLAYER_SLICE_SIDE, FRAMES.slice, 10, false),
      slice_up:   mkSprite(imgs.PLAYER_SLICE_UP,   FRAMES.slice, 10, false),
      hit:        mkSprite(imgs.PLAYER_HIT_DOWN,   FRAMES.hit,   8, false),
    };
  }

  // Tile the player's feet are on
  get tileX() { return Math.floor((this.x + TS * 0.5) / TS); }
  get tileY() { return Math.floor((this.y + TS * 0.85) / TS); }

  currentAnim() {
    if (this.attacking) return this.anims[`slice_${this.facing}`] ?? this.anims.slice_down;
    const mode = this.running ? 'run' : (this.moving ? 'walk' : 'idle');
    return this.anims[`${mode}_${this.facing}`] ?? this.anims.idle_down;
  }

  attack() {
    // Allow re-attacking even mid-attack (resets the timer)
    this.attacking   = true;
    this.attackTimer = 0.45;
    const a = this.anims[`slice_${this.facing}`] ?? this.anims.slice_down;
    a?.reset();
  }

  takeDamage(dmg) {
    if (this.invincible > 0) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.invincible = 1.0;
    this.anims.hit?.reset();
  }

  update(dt, keys, world) {
    if (this.invincible > 0) this.invincible -= dt;

    if (this.attacking) {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) this.attacking = false;
    }

    this.running = !!(keys['ShiftLeft'] || keys['ShiftRight']);
    const spd = SPEED * (this.running ? RUN_MULT : 1);

    let dx = 0, dy = 0;
    if (!this.attacking) {
      if (keys['ArrowLeft']  || keys['KeyA']) { dx -= 1; this.facing = 'side'; this.flipX = true; }
      if (keys['ArrowRight'] || keys['KeyD']) { dx += 1; this.facing = 'side'; this.flipX = false; }
      if (keys['ArrowUp']    || keys['KeyW']) { dy -= 1; this.facing = 'up'; }
      if (keys['ArrowDown']  || keys['KeyS']) { dy += 1; this.facing = 'down'; }
    }
    this.moving = dx !== 0 || dy !== 0;

    if (this.moving) {
      const len = Math.sqrt(dx * dx + dy * dy);
      const mx = (dx / len) * spd * dt;
      const my = (dy / len) * spd * dt;

      // Foot hitbox: bottom-center of sprite
      const footY = TS * 0.85;
      const nx = this.x + mx;
      const ny = this.y + my;

      const c0 = Math.floor((nx + TS * 0.25) / TS);
      const c1 = Math.floor((nx + TS * 0.75) / TS);
      const rF = Math.floor((this.y + footY) / TS);
      if (!world.isSolid(c0, rF) && !world.isSolid(c1, rF)) this.x = nx;

      const cM = Math.floor((this.x + TS * 0.5) / TS);
      const r0 = Math.floor((ny + TS * 0.6) / TS);
      const r1 = Math.floor((ny + footY) / TS);
      if (!world.isSolid(cM, r0) && !world.isSolid(cM, r1)) this.y = ny;
    }

    this.currentAnim()?.update(dt);
  }

  draw(ctx, camX, camY) {
    // Integer pixel position — eliminates sub-pixel drift / ghost trails
    const sx = (this.x - camX) | 0;
    const sy = (this.y - camY) | 0;

    ctx.imageSmoothingEnabled = false;

    // Flicker when invincible
    if (this.invincible > 0 && Math.floor(this.invincible * 12) % 2 === 0) return;

    this.currentAnim()?.draw(ctx, sx, sy, this.flipX);

    // Name tag
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText(this.name, sx + TS / 2, sy - 2);
    ctx.fillStyle = this.id === 'local' ? '#ffd700' : '#7ecfff';
    ctx.fillText(this.name, sx + TS / 2, sy - 2);

    // HP bar (local only)
    if (this.id === 'local') {
      ctx.fillStyle = '#111';
      ctx.fillRect(sx, sy - 8, TS, 5);
      ctx.fillStyle = this.hp > 50 ? '#4caf50' : this.hp > 25 ? '#ff9800' : '#f44336';
      ctx.fillRect(sx, sy - 8, (TS * (this.hp / this.maxHp)) | 0, 5);
    }
    ctx.restore();
  }

  serialize() {
    return { id: this.id, x: this.x, y: this.y, facing: this.facing, flipX: this.flipX, moving: this.moving, running: this.running, name: this.name };
  }

  applyRemote(data) {
    // Smooth interpolation toward remote position
    this.x       = data.x;
    this.y       = data.y;
    this.facing  = data.facing;
    this.flipX   = data.flipX;
    this.moving  = data.moving;
    this.running = data.running;
    if (data.name) this.name = data.name;
    this.currentAnim()?.update(0.016);
  }

  savePosition() {
    localStorage.setItem(PLAYER_KEY, JSON.stringify({ x: this.x, y: this.y }));
  }

  loadPosition() {
    try {
      const d = JSON.parse(localStorage.getItem(PLAYER_KEY));
      if (d) { this.x = d.x; this.y = d.y; }
    } catch {}
  }
}
