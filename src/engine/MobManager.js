/**
 * MobManager — all mob AI runs client-side, synced to server every 2s.
 *
 * Sprite dimensions (measured):
 *   Idle:  128×32 → 4 frames @ 32×32
 *   Run:   384×64 → 6 frames @ 64×64
 *   Death: varies per mob type (see MOB_SPRITES)
 *
 * Evolution: Mobs gain XP when they deal damage. Once they reach an
 * evolution threshold, they transform into a stronger variant.
 * All computed client-side, synced to server via mob_update.
 */

import { Sprite } from './Sprite.js';
import { TS } from './constants.js';

// Per-mob sprite config: { idle, run, death }
// Each entry: { srcW, srcH, frames }
const MOB_SPRITES = {
  orc:          { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:64,h:64,f:6}  },
  orc_rogue:    { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:64,h:64,f:6}  },
  orc_shaman:   { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:64,h:64,f:7}  },
  orc_warrior:  { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:80,h:80,f:7}  },
  skeleton:     { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:64,h:64,f:12} },
  skel_mage:    { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:64,h:64,f:6}  },
  skel_rogue:   { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:32,h:32,f:12} },
  skel_warrior: { idle: {w:32,h:32,f:4}, run: {w:64,h:64,f:6}, die: {w:48,h:48,f:8}  },
};

// Mob image keys in the loaded imgs object
const MOB_IMG_KEYS = {
  orc:          { idle:'ORC_IDLE',          run:'ORC_RUN',          die:'ORC_DEATH'         },
  orc_rogue:    { idle:'ORC_ROGUE_IDLE',    run:'ORC_ROGUE_RUN',    die:'ORC_ROGUE_DEATH'   },
  orc_shaman:   { idle:'ORC_SHAMAN_IDLE',   run:'ORC_SHAMAN_RUN',   die:'ORC_SHAMAN_DEATH'  },
  orc_warrior:  { idle:'ORC_WARRIOR_IDLE',  run:'ORC_WARRIOR_RUN',  die:'ORC_WARRIOR_DEATH' },
  skeleton:     { idle:'SKEL_IDLE',         run:'SKEL_RUN',         die:'SKEL_DEATH'        },
  skel_mage:    { idle:'SKEL_MAGE_IDLE',    run:'SKEL_MAGE_RUN',    die:'SKEL_MAGE_DEATH'   },
  skel_rogue:   { idle:'SKEL_ROGUE_IDLE',   run:'SKEL_ROGUE_RUN',   die:'SKEL_ROGUE_DEATH'  },
  skel_warrior: { idle:'SKEL_WARRIOR_IDLE', run:'SKEL_WARRIOR_RUN', die:'SKEL_WARRIOR_DEATH'},
};

const MOB_DEFS = {
  orc:          { hp:40,  speed:45, damage:10, aggroRange:160, hostile:true,  xpReward:15, label:'Orc'          },
  orc_rogue:    { hp:30,  speed:65, damage:12, aggroRange:180, hostile:true,  xpReward:20, label:'Orc Rogue'    },
  orc_shaman:   { hp:35,  speed:40, damage:15, aggroRange:200, hostile:true,  xpReward:25, label:'Orc Shaman'   },
  orc_warrior:  { hp:60,  speed:35, damage:18, aggroRange:150, hostile:true,  xpReward:30, label:'Orc Warrior'  },
  skeleton:     { hp:25,  speed:55, damage:8,  aggroRange:140, hostile:true,  xpReward:12, label:'Skeleton'     },
  skel_mage:    { hp:20,  speed:45, damage:20, aggroRange:220, hostile:true,  xpReward:28, label:'Skel Mage'    },
  skel_rogue:   { hp:22,  speed:70, damage:14, aggroRange:160, hostile:true,  xpReward:22, label:'Skel Rogue'   },
  skel_warrior: { hp:45,  speed:40, damage:16, aggroRange:140, hostile:true,  xpReward:26, label:'Skel Warrior' },
};

// Evolution paths: base type → { xpThreshold, evolvesTo }
const EVOLUTION_MAP = {
  orc:      { xpThreshold: 30, evolvesTo: ['orc_rogue', 'orc_shaman', 'orc_warrior'] },
  skeleton: { xpThreshold: 25, evolvesTo: ['skel_mage', 'skel_rogue', 'skel_warrior'] },
  orc_rogue:   { xpThreshold: 60, evolvesTo: ['orc_warrior'] },
  orc_shaman:  { xpThreshold: 60, evolvesTo: ['orc_warrior'] },
  skel_mage:   { xpThreshold: 55, evolvesTo: ['skel_warrior'] },
  skel_rogue:  { xpThreshold: 55, evolvesTo: ['skel_warrior'] },
};

