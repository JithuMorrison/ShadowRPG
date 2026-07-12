/**
 * PlayerState — manages stats, inventory, skills, gold.
 * Loaded from server on join, synced back periodically.
 */

export const ITEM_DEFS = {
  berry:    { name: 'Berry',      icon: '🫐', stackable: true,  sellPrice: 2,  effect: { hp: 15 } },
  wood:     { name: 'Wood',       icon: '🪵', stackable: true,  sellPrice: 5,  effect: null },
  stone:    { name: 'Stone',      icon: '🪨', stackable: true,  sellPrice: 3,  effect: null },
  herb:     { name: 'Herb',       icon: '🌿', stackable: true,  sellPrice: 8,  effect: { hp: 30, stamina: 20 } },
  sword:    { name: 'Sword',      icon: '⚔️', stackable: false, sellPrice: 50, weapon: { damage: 20, type: 'slice' } },
  axe:      { name: 'Axe',        icon: '🪓', stackable: false, sellPrice: 40, weapon: { damage: 18, type: 'crush' } },
  bow:      { name: 'Bow',        icon: '🏹', stackable: false, sellPrice: 45, weapon: { damage: 15, type: 'pierce', range: 200 } },
  staff:    { name: 'Staff',      icon: '🪄', stackable: false, sellPrice: 60, weapon: { damage: 25, type: 'magic' } },
  shield:   { name: 'Shield',     icon: '🛡️', stackable: false, sellPrice: 35, armor: { defense: 10 } },
  gold_ore: { name: 'Gold Ore',   icon: '✨', stackable: true,  sellPrice: 20, effect: null },
  fish:     { name: 'Fish',       icon: '🐟', stackable: true,  sellPrice: 6,  effect: { hp: 20, stamina: 10 } },
  rune:     { name: 'Skill Rune', icon: '🔮', stackable: false, sellPrice: 100, effect: null, isRune: true },
  bone:     { name: 'Bone',       icon: '🦴', stackable: true,  sellPrice: 4,  effect: null },
  // New items
  sapling:  { name: 'Sapling',    icon: '🌱', stackable: true,  sellPrice: 3,  effect: null, isPlantable: true },
  seed:     { name: 'Seed',       icon: '🌾', stackable: true,  sellPrice: 1,  effect: null, isPlantable: true },
  meat:     { name: 'Meat',       icon: '🥩', stackable: true,  sellPrice: 10, effect: { hp: 40, stamina: 30 } },
  potion_hp:{ name: 'HP Potion',  icon: '❤️‍🩹', stackable: true,  sellPrice: 15, effect: { hp: 60 } },
  potion_mp:{ name: 'MP Potion',  icon: '💎', stackable: true,  sellPrice: 15, effect: { mana: 50 } },
  iron:     { name: 'Iron Ore',   icon: '⛏️', stackable: true,  sellPrice: 12, effect: null },
  leather:  { name: 'Leather',    icon: '🧶', stackable: true,  sellPrice: 8,  effect: null },
  greatsword:{ name:'Greatsword', icon: '🗡️', stackable: false, sellPrice: 120,weapon: { damage: 35, type: 'slice' } },
  warhammer:{ name: 'Warhammer',  icon: '🔨', stackable: false, sellPrice: 100,weapon: { damage: 30, type: 'crush' } },
  longbow:  { name: 'Longbow',    icon: '🎯', stackable: false, sellPrice: 90, weapon: { damage: 22, type: 'pierce', range: 280 } },
  arcane_staff:{ name:'Arcane Staff',icon:'🔯',stackable: false, sellPrice: 150,weapon: { damage: 40, type: 'magic' } },
  iron_shield:{ name:'Iron Shield',icon:'🛡️', stackable: false, sellPrice: 80, armor: { defense: 20 } },
};

// Shop catalog — items players can purchase with gold
export const SHOP_CATALOG = [
  // Consumables
  { itemId: 'berry',     buyPrice: 5,   category: 'Consumables' },
  { itemId: 'herb',      buyPrice: 15,  category: 'Consumables' },
  { itemId: 'meat',      buyPrice: 20,  category: 'Consumables' },
  { itemId: 'fish',      buyPrice: 12,  category: 'Consumables' },
  { itemId: 'potion_hp', buyPrice: 30,  category: 'Consumables' },
  { itemId: 'potion_mp', buyPrice: 30,  category: 'Consumables' },
  // Weapons
  { itemId: 'sword',     buyPrice: 100, category: 'Weapons' },
  { itemId: 'axe',       buyPrice: 80,  category: 'Weapons' },
  { itemId: 'bow',       buyPrice: 90,  category: 'Weapons' },
  { itemId: 'staff',     buyPrice: 120, category: 'Weapons' },
  { itemId: 'greatsword',buyPrice: 250, category: 'Weapons' },
  { itemId: 'warhammer', buyPrice: 200, category: 'Weapons' },
  { itemId: 'longbow',   buyPrice: 180, category: 'Weapons' },
  { itemId: 'arcane_staff',buyPrice: 300,category:'Weapons' },
  // Armor
  { itemId: 'shield',      buyPrice: 70,  category: 'Armor' },
  { itemId: 'iron_shield', buyPrice: 160, category: 'Armor' },
  // Seeds & Planting
  { itemId: 'sapling',  buyPrice: 8,   category: 'Seeds' },
  { itemId: 'seed',     buyPrice: 3,   category: 'Seeds' },
  // Resources
  { itemId: 'wood',     buyPrice: 10,  category: 'Resources' },
  { itemId: 'stone',    buyPrice: 6,   category: 'Resources' },
  { itemId: 'iron',     buyPrice: 25,  category: 'Resources' },
  { itemId: 'leather',  buyPrice: 16,  category: 'Resources' },
];

