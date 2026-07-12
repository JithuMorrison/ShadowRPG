import { loadAll } from './assets.js';
import * as A from './assets.js';
import { TS, updateCanvasSize } from './constants.js';
import { WorldStore, tileToChunk, CHUNK_SIZE } from './WorldStore.js';
import { Camera } from './Camera.js';
import { Player } from './Player.js';
import { TileRenderer } from './TileRenderer.js';
import { BuildBar } from './BuildBar.js';
import { Multiplayer } from './Multiplayer.js';
import { MobManager } from './MobManager.js';
import { PlayerState, ITEM_DEFS, SHOP_CATALOG, SKILL_DEFS_BUILTIN } from './PlayerState.js';

function makeId() {
  let id = localStorage.getItem('rpg_player_id');
  if (!id) { id = Math.random().toString(36).slice(2, 12); localStorage.setItem('rpg_player_id', id); }
  return id;
}

// How many chunks around the player to keep loaded
const LOAD_RADIUS  = 3;  // request chunks within this radius
const EVICT_RADIUS = 5;  // evict chunks beyond this radius

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    this.keys          = {};
    this.imgs          = {};
    this.world         = null;
    this.camera        = new Camera();
    this.player        = null;
    this.ps            = new PlayerState();  // stats/inventory/skills
    this.remotePlayers = new Map();
    this.tileRenderer  = null;
    this.buildBar      = null;
    this.mp            = null;
    this.mobs          = null;
    this.allSkills     = [...SKILL_DEFS_BUILTIN];
    this.running       = false;
    this.lastTime      = 0;
    this._mpTimer      = 0;
    this._chunkTimer   = 0;
    this._regenTimer   = 0;
    this._growthTimer  = 0;
    this._localId      = makeId();
    this._placing      = false;
    this._mouseX       = canvas.width / 2;
    this._mouseY       = canvas.height / 2;
    this._lastChunkCX  = null;
    this._lastChunkCY  = null;
    this._landData     = {};

    // Callbacks set by App.jsx
    this.onPlayerStateChange = null;
    this.onSkillsUpdate      = null;
    this.onBuildToggle       = null;

    this._bindInput();
    this._bindResize();
  }

  _bindResize() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width  = w;
      this.canvas.height = h;
      this.ctx.imageSmoothingEnabled = false;
      updateCanvasSize(w, h);
    };
    window.addEventListener('resize', this._onResize);
    this._onResize();
  }

  _bindInput() {
    // Clear all keys on any focus loss — prevents stuck movement
    const clearKeys = () => { this.keys = {}; };
    window.addEventListener('blur',             clearKeys);
    window.addEventListener('visibilitychange', () => { if (document.hidden) clearKeys(); });

    window.addEventListener('keydown', e => {
      // Ignore browser-repeated keydown events (key held)
      if (e.repeat) return;
      this.keys[e.code] = true;
      if ((e.code === 'Space' || e.code === 'KeyZ') && !this.buildBar?.open) {
        this.player?.attack();
      }
      if (e.code === 'KeyB') {
        this.buildBar?.toggle();
        this.onBuildToggle?.(this.buildBar?.open);
      }
      if (e.code === 'KeyL') this._showLand = !this._showLand;
      if (e.code === 'KeyF' && this.player) {
        this.buyLand(this.player.tileX, this.player.tileY);
      }
      if (e.code === 'KeyM' && this.player) {
        if (this.ps.equippedSeed) {
          const seedItem = this.ps.inventory.find(i => i.itemId === this.ps.equippedSeed);
          if (seedItem) {
            this._plantItem(seedItem);
          } else {
            this.ps.equippedSeed = null;
            this._showNotification(`You are out of ${ITEM_DEFS[this.ps.equippedSeed]?.name || 'seeds'}!`, 'error');
            this.onPlayerStateChange?.(this.ps);
          }
        } else {
          this._showNotification('Equip a seed/sapling in inventory first!', 'error');
        }
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    this.canvas.addEventListener('mousedown', e => {
      if (!this.buildBar?.open) return;
      this._placing = true;
      this._tryPlace(e);
    });
    this.canvas.addEventListener('mousemove', e => {
      const r = this.canvas.getBoundingClientRect();
      this._mouseX = (e.clientX - r.left) * (this.canvas.width  / r.width);
      this._mouseY = (e.clientY - r.top)  * (this.canvas.height / r.height);
      if (this._placing) this._tryPlace(e);
    });
    this.canvas.addEventListener('mouseup',    () => { this._placing = false; });
    this.canvas.addEventListener('mouseleave', () => { this._placing = false; });
  }

  _tryPlace(e) {
    if (!this.buildBar?.open) return;
    const r  = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (this.canvas.width  / r.width);
    const my = (e.clientY - r.top)  * (this.canvas.height / r.height);
    if (this.buildBar._animH > 4 && my > this.canvas.height - this.buildBar._animH) return;

    const { wx, wy } = this.camera.toWorld(mx, my);
    const tx = Math.floor(wx / TS);
    const ty = Math.floor(wy / TS);
    const sel = this.buildBar.selected;

    // Check land ownership — must own the tile to build
    const landKey = `${tx},${ty}`;
    const owned = this._landData[landKey];
    if (!owned || owned.ownerId !== this._localId) {
      this._showNotification('Buy this land first! (F key)', 'error');
      return;
    }

    if (sel.id === '__erase_prop__') {
      const c = this.world.get(tx, ty);
      if (c) { c.prop = null; this.world.set(tx, ty, c); this.mp?.sendTileSet(tx, ty, c); }
    } else {
      // Place prop on existing terrain tile (don't change the terrain)
      const existing = this.world.get(tx, ty);
      const cell = { tile: existing?.tile ?? 'ft_2_10', prop: sel.id };
      this.world.set(tx, ty, cell);
      this.mp?.sendTileSet(tx, ty, cell);
    }
  }

  async init({ name = 'Hero', spawnX = 0, spawnY = 0 } = {}) {
    this.imgs = await loadAll({
      FLOORS:     A.TILESET_FLOORS,
      WALLS:      A.BLDG_WALLS,
      ROOFS:      A.BLDG_ROOFS,
      WATER:      A.TILESET_WATER,
      DUNGEON:    A.TILESET_DUNGEON,
      VEGETATION: A.PROP_VEGETATION,
      ROCKS:      A.PROP_ROCKS,
      FARM:       A.PROP_FARM,
      FURNITURE:  A.PROP_FURNITURE,
      TREE1:      A.TREE_1,
      TREE2:      A.TREE_2,
      TREE3:      A.TREE_3,
      BONFIRE:    A.STATION_BONFIRE,
      ANVIL:      A.STATION_ANVIL,
      WORKBENCH:  A.STATION_WORKBENCH,
      FURNACE:    A.STATION_FURNACE,
      ALCHEMY:    A.STATION_ALCHEMY,
      SAWMILL:    A.STATION_SAWMILL,
      COOKING:    A.STATION_COOKING,
      ORC_IDLE:    A.ORC_IDLE,
      ORC_RUN:     A.ORC_RUN,
      ORC_DEATH:   A.ORC_DEATH,
      ORC_ROGUE_IDLE:    A.ORC_ROGUE_IDLE,
      ORC_ROGUE_RUN:     A.ORC_ROGUE_RUN,
      ORC_ROGUE_DEATH:   A.ORC_ROGUE_DEATH,
      ORC_SHAMAN_IDLE:   A.ORC_SHAMAN_IDLE,
      ORC_SHAMAN_RUN:    A.ORC_SHAMAN_RUN,
      ORC_SHAMAN_DEATH:  A.ORC_SHAMAN_DEATH,
      ORC_WARRIOR_IDLE:  A.ORC_WARRIOR_IDLE,
      ORC_WARRIOR_RUN:   A.ORC_WARRIOR_RUN,
      ORC_WARRIOR_DEATH: A.ORC_WARRIOR_DEATH,
      SKEL_IDLE:   A.SKEL_IDLE,
      SKEL_RUN:    A.SKEL_RUN,
      SKEL_DEATH:  A.SKEL_DEATH,
      SKEL_MAGE_IDLE:    A.SKEL_MAGE_IDLE,
      SKEL_MAGE_RUN:     A.SKEL_MAGE_RUN,
      SKEL_MAGE_DEATH:   A.SKEL_MAGE_DEATH,
      SKEL_ROGUE_IDLE:   A.SKEL_ROGUE_IDLE,
      SKEL_ROGUE_RUN:    A.SKEL_ROGUE_RUN,
      SKEL_ROGUE_DEATH:  A.SKEL_ROGUE_DEATH,
      SKEL_WARRIOR_IDLE: A.SKEL_WARRIOR_IDLE,
      SKEL_WARRIOR_RUN:  A.SKEL_WARRIOR_RUN,
      SKEL_WARRIOR_DEATH:A.SKEL_WARRIOR_DEATH,
      // Player
      PLAYER_IDLE_DOWN:  A.PLAYER_IDLE_DOWN,
      PLAYER_IDLE_SIDE:  A.PLAYER_IDLE_SIDE,
      PLAYER_IDLE_UP:    A.PLAYER_IDLE_UP,
      PLAYER_WALK_DOWN:  A.PLAYER_WALK_DOWN,
      PLAYER_WALK_SIDE:  A.PLAYER_WALK_SIDE,
      PLAYER_WALK_UP:    A.PLAYER_WALK_UP,
      PLAYER_RUN_DOWN:   A.PLAYER_RUN_DOWN,
      PLAYER_RUN_SIDE:   A.PLAYER_RUN_SIDE,
      PLAYER_RUN_UP:     A.PLAYER_RUN_UP,
      PLAYER_SLICE_DOWN: A.PLAYER_SLICE_DOWN,
      PLAYER_SLICE_SIDE: A.PLAYER_SLICE_SIDE,
      PLAYER_SLICE_UP:   A.PLAYER_SLICE_UP,
      PLAYER_HIT_DOWN:   A.PLAYER_HIT_DOWN,
      PLAYER_DEATH_DOWN: A.PLAYER_DEATH_DOWN,
    });

    // WorldStore requests chunks via Multiplayer
    this.world = new WorldStore((cx, cy) => {
      this.mp?.requestChunk(cx, cy);
    });

    // Set player spawn position
    this.ps.name = name;
    this.ps.id   = this._localId;

    this.player = new Player(this.imgs, this._localId);
    // Use saved position or spawn point
    const savedPos = this._loadPosition();
    this.player.x = savedPos ? savedPos.x : spawnX;
    this.player.y = savedPos ? savedPos.y : spawnY;

    this.camera.x = this.player.x + TS / 2 - this.canvas.width  / 2;
    this.camera.y = this.player.y + TS / 2 - this.canvas.height / 2;

    this.tileRenderer = new TileRenderer(this.imgs);
    this.buildBar     = new BuildBar(this.canvas, this.imgs);

    this.mobs = new MobManager(this.imgs);
    this.mobs.onSync(mobs => this.mp?.sendMobUpdate(mobs));

    this.mp = new Multiplayer({
      localId:      this._localId,
      onPeerUpdate: (id, data) => this._onPeerUpdate(id, data),
      onPeerLeave:  (id)       => this.remotePlayers.delete(id),
      onChunkData:  (cx, cy, tiles) => this.world.receiveChunk(cx, cy, tiles),
      onTileSet:    (x, y, cell)    => this.world.set(x, y, cell),
      onTileRemove: (x, y)          => this.world.remove(x, y),
      onMobState:   (mobs)          => this.mobs.applyServerState(mobs),
      onPlayerData: (data)          => this._applyServerPlayerData(data),
      onSkillsList: (skills)        => this._applySkillsList(skills),
      onLandData:   (land)          => { this._landData = land; },
      onLandUpdate: (key, data)     => { this._landData[key] = data; },
      onMarketUpdate:(market)       => { this._market = market; },
      onError:      (msg)           => { this._showNotification(msg, 'error'); },
    });

    // Request initial chunks
    this._updateChunks(true);

    // Spawn default mobs (server will override)
    this._spawnInitialMobs();
    this.onSkillsUpdate?.(this.allSkills);
  }

  _spawnInitialMobs() {
    if (this.mobs.mobs.size > 0) return;
    const types = ['orc','orc_rogue','orc_shaman','orc_warrior','skeleton','skel_mage','skel_rogue','skel_warrior'];
    const positions = [
      [5,-3],[-6,4],[8,-5],[-7,-3],[10,6],[-9,7],[12,-8],[-11,5],
      [3,10],[-4,-10],[7,8],[-8,-7],[15,3],[-14,4],[6,-12],[-5,11],
    ];
    positions.forEach(([tx, ty], i) => {
      this.mobs.spawn(types[i % types.length], tx * TS, ty * TS);
    });
  }

  // ── Server data handlers ───────────────────────────────────────────────────

  _applyServerPlayerData(data) {
    this.ps.applyServerData(data);
    // Restore position from server if we have no local save
    if (!this._loadPosition() && data.x !== undefined) {
      this.player.x = data.x;
      this.player.y = data.y;
      this.camera.x = this.player.x + TS / 2 - this.canvas.width  / 2;
      this.camera.y = this.player.y + TS / 2 - this.canvas.height / 2;
    }
    this.onPlayerStateChange?.(this.ps);
  }

  _applySkillsList(skills) {
    const mergedMap = new Map();
    for (const s of SKILL_DEFS_BUILTIN) mergedMap.set(s.id, s);
    for (const s of (skills || [])) mergedMap.set(s.id, s);
    const merged = Array.from(mergedMap.values());
    this.allSkills = merged;
    this.onSkillsUpdate?.(merged);
  }

  _loadPosition() {
    try {
      const d = JSON.parse(localStorage.getItem('rpg_pos_v1'));
      return d;
    } catch { return null; }
  }

  _savePosition() {
    localStorage.setItem('rpg_pos_v1', JSON.stringify({ x: this.player.x, y: this.player.y }));
  }

  // ── Notifications ──────────────────────────────────────────────────────────

  _showNotification(msg, type = 'info') {
    this._notifications = this._notifications || [];
    this._notifications.push({ msg, type, t: 3.0 });
    if (this._notifications.length > 5) this._notifications.shift();
  }

  // ── Public API (called from App.jsx) ──────────────────────────────────────

  useItem(uniqueId) {
    // Look up the actual inventory item by its unique id
    const invItem = this.ps.inventory.find(i => i.id === uniqueId);
    if (!invItem) return;
    const def = ITEM_DEFS[invItem.itemId];
    if (!def) return;

    // Handle rune usage
    if (def.isRune) {
      const result = this.ps.useRune(uniqueId, this.allSkills);
      if (result.ok) {
        this._showNotification(`✨ Learned: ${result.skill.name}!`, 'skill');
        this.mp?.sendStatsUpdate(this.ps.stats);
        this.mp?.sendInventoryUpdate(this.ps.inventory);
        this.mp?.sendLearnSkill(result.skill.id);
      } else {
        this._showNotification(result.reason, 'error');
      }
      this.onPlayerStateChange?.(this.ps);
      return;
    }

    // Handle planting saplings/seeds (equip them instead of planting immediately)
    if (def.isPlantable) {
      if (this.ps.equippedSeed === invItem.itemId) {
        this.ps.equippedSeed = null;
        this._showNotification(`Unequipped ${def.name}`, 'info');
      } else {
        this.ps.equippedSeed = invItem.itemId;
        this._showNotification(`Equipped ${def.name}. Press M to sow on grass!`, 'info');
      }
      this.onPlayerStateChange?.(this.ps);
      return;
    }

    // Normal consumable
    if (this.ps.useItem(invItem.itemId)) {
      this.player.hp    = this.ps.stats.hp;
      this.player.maxHp = this.ps.stats.maxHp;
      this.mp?.sendStatsUpdate(this.ps.stats);
      this.onPlayerStateChange?.(this.ps);
      this._showNotification(`Used ${def.name}`, 'info');
    }
  }

  _plantItem(invItem) {
    const tx = this.player.tileX;
    const ty = this.player.tileY;
    const existing = this.world.get(tx, ty);
    
    // Check if grass
    const existingTile = existing?.tile ?? 'ft_1_0';
    const isGrass = existingTile.startsWith('ft_1_') || existingTile.startsWith('grass');
    if (!isGrass) {
      this._showNotification('Can only sow on grass!', 'error');
      return;
    }

    // Check land ownership — must own the land to sow seeds or plant saplings
    const landKey = `${tx},${ty}`;
    const owned = this._landData[landKey];
    if (!owned || owned.ownerId !== this._localId) {
      this._showNotification('Buy this land first! (F key)', 'error');
      return;
    }

    if (existing?.prop) {
      this._showNotification('Something is already here!', 'error');
      return;
    }

    // Remove from inventory
    this.ps.removeItemById(invItem.id);
    // Place a sapling/seed prop on the tile
    const propType = invItem.itemId === 'sapling' ? 'sapling' : 'seed_planted';
    const cell = { tile: existingTile, prop: propType, plantedAt: Date.now() };
    this.world.set(tx, ty, cell);
    this.mp?.sendTileSet(tx, ty, cell);
    this._showNotification(`🌱 Sowed ${ITEM_DEFS[invItem.itemId].name}!`, 'info');
    
    // Auto-unequip if out of seeds
    if (!this.ps.inventory.some(i => i.itemId === invItem.itemId)) {
      this.ps.equippedSeed = null;
    }
    this.onPlayerStateChange?.(this.ps);
  }

  equipWeapon(itemId) {
    if (this.ps.equipWeapon(itemId)) {
      this.onPlayerStateChange?.(this.ps);
      this._showNotification(`Equipped ${itemId}`, 'info');
    }
  }

  sellItem(itemId, qty) {
    this.mp?.sendSellItem(itemId, qty, (ITEM_DEFS[itemId]?.sellPrice || 1) * qty);
  }

  buyShopItem(itemId, qty = 1) {
    const result = this.ps.buyFromShop(itemId, qty);
    if (result.ok) {
      this._showNotification(`Bought ${qty}× ${ITEM_DEFS[itemId].name} (-${result.cost}g)`, 'info');
      this.mp?.sendStatsUpdate(this.ps.stats);
      this.mp?.sendInventoryUpdate(this.ps.inventory);
      this.onPlayerStateChange?.(this.ps);
    } else {
      this._showNotification(result.reason, 'error');
    }
  }

  useSkill(skillId) {
    const result = this.ps.useSkill(skillId, this.allSkills);
    if (!result.ok) { this._showNotification(result.reason, 'error'); return; }
    this._applySkillEffect(result.skill, result.effect);
    this.onPlayerStateChange?.(this.ps);
  }

  suggestSkill(skill) {
    this.mp?.sendSuggestSkill(skill);
    this._showNotification('Skill suggestion submitted!', 'info');
  }

  buyLand(tx, ty) {
    this.mp?.sendBuyLand(tx, ty);
  }

  _applySkillEffect(skill, effect) {
    if (skill.heal) {
      this.ps.stats.hp = Math.min(this.ps.stats.maxHp, this.ps.stats.hp + skill.heal);
      this.player.hp = this.ps.stats.hp;
    }
    if (skill.speedMult && skill.duration) {
      this._speedBoost = { mult: skill.speedMult, endsAt: Date.now() + skill.duration * 1000 };
    }
    if (skill.damage) {
      // Projectile / AoE — damage nearby mobs
      const ab = this._playerAttackBox();
      ab.w += skill.range || 0;
      ab.h += skill.range || 0;
      for (const mob of this.mobs?.getInRange(ab) ?? []) {
        mob.takeDamage(skill.damage);
        this._showNotification(`${skill.name}: ${skill.damage} dmg!`, 'info');
      }
    }
    this._showNotification(`${skill.name} activated!`, 'skill');
  }

  _onPeerUpdate(id, data) {
    if (!this.remotePlayers.has(id)) {
      this.remotePlayers.set(id, new Player(this.imgs, id));
    }
    this.remotePlayers.get(id).applyRemote(data);
  }

  /** Request/evict chunks based on player position */
  _updateChunks(force = false) {
    const { cx, cy } = tileToChunk(this.player.tileX, this.player.tileY);
    if (!force && cx === this._lastChunkCX && cy === this._lastChunkCY) return;
    this._lastChunkCX = cx;
    this._lastChunkCY = cy;

    // Request nearby chunks
    for (let dy = -LOAD_RADIUS; dy <= LOAD_RADIUS; dy++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
        this.world.ensureChunk(cx + dx, cy + dy);
      }
    }

    // Evict far chunks
    this.world.evictFarChunks(cx, cy, EVICT_RADIUS);
  }

  _playerAttackBox() {
    const p = this.player;
    const reach = TS * 1.2;
    const cx = p.x + TS / 2, cy = p.y + TS / 2;
    if (p.facing === 'down')  return { x: cx - 12, y: cy,        w: 24, h: reach };
    if (p.facing === 'up')    return { x: cx - 12, y: cy - reach, w: 24, h: reach };
    const dir = p.flipX ? -1 : 1;
    return { x: cx + (dir > 0 ? 0 : -reach), y: cy - 12, w: reach, h: 24 };
  }

  start() {
    this.running  = true;
    this.lastTime = performance.now();
    this._updateChunks(true);
    requestAnimationFrame(this._loop.bind(this));
  }

  _loop(ts) {
    if (!this.running) return;
    const dt = Math.min((ts - this.lastTime) / 1000, 0.05);
    this.lastTime = ts;
    this._update(dt);
    this._draw();
    requestAnimationFrame(this._loop.bind(this));
  }

  _update(dt) {
    if (!this.player) return;

    // Apply speed boost from skills
    const speedMult = (this._speedBoost && Date.now() < this._speedBoost.endsAt)
      ? this._speedBoost.mult : 1;
    this.player._speedOverride = speedMult;

    this.player.update(dt, this.keys, this.world);
    this.camera.follow(this.player.x + TS / 2, this.player.y + TS / 2, dt);

    // Sync player position to PlayerState
    this.ps.x = this.player.x;
    this.ps.y = this.player.y;

    // Stamina drain while running
    if (this.player.running && this.player.moving) {
      this.ps.stats.stamina = Math.max(0, this.ps.stats.stamina - 15 * dt);
      if (this.ps.stats.stamina <= 0) this.player.running = false;
    }

    // Regen HP/stamina/mana
    this._regenTimer += dt;
    if (this._regenTimer > 0.1) {
      this._regenTimer = 0;
      this.ps.regenTick(0.1);
      this.ps.updateEffects();
      // Keep player sprite HP in sync
      this.player.hp    = Math.ceil(this.ps.stats.hp);
      this.player.maxHp = this.ps.stats.maxHp;
    }

    // Chunk streaming
    this._chunkTimer += dt;
    if (this._chunkTimer > 0.5) { this._chunkTimer = 0; this._updateChunks(); }

    // Tree growth tick — check every 10s
    this._growthTimer += dt;
    if (this._growthTimer > 10) {
      this._growthTimer = 0;
      this._tickTreeGrowth();
    }

    this.buildBar?.update(dt);
    this.mp?.update(dt);

    // Mobs (with evolution)
    this.mobs?.update(dt, this.player.x, this.player.y, this.world);

    // Mob → player damage (mobs gain evolution XP when they hit the player)
    if (this.player.invincible <= 0) {
      const pb = { x: this.player.x + 4, y: this.player.y + 4, w: TS - 8, h: TS - 8 };
      for (const mob of this.mobs?.getInRange(pb) ?? []) {
        if (!mob.def.hostile) continue;
        if (mob._attackCooldown <= 0) {
          const dmg = Math.max(1, mob.def.damage - this.ps.stats.defense);
          this.ps.stats.hp = Math.max(0, this.ps.stats.hp - dmg);
          this.player.takeDamage(dmg);
          mob._attackCooldown = 1.2;
          // Mob gains evolution XP for hitting player
          mob.gainEvoXP(5);
          this.onPlayerStateChange?.(this.ps);
        }
      }
    }

    // Player attack → mob damage + XP + rune drops
    // Allow continuous attacking — check every frame while attack key is held
    this._attackCooldownTimer = (this._attackCooldownTimer || 0);
    if (this._attackCooldownTimer > 0) this._attackCooldownTimer -= dt;

    if (this.player.attacking && this._attackCooldownTimer <= 0) {
      this._attackCooldownTimer = 0.35; // can hit every 0.35s
      const ab = this._playerAttackBox();
      for (const mob of this.mobs?.getInRange(ab) ?? []) {
        if ((mob._hitCooldown || 0) > 0) continue;
        const dmg = this.ps.weaponDamage;
        mob.takeDamage(dmg);
        mob._hitCooldown = 0.3;
        // Show damage number
        this._showNotification(`-${dmg}`, 'info');

        if (!mob.alive || mob.dying) {
          const leveled = this.ps.gainXP(mob.def.xpReward || 10);
          if (leveled) {
            this._showNotification(`⬆ Level Up! Lv.${this.ps.stats.level}`, 'skill');
            // Grant a random skill on level-up if player doesn't have all skills
            this._grantLevelUpSkill();
          }
          // Drop regular loot + saplings from trees
          this._dropLoot(mob.type, mob.x, mob.y);
          // 20% chance to drop a rune containing one of the mob's skills
          this._maybeDropRune(mob.type, mob.x, mob.y);
          this.onPlayerStateChange?.(this.ps);
        }
      }
    }

    // Collect nearby items on ground
    this._collectGroundItems();

    // Broadcast player state every 100ms
    this._mpTimer += dt;
    if (this._mpTimer > 0.1) {
      this._mpTimer = 0;
      this.mp?.sendPlayer(this.player.serialize());
    }

    // Save position every 5s
    this._saveTimer = (this._saveTimer || 0) + dt;
    if (this._saveTimer > 5) {
      this._saveTimer = 0;
      this._savePosition();
      this.mp?.sendStatsUpdate(this.ps.stats);
      this.mp?.sendInventoryUpdate(this.ps.inventory);
    }

    // Update remote player anims
    for (const rp of this.remotePlayers.values()) {
      rp.currentAnim()?.update(dt);
    }

    // Update notifications
    this._notifications = (this._notifications || []).filter(n => {
      n.t -= dt; return n.t > 0;
    });

    // Update ground items
    this._groundItems = (this._groundItems || []).filter(i => {
      i.t -= dt; return i.t > 0;
    });
  }

  _dropLoot(mobType, x, y) {
    const lootTable = {
      orc:          [['wood', 0.7], ['stone', 0.5], ['sapling', 0.15]],
      orc_rogue:    [['wood', 0.6], ['gold_ore', 0.3], ['leather', 0.2]],
      orc_shaman:   [['herb', 0.6], ['gold_ore', 0.4], ['sapling', 0.2]],
      orc_warrior:  [['stone', 0.7], ['sword', 0.12], ['iron', 0.15], ['meat', 0.3]],
      skeleton:     [['bone', 0.8], ['berry', 0.4], ['seed', 0.2]],
      skel_mage:    [['herb', 0.7], ['staff', 0.1], ['seed', 0.15]],
      skel_rogue:   [['bone', 0.6], ['axe', 0.12], ['leather', 0.2]],
      skel_warrior: [['stone', 0.7], ['shield', 0.12], ['iron', 0.1], ['meat', 0.25]],
    };
    const table = lootTable[mobType] || [['berry', 0.5]];
    this._groundItems = this._groundItems || [];
    for (const [item, chance] of table) {
      if (Math.random() < chance) {
        this._groundItems.push({ itemId: item, x, y, t: 30 });
      }
    }
  }

  // Each mob type has associated skills — rune drops one at random
  _MOB_SKILLS = {
    orc:          ['berserk'],
    orc_rogue:    ['stealth', 'dash'],
    orc_shaman:   ['poison', 'heal'],
    orc_warrior:  ['berserk', 'shield_aura'],
    skeleton:     ['dash'],
    skel_mage:    ['fireball', 'thunder', 'poison'],
    skel_rogue:   ['stealth', 'dash'],
    skel_warrior: ['shield_aura', 'berserk'],
  };

  _maybeDropRune(mobType, x, y) {
    if (Math.random() > 0.2) return; // 20% chance
    const mobSkills = this._MOB_SKILLS[mobType] || [];
    if (!mobSkills.length) return;
    // Pick a random skill this mob type knows
    const skillId = mobSkills[Math.floor(Math.random() * mobSkills.length)];
    // Only drop if it's an approved/builtin skill
    const skill = this.allSkills.find(s => s.id === skillId);
    if (!skill) return;
    this._groundItems = this._groundItems || [];
    this._groundItems.push({ itemId: 'rune', x, y, t: 60, meta: { skillId }, skillName: skill.name });
  }

  _grantLevelUpSkill() {
    // Pick a random skill the player doesn't have yet
    const unlearned = this.allSkills.filter(s => !this.ps.hasSkill(s.id));
    if (!unlearned.length) return;
    const skill = unlearned[Math.floor(Math.random() * unlearned.length)];
    this.ps.learnSkill(skill.id);
    this._showNotification(`✨ Learned: ${skill.name}!`, 'skill');
    this.onPlayerStateChange?.(this.ps);
    this.mp?.sendStatsUpdate(this.ps.stats);
    this.mp?.sendLearnSkill(skill.id);
  }

  _collectGroundItems() {
    if (!this._groundItems?.length) return;
    const px = this.player.x + TS / 2;
    const py = this.player.y + TS / 2;
    this._groundItems = this._groundItems.filter(item => {
      const dx = item.x - px, dy = item.y - py;
      if (dx*dx + dy*dy < TS*TS*1.5) {
        if (item.itemId === 'rune') {
          // Rune: add to inventory with embedded skillId
          if (this.ps.addItem('rune', 1, item.meta)) {
            const sName = item.skillName || item.meta?.skillId || 'Unknown';
            this._showNotification(`🔮 Rune: ${sName}`, 'skill');
            this._showNotification(`Open Inventory (I) → Use rune to learn skill`, 'info');
            this.onPlayerStateChange?.(this.ps);
            return false;
          }
        } else if (this.ps.addItem(item.itemId, 1)) {
          this._showNotification(`+1 ${ITEM_DEFS[item.itemId]?.name || item.itemId}`, 'info');
          this.onPlayerStateChange?.(this.ps);
          return false;
        }
      }
      return true;
    });
  }

  // ── Tree growth simulation ──────────────────────────────────────────────────
  _tickTreeGrowth() {
    if (!this.world) return;
    const cam = this.camera;
    const { x0, y0, x1, y1 } = cam.visibleTiles;
    const now = Date.now();
    // Scan visible tiles for saplings/seeds
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const cell = this.world.get(tx, ty);
        if (!cell) continue;
        if (cell.prop === 'sapling' && cell.plantedAt) {
          const age = (now - cell.plantedAt) / 1000; // seconds
          // Saplings grow into trees after 30-60 seconds
          if (age > 30 + Math.random() * 30) {
            const trees = [
              'v_tree_tall_1', 'v_tree_tall_2', 'v_tree_tall_3', 'v_tree_tall_4',
              'v_tree_round_1', 'v_tree_round_2', 'v_tree_round_3', 'v_tree_round_4',
              'v_tree_pine_1', 'v_tree_pine_2', 'v_tree_pine_3', 'v_tree_pine_4', 'v_tree_pine_5',
              'tree1', 'tree2' // keep a couple old ones
            ];
            const newProp = trees[Math.floor(Math.random() * trees.length)];
            const newCell = { tile: cell.tile, prop: newProp };
            this.world.set(tx, ty, newCell);
            this.mp?.sendTileSet(tx, ty, newCell);
            this._showNotification('🌳 A tree has grown!', 'info');
          }
        } else if (cell.prop === 'seed_planted' && cell.plantedAt) {
          const age = (now - cell.plantedAt) / 1000;
          // Seeds grow into bushes/flowers after 20-40 seconds
          if (age > 20 + Math.random() * 20) {
            const plants = [
              'v_bush_1', 'v_bush_2', 'v_bush_3', 'v_bush_4',
              'v_bush_large_1', 'v_bush_large_2',
              'v_flower_1', 'v_flower_2', 'v_flower_3',
              'v_plant_1', 'v_plant_2', 'v_plant_3', 'v_plant_4', 'v_plant_5'
            ];
            const newProp = plants[Math.floor(Math.random() * plants.length)];
            const newCell = { tile: cell.tile, prop: newProp };
            this.world.set(tx, ty, newCell);
            this.mp?.sendTileSet(tx, ty, newCell);
            this._showNotification('🌿 A plant has grown!', 'info');
          }
        }
      }
    }
  }

  _draw() {
    const { ctx, camera } = this;
    const cw = this.canvas.width;
    const ch = this.canvas.height;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, cw, ch);

    if (!this.world) return;
    const { x0, y0, x1, y1 } = camera.visibleTiles;

    // ── Floor pass ────────────────────────────────────────────────────────────
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const cell = this.world.get(tx, ty);
        const sx = (tx * TS - camera.x) | 0;
        const sy = (ty * TS - camera.y) | 0;
        if (!cell) continue;
        if (cell.tile === 'water') this.tileRenderer.drawWater(ctx, sx, sy);
        else this.tileRenderer.drawTile(ctx, cell.tile, sx, sy);
      }
    }

    // ── Land ownership overlay ────────────────────────────────────────────────
    if (this._showLand) {
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          const key = `${tx},${ty}`;
          const owned = this._landData[key];
          if (!owned) continue;
          const sx = (tx * TS - camera.x) | 0;
          const sy = (ty * TS - camera.y) | 0;
          const isMe = owned.ownerId === this._localId;
          ctx.fillStyle = isMe ? 'rgba(76,175,80,0.2)' : 'rgba(244,67,54,0.15)';
          ctx.fillRect(sx, sy, TS, TS);
          ctx.strokeStyle = isMe ? 'rgba(76,175,80,0.5)' : 'rgba(244,67,54,0.4)';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx, sy, TS, TS);
        }
      }
    }

    // ── Y-sorted: props + ground items + mobs + players ───────────────────────
    const drawables = [];

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const cell = this.world.get(tx, ty);
        if (!cell?.prop) continue;
        const sx = (tx * TS - camera.x) | 0;
        const sy = (ty * TS - camera.y) | 0;
        const prop = cell.prop;
        drawables.push({ sortY: ty * TS + TS, fn: () => this.tileRenderer.drawProp(ctx, prop, sx, sy) });
      }
    }

    // Ground items (loot drops)
    for (const item of this._groundItems || []) {
      const sx = (item.x - camera.x) | 0;
      const sy = (item.y - camera.y) | 0;
      drawables.push({ sortY: item.y + TS, fn: () => this._drawGroundItem(ctx, item, sx, sy) });
    }

    for (const mob of this.mobs?.mobs.values() ?? []) {
      if (!mob.alive) continue;
      drawables.push({ sortY: mob.y + TS, fn: () => mob.draw(ctx, camera.x, camera.y) });
    }
    for (const rp of this.remotePlayers.values()) {
      drawables.push({ sortY: rp.y + TS, fn: () => rp.draw(ctx, camera.x, camera.y) });
    }
    if (this.player) {
      drawables.push({ sortY: this.player.y + TS, fn: () => this.player.draw(ctx, camera.x, camera.y) });
    }

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const d of drawables) d.fn();

    // ── Skill effects overlay ─────────────────────────────────────────────────
    this._drawSkillEffects(ctx);

    // ── Build cursor ──────────────────────────────────────────────────────────
    if (this.buildBar?.open) this._drawBuildCursor();

    // ── HUD ───────────────────────────────────────────────────────────────────
    this._drawHUD();

    // ── Notifications ─────────────────────────────────────────────────────────
    this._drawNotifications(ctx);

    // ── Build bar ─────────────────────────────────────────────────────────────
    this.buildBar?.draw(ctx);
  }

  _drawGroundItem(ctx, item, sx, sy) {
    const icons = { berry:'🫐', wood:'🪵', stone:'🪨', herb:'🌿', sword:'⚔️', axe:'🪓', bow:'🏹', staff:'🪄', shield:'🛡️', gold_ore:'✨', fish:'🐟', bone:'🦴', sapling:'🌱', seed:'🌾', meat:'🥩', iron:'⛏️', leather:'🧶', rune:'🔮' };
    const icon = icons[item.itemId] || '📦';
    // Bobbing animation
    const bob = Math.sin(Date.now() / 400) * 3;
    ctx.save();
    ctx.font = `${TS * 0.6}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, sx + TS / 2, sy + TS / 2 + bob);
    // Glow ring
    ctx.strokeStyle = 'rgba(255,215,0,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx + TS / 2, sy + TS / 2, TS * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawSkillEffects(ctx) {
    if (!this.ps) return;
    // Speed boost — motion blur tint
    if (this._speedBoost && Date.now() < this._speedBoost.endsAt) {
      ctx.save();
      ctx.fillStyle = 'rgba(100,200,255,0.06)';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();
    }
    // Shield aura
    if (this.ps.isEffectActive('shield_aura') && this.player) {
      const sx = (this.player.x - this.camera.x) | 0;
      const sy = (this.player.y - this.camera.y) | 0;
      ctx.save();
      ctx.strokeStyle = 'rgba(100,150,255,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx + TS / 2, sy + TS / 2, TS * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawHUD() {
    const { ctx } = this;
    if (!this.player || !this.ps) return;
    const s  = this.ps.stats;
    const ch = this.canvas.height;
    const cw = this.canvas.width;

    // ── Stats panel ───────────────────────────────────────────────────────────
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    this._rr(ctx, 10, 10, 220, 90, 7);
    ctx.fill();

    const bars = [
      { label:'HP',  val:s.hp,      max:s.maxHp,      color:'#e53935', y:20 },
      { label:'SP',  val:s.stamina, max:s.maxStamina,  color:'#fb8c00', y:38 },
      { label:'MP',  val:s.mana,    max:s.maxMana,     color:'#5c6bc0', y:56 },
    ];
    ctx.font = 'bold 9px monospace';
    ctx.textBaseline = 'middle';
    for (const b of bars) {
      ctx.fillStyle = '#888';
      ctx.fillText(b.label, 18, b.y + 5);
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(38, b.y, 180, 10);
      ctx.fillStyle = b.color;
      ctx.fillRect(38, b.y, Math.max(0, 180 * (b.val / b.max)), 10);
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1;
      ctx.strokeRect(38, b.y, 180, 10);
      ctx.fillStyle = '#fff'; ctx.font = '8px monospace';
      ctx.fillText(`${Math.ceil(b.val)}/${b.max}`, 40, b.y + 5);
      ctx.font = 'bold 9px monospace';
    }

    // Level + XP
    ctx.fillStyle = '#f9a825';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(`Lv.${s.level}`, 18, 76);
    const xpNeeded = s.level * 100;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(38, 72, 180, 8);
    ctx.fillStyle = '#f9a825';
    ctx.fillRect(38, 72, 180 * (s.xp / xpNeeded), 8);
    ctx.fillStyle = '#888'; ctx.font = '7px monospace';
    ctx.fillText(`${s.xp}/${xpNeeded} XP`, 40, 76);

    // Gold
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(`💰 ${this.ps.gold}g`, 18, 92);

    // Online + connection
    const online = 1 + this.remotePlayers.size;
    const conn   = this.mp?.isConnected;
    ctx.fillStyle = conn ? '#7ecfff' : '#ff7043';
    ctx.fillText(`● ${online} online${conn ? '' : ' (offline)'}`, 100, 92);
    ctx.restore();

    // ── Active skills bar ─────────────────────────────────────────────────────
    const activeSkills = this.ps.skills.filter(id => this.ps.isEffectActive(id));
    if (activeSkills.length) {
      ctx.save();
      activeSkills.forEach((id, i) => {
        const skill = this.allSkills.find(s => s.id === id);
        if (!skill) return;
        const bx = 10 + i * 44;
        const by = 108;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        this._rr(ctx, bx, by, 40, 40, 5);
        ctx.fill();
        ctx.strokeStyle = '#f9a825'; ctx.lineWidth = 1.5;
        this._rr(ctx, bx, by, 40, 40, 5);
        ctx.stroke();
        ctx.font = '18px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(skill.type === 'magic' ? '🔮' : '✨', bx + 20, by + 18);
        ctx.fillStyle = '#f9a825'; ctx.font = '7px monospace';
        ctx.fillText(skill.name.slice(0,6), bx + 20, by + 34);
      });
      ctx.restore();
    }

    // ── Equipped weapon ───────────────────────────────────────────────────────
    if (this.ps.equippedWeapon) {
      const def = ITEM_DEFS[this.ps.equippedWeapon];
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      this._rr(ctx, cw - 60, 10, 50, 50, 6);
      ctx.fill();
      ctx.font = '22px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def?.icon || '⚔️', cw - 35, 35);
      ctx.fillStyle = '#aaa'; ctx.font = '7px monospace';
      ctx.fillText(`⚔${this.ps.weaponDamage}`, cw - 35, 54);
      ctx.restore();
    }

    // ── Land toggle hint ──────────────────────────────────────────────────────
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(10, ch - 80, 220, 72);
    ctx.fillStyle = '#555'; ctx.font = '9px monospace'; ctx.textBaseline = 'top';
    const hints = ['WASD — Move  |  Shift — Run', 'Space/Z — Attack  |  B — Build', 'I — Inventory  |  K — Skills  |  P — Shop', 'L — Toggle land view  |  F — Buy land'];
    hints.forEach((t, i) => ctx.fillText(t, 16, ch - 76 + i * 16));
    ctx.restore();

    // ── Tile coords + chunk count ─────────────────────────────────────────────
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(cw - 140, ch - 28, 132, 20);
    ctx.fillStyle = '#555'; ctx.font = '8px monospace'; ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    const chunks = this.world?.loadedChunkCount ?? 0;
    ctx.fillText(`tile(${this.player.tileX},${this.player.tileY}) chunks:${chunks}`, cw - 12, ch - 18);
    ctx.restore();
  }

  _drawNotifications(ctx) {
    const notes = this._notifications || [];
    if (!notes.length) return;
    ctx.save();
    const cw = this.canvas.width;
    notes.forEach((n, i) => {
      const alpha = Math.min(1, n.t * 2);
      const y = this.canvas.height / 2 - 60 - i * 24;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = n.type === 'error' ? '#f44336' : n.type === 'skill' ? '#f9a825' : '#fff';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
      ctx.strokeText(n.msg, cw / 2, y);
      ctx.fillText(n.msg, cw / 2, y);
    });
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  _drawBuildCursor() {
    const { ctx, camera } = this;
    const { wx, wy } = camera.toWorld(this._mouseX, this._mouseY);
    const tx = Math.floor(wx / TS);
    const ty = Math.floor(wy / TS);
    const sx = (tx * TS - camera.x) | 0;
    const sy = (ty * TS - camera.y) | 0;
    if (this._mouseY > this.canvas.height - this.buildBar._animH - 4) return;

    // Show land ownership status on hovered tile
    const landKey = `${tx},${ty}`;
    const owned = this._landData[landKey];
    ctx.save();
    if (owned) {
      const isMe = owned.ownerId === this._localId;
      ctx.strokeStyle = isMe ? '#4caf50' : '#f44336';
      ctx.fillStyle   = isMe ? 'rgba(76,175,80,0.2)' : 'rgba(244,67,54,0.2)';
    } else {
      ctx.strokeStyle = '#f9a825';
      ctx.fillStyle   = 'rgba(249,168,37,0.18)';
    }
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 1, sy + 1, TS - 2, TS - 2);
    ctx.fillRect(sx + 1, sy + 1, TS - 2, TS - 2);
    const sel = this.buildBar.selected;
    if (sel && !sel.id.startsWith('__')) {
      ctx.globalAlpha = 0.6;
      this.buildBar._drawPreview(ctx, sel, sx + 4, sy + 4, TS - 8);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  _rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  trackMouse(x, y) { this._mouseX = x; this._mouseY = y; }
  clearKeys()      { this.keys = {}; }

  destroy() {
    this.running = false;
    this.mp?.destroy();
    this._savePosition();
    this.mp?.sendStatsUpdate(this.ps?.stats);
    this.mp?.sendInventoryUpdate(this.ps?.inventory);
    window.removeEventListener('resize', this._onResize);
  }
}