let _uid = 1;
function newId() { return `mob_${Date.now()}_${_uid++}`; }

function mkSprite(img, cfg, fps, loop = true) {
  if (!img || !cfg) return null;
  return new Sprite({ img, frames: cfg.f, fps, loop, srcW: cfg.w, srcH: cfg.h, dstW: TS, dstH: TS });
}

export class Mob {
  constructor(type, x, y, imgs, id = null) {
    this.id   = id || newId();
    this.type = type;
    this.x    = x;
    this.y    = y;
    this.imgs = imgs; // keep ref for evolution sprite rebuild
    this.def  = MOB_DEFS[type] || MOB_DEFS.orc;
    this.hp   = this.def.hp;
    this.maxHp = this.def.hp;
    this.alive = true;
    this.dying = false;
    this.facingLeft = false;
    this._moving = false;
    this._wander = { timer: Math.random() * 2, dx: 0, dy: 0 };
    this._attackCooldown = 0;
    this._deathTimer = 0;

    // Evolution
    this.evoXP = 0;
    this.evoLevel = 0; // 0 = base, 1 = evolved once, 2 = max

    this._buildSprites(type, imgs);
  }

  _buildSprites(type, imgs) {
    const cfg  = MOB_SPRITES[type] || MOB_SPRITES.orc;
    const keys = MOB_IMG_KEYS[type] || MOB_IMG_KEYS.orc;
    this.sprites = {
      idle: mkSprite(imgs[keys.idle], cfg.idle, 6),
      run:  mkSprite(imgs[keys.run],  cfg.run,  10),
      die:  mkSprite(imgs[keys.die],  cfg.die,  8, false),
    };
  }

  /** Called when this mob deals damage — gains evolution XP */
  gainEvoXP(amount) {
    if (this.dying || !this.alive) return;
    this.evoXP += amount;
    const evo = EVOLUTION_MAP[this.type];
    if (!evo) return; // already at max evolution
    if (this.evoXP >= evo.xpThreshold) {
      this._evolve(evo);
    }
  }

  _evolve(evo) {
    const newType = evo.evolvesTo[Math.floor(Math.random() * evo.evolvesTo.length)];
    const newDef = MOB_DEFS[newType];
    if (!newDef) return;

    // Remember HP percentage to scale it
    const hpPercent = this.hp / this.maxHp;

    this.type = newType;
    this.def  = newDef;
    this.maxHp = newDef.hp;
    this.hp    = Math.ceil(newDef.hp * hpPercent);
    this.evoXP = 0;
    this.evoLevel++;

    // Rebuild sprites for the new type
    this._buildSprites(newType, this.imgs);
  }

  update(dt, playerX, playerY, world) {
    if (!this.alive) return;
    if (this.dying) {
      this._deathTimer += dt;
      this.sprites.die?.update(dt);
      if (this._deathTimer > 1.5) this.alive = false;
      return;
    }
    if (this._attackCooldown > 0) this._attackCooldown -= dt;
    if (this._hitCooldown > 0) this._hitCooldown -= dt;

    const pdx  = playerX - this.x;
    const pdy  = playerY - this.y;
    const dist = Math.sqrt(pdx * pdx + pdy * pdy);
    let moving = false;

    if (this.def.hostile && dist < this.def.aggroRange && dist > 4) {
      const nx = this.x + (pdx / dist) * this.def.speed * dt;
      const ny = this.y + (pdy / dist) * this.def.speed * dt;
      const col = Math.floor((nx + TS * 0.5) / TS);
      const row = Math.floor((ny + TS * 0.8) / TS);
      if (!world.isSolid(col, row)) { this.x = nx; this.y = ny; }
      this.facingLeft = pdx < 0;
      moving = true;
    } else {
      this._wander.timer -= dt;
      if (this._wander.timer <= 0) {
        this._wander.timer = 1.5 + Math.random() * 2.5;
        const a = Math.random() * Math.PI * 2;
        this._wander.dx = Math.cos(a);
        this._wander.dy = Math.sin(a);
      }
      const spd = this.def.speed * 0.25;
      const nx = this.x + this._wander.dx * spd * dt;
      const ny = this.y + this._wander.dy * spd * dt;
      const col = Math.floor((nx + TS * 0.5) / TS);
      const row = Math.floor((ny + TS * 0.8) / TS);
      if (!world.isSolid(col, row)) { this.x = nx; this.y = ny; moving = true; }
    }

    this._moving = moving;
    const spr = moving ? this.sprites.run : this.sprites.idle;
    spr?.update(dt);
  }