export const SKILL_DEFS_BUILTIN = [
  { id: 'fireball',    name: 'Fireball',    type: 'magic',  description: 'Launch a fireball dealing 40 damage', manaCost: 20, cooldown: 3,  damage: 40, range: 200 },
  { id: 'heal',        name: 'Heal',        type: 'magic',  description: 'Restore 30 HP',                       manaCost: 15, cooldown: 5,  heal: 30 },
  { id: 'dash',        name: 'Dash',        type: 'aura',   description: 'Burst of speed for 2 seconds',        manaCost: 10, cooldown: 4,  speedMult: 2.5, duration: 2 },
  { id: 'shield_aura', name: 'Shield Aura', type: 'aura',   description: 'Reduce damage by 50% for 3s',         manaCost: 25, cooldown: 8,  defMult: 2, duration: 3 },
  { id: 'poison',      name: 'Poison',      type: 'magic',  description: 'Poison enemy for 5s (5 dmg/s)',       manaCost: 18, cooldown: 6,  dotDmg: 5, dotDuration: 5 },
  { id: 'thunder',     name: 'Thunder',     type: 'magic',  description: 'Strike with lightning, 60 damage',    manaCost: 30, cooldown: 8,  damage: 60, range: 250 },
  { id: 'stealth',     name: 'Stealth',     type: 'aura',   description: 'Become invisible for 4s',             manaCost: 20, cooldown: 12, duration: 4 },
  { id: 'berserk',     name: 'Berserk',     type: 'aura',   description: 'Double attack for 5s',                manaCost: 35, cooldown: 15, atkMult: 2, duration: 5 },
];

export class PlayerState {
  constructor() {
    this.id        = null;
    this.name      = 'Hero';
    this.x         = 0;
    this.y         = 0;
    this.stats     = { hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, mana: 100, maxMana: 100, attack: 10, defense: 5, speed: 100, xp: 0, level: 1 };
    this.gold      = 50;
    this.inventory = [];   // [{ id, itemId, qty }]
    this.skills    = [];   // skill ids player has learned
    this.equippedWeapon = null;
    this.equippedArmor  = null;
    this.equippedSeed   = null;
    this.ownedLand = [];
    this.activeEffects = []; // [{ skillId, endsAt, ... }]
    this._dirty    = false;
  }

  applyServerData(data) {
    Object.assign(this, data);
    // Ensure mana exists (backward compat)
    if (!this.stats.mana) this.stats.mana = 100;
    if (!this.stats.maxMana) this.stats.maxMana = 100;
  }

  // ── Inventory ───────────────────────────────────────────────────────────────

  addItem(itemId, qty = 1, meta = null) {
    const def = ITEM_DEFS[itemId];
    if (!def) return false;
    if (def.stackable) {
      const existing = this.inventory.find(i => i.itemId === itemId);
      if (existing) { existing.qty += qty; }
      else this.inventory.push({ id: `${itemId}_${Date.now()}`, itemId, qty });
    } else {
      for (let i = 0; i < qty; i++) {
        // Runes carry a skillId in meta
        this.inventory.push({ id: `${itemId}_${Date.now()}_${i}`, itemId, qty: 1, meta });
      }
    }
    this._dirty = true;
    return true;
  }

  removeItem(itemId, qty = 1) {
    const item = this.inventory.find(i => i.itemId === itemId);
    if (!item || item.qty < qty) return false;
    item.qty -= qty;
    if (item.qty <= 0) this.inventory = this.inventory.filter(i => i.itemId !== itemId);
    this._dirty = true;
    return true;
  }

  /** Remove a specific inventory slot by unique id */
  removeItemById(uniqueId) {
    const idx = this.inventory.findIndex(i => i.id === uniqueId);
    if (idx === -1) return false;
    const item = this.inventory[idx];
    if (item.qty > 1) {
      item.qty--;
    } else {
      this.inventory.splice(idx, 1);
    }
    this._dirty = true;
    return true;
  }

  hasItem(itemId, qty = 1) {
    const item = this.inventory.find(i => i.itemId === itemId);
    return item && item.qty >= qty;
  }