  takeDamage(dmg) {
    if (!this.alive || this.dying) return;
    this.hp -= dmg;
    if (this.hp <= 0) { this.hp = 0; this.dying = true; this.sprites.die?.reset(); }
  }

  draw(ctx, camX, camY) {
    if (!this.alive) return;
    const sx = (this.x - camX) | 0;
    const sy = (this.y - camY) | 0;

    const spr = this.dying ? this.sprites.die
      : (this._moving ? this.sprites.run : this.sprites.idle);
    spr?.draw(ctx, sx, sy, this.facingLeft);

    if (!this.dying) {
      // HP bar
      ctx.fillStyle = '#111';
      ctx.fillRect(sx, sy - 6, TS, 4);
      ctx.fillStyle = '#e53935';
      ctx.fillRect(sx, sy - 6, (TS * this.hp / this.maxHp) | 0, 4);

      // Evolution indicator
      if (this.evoLevel > 0) {
        ctx.save();
        ctx.font = '7px monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f9a825';
        ctx.fillText('★'.repeat(Math.min(this.evoLevel, 3)), sx + TS, sy - 8);
        ctx.restore();
      }

      // Evolution XP bar (small, under HP)
      const evo = EVOLUTION_MAP[this.type];
      if (evo && this.evoXP > 0) {
        ctx.fillStyle = '#333';
        ctx.fillRect(sx, sy - 2, TS, 2);
        ctx.fillStyle = '#f9a825';
        ctx.fillRect(sx, sy - 2, (TS * this.evoXP / evo.xpThreshold) | 0, 2);
      }

      // Label
      ctx.save();
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcc02';
      ctx.fillText(this.def.label, sx + TS / 2, sy - 10);
      ctx.restore();
    }
  }

  get bounds() { return { x: this.x + 4, y: this.y + 4, w: TS - 8, h: TS - 8 }; }

  serialize() {
    return {
      id: this.id, type: this.type, x: this.x, y: this.y,
      hp: this.hp, alive: this.alive, dying: this.dying,
      evoXP: this.evoXP, evoLevel: this.evoLevel,
    };
  }
}

export class MobManager {
  constructor(imgs) {
    this.imgs  = imgs;
    this.mobs  = new Map();
    this._syncTimer = 0;
    this._onSync = null;
  }

  onSync(fn) { this._onSync = fn; }

  spawn(type, x, y, id = null) {
    const mob = new Mob(type, x, y, this.imgs, id);
    this.mobs.set(mob.id, mob);
    return mob;
  }

  applyServerState(mobsObj) {
    const serverIds = new Set(Object.keys(mobsObj));
    for (const [id, data] of Object.entries(mobsObj)) {
      if (!this.mobs.has(id)) {
        const mob = this.spawn(data.type, data.x, data.y, id);
        mob.hp = data.hp; mob.alive = data.alive; mob.dying = data.dying;
        if (data.evoXP !== undefined) mob.evoXP = data.evoXP;
        if (data.evoLevel !== undefined) mob.evoLevel = data.evoLevel;
      } else {
        const mob = this.mobs.get(id);
        const dx = data.x - mob.x, dy = data.y - mob.y;
        if (dx*dx + dy*dy > TS*TS*9) { mob.x = data.x; mob.y = data.y; }
        if (!mob.dying && data.dying) { mob.dying = true; mob.sprites.die?.reset(); }
        if (!data.alive) mob.alive = false;
        // If server says mob evolved, update it
        if (data.type !== mob.type) {
          mob.type = data.type;
          mob.def = MOB_DEFS[data.type] || MOB_DEFS.orc;
          mob.maxHp = mob.def.hp;
          mob._buildSprites(data.type, mob.imgs);
        }
      }
    }
    // Remove mobs not in server state
    for (const id of this.mobs.keys()) {
      if (!serverIds.has(id)) this.mobs.delete(id);
    }
  }

  update(dt, playerX, playerY, world) {
    for (const mob of this.mobs.values()) mob.update(dt, playerX, playerY, world);
    for (const [id, mob] of this.mobs) { if (!mob.alive) this.mobs.delete(id); }

    this._syncTimer += dt;
    if (this._syncTimer > 2) {
      this._syncTimer = 0;
      this._onSync?.([...this.mobs.values()].map(m => m.serialize()));
    }
  }

  draw(ctx, camX, camY) {
    for (const mob of this.mobs.values()) mob.draw(ctx, camX, camY);
  }

  getInRange(rect) {
    return [...this.mobs.values()].filter(m => {
      if (!m.alive || m.dying) return false;
      const b = m.bounds;
      return b.x < rect.x+rect.w && b.x+b.w > rect.x && b.y < rect.y+rect.h && b.y+b.h > rect.y;
    });
  }
}