  useItem(itemId) {
    const def = ITEM_DEFS[itemId];
    if (!def?.effect) return false;
    if (!this.removeItem(itemId, 1)) return false;
    if (def.effect.hp)      this.stats.hp      = Math.min(this.stats.maxHp,      this.stats.hp      + def.effect.hp);
    if (def.effect.stamina) this.stats.stamina  = Math.min(this.stats.maxStamina, this.stats.stamina + def.effect.stamina);
    if (def.effect.mana)    this.stats.mana     = Math.min(this.stats.maxMana,    this.stats.mana    + def.effect.mana);
    this._dirty = true;
    return true;
  }

  equipWeapon(itemId) {
    const def = ITEM_DEFS[itemId];
    if (!def?.weapon) return false;
    if (!this.hasItem(itemId)) return false;
    this.equippedWeapon = itemId;
    this._dirty = true;
    return true;
  }

  get weaponDamage() {
    if (!this.equippedWeapon) return this.stats.attack;
    const def = ITEM_DEFS[this.equippedWeapon];
    return (def?.weapon?.damage || 0) + this.stats.attack;
  }

  // ── Shop ────────────────────────────────────────────────────────────────────

  buyFromShop(itemId, qty = 1) {
    const listing = SHOP_CATALOG.find(l => l.itemId === itemId);
    if (!listing) return { ok: false, reason: 'Item not in shop' };
    const totalCost = listing.buyPrice * qty;
    if (this.gold < totalCost) return { ok: false, reason: 'Not enough gold' };
    this.gold -= totalCost;
    this.addItem(itemId, qty);
    this._dirty = true;
    return { ok: true, cost: totalCost };
  }

  // ── Skills ──────────────────────────────────────────────────────────────────

  hasSkill(skillId) { return this.skills.includes(skillId); }

  learnSkill(skillId) {
    if (!this.hasSkill(skillId)) { this.skills.push(skillId); this._dirty = true; }
  }

  useSkill(skillId, allSkills) {
    const skill = allSkills.find(s => s.id === skillId);
    if (!skill || !this.hasSkill(skillId)) return { ok: false, reason: 'No skill' };
    if (this.stats.mana < skill.manaCost) return { ok: false, reason: 'Not enough mana' };
    // Check cooldown
    const active = this.activeEffects.find(e => e.skillId === skillId);
    if (active && Date.now() < active.cooldownEnds) return { ok: false, reason: 'On cooldown' };

    this.stats.mana -= skill.manaCost;
    const effect = { skillId, startedAt: Date.now(), cooldownEnds: Date.now() + skill.cooldown * 1000 };
    if (skill.duration) effect.endsAt = Date.now() + skill.duration * 1000;
    this.activeEffects = this.activeEffects.filter(e => e.skillId !== skillId);
    this.activeEffects.push(effect);
    this._dirty = true;
    return { ok: true, skill, effect };
  }

  updateEffects() {
    const now = Date.now();
    this.activeEffects = this.activeEffects.filter(e => !e.endsAt || now < e.endsAt);
  }

  isEffectActive(skillId) {
    const e = this.activeEffects.find(e => e.skillId === skillId);
    return e && (!e.endsAt || Date.now() < e.endsAt);
  }

  // ── Stats ───────────────────────────────────────────────────────────────────

  gainXP(amount) {
    this.stats.xp += amount;
    const xpNeeded = this.stats.level * 100;
    if (this.stats.xp >= xpNeeded) {
      this.stats.xp -= xpNeeded;
      this.stats.level++;
      this.stats.maxHp      += 10;
      this.stats.maxStamina += 5;
      this.stats.maxMana    += 8;
      this.stats.attack     += 2;
      this.stats.defense    += 1;
      this._dirty = true;
      return true;
    }
    this._dirty = true;
    return false;
  }

  /** Use a rune from inventory — grants its embedded skill */
  useRune(invItemId, allSkills) {
    const item = this.inventory.find(i => i.id === invItemId);
    if (!item || item.itemId !== 'rune') return { ok: false, reason: 'Not a rune' };
    const skillId = item.meta?.skillId;
    if (!skillId) return { ok: false, reason: 'Empty rune' };
    const skill = allSkills.find(s => s.id === skillId);
    if (!skill) return { ok: false, reason: 'Unknown skill' };
    if (this.hasSkill(skillId)) return { ok: false, reason: 'Already learned' };
    this.inventory = this.inventory.filter(i => i.id !== invItemId);
    this.learnSkill(skillId);
    this._dirty = true;
    return { ok: true, skill };
  }

  regenTick(dt) {
    const s = this.stats;
    if (s.hp < s.maxHp)           s.hp      = Math.min(s.maxHp,      s.hp      + 2 * dt);
    if (s.stamina < s.maxStamina) s.stamina  = Math.min(s.maxStamina, s.stamina + 5 * dt);
    if (s.mana < s.maxMana)       s.mana     = Math.min(s.maxMana,    s.mana    + 3 * dt);
  }

  serialize() {
    return {
      id: this.id, name: this.name, x: this.x, y: this.y,
      stats: this.stats, gold: this.gold, inventory: this.inventory,
      skills: this.skills, equippedWeapon: this.equippedWeapon,
      equippedSeed: this.equippedSeed,
      ownedLand: this.ownedLand,
    };
  }
}
