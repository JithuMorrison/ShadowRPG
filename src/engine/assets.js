const B = '../assets/Pixel Crawler - Free Pack 2.0.4/Pixel Crawler - Free Pack';
const u = p => new URL(`${B}/${p}`, import.meta.url).href;

// ─── Tilesets ─────────────────────────────────────────────────────────────────
export const TILESET_FLOORS  = u('Environment/Tilesets/Floors_Tiles.png');
export const TILESET_WALLS   = u('Environment/Tilesets/Wall_Tiles.png');
export const TILESET_WATER   = u('Environment/Tilesets/Water_tiles.png');
export const TILESET_DUNGEON = u('Environment/Tilesets/Dungeon_Tiles.png');

// ─── Props ────────────────────────────────────────────────────────────────────
export const PROP_VEGETATION = u('Environment/Props/Static/Vegetation.png');
export const PROP_ROCKS      = u('Environment/Props/Static/Rocks.png');
export const PROP_FARM       = u('Environment/Props/Static/Farm.png');
export const PROP_FURNITURE  = u('Environment/Props/Static/Furniture.png');
export const PROP_RESOURCES  = u('Environment/Props/Static/Resources.png');
export const PROP_TOOLS      = u('Environment/Props/Static/Tools.png');
export const PROP_ESOTERIC   = u('Environment/Props/Static/Esoteric.png');

// ─── Trees ────────────────────────────────────────────────────────────────────
export const TREE_1  = u('Environment/Props/Static/Trees/Model_01/Size_04.png');
export const TREE_2  = u('Environment/Props/Static/Trees/Model_02/Size_04.png');
export const TREE_2_SIZE_3 = u('Environment/Props/Static/Trees/Model_02/Size_03.png');
export const TREE_3  = u('Environment/Props/Static/Trees/Model_03/Size_04.png');

// ─── Buildings ────────────────────────────────────────────────────────────────
export const BLDG_WALLS  = u('Environment/Structures/Buildings/Walls.png');
export const BLDG_ROOFS  = u('Environment/Structures/Buildings/Roofs.png');
export const BLDG_FLOORS = u('Environment/Structures/Buildings/Floors.png');
export const BLDG_PROPS  = u('Environment/Structures/Buildings/Props.png');

// ─── Stations ─────────────────────────────────────────────────────────────────
export const STATION_BONFIRE   = u('Environment/Structures/Stations/Bonfire/Bonfire_01-Sheet.png');
export const STATION_ANVIL     = u('Environment/Structures/Stations/Anvil/Anvil_01-Sheet.png');
export const STATION_WORKBENCH = u('Environment/Structures/Stations/Workbench/Workbench.png');
export const STATION_FURNACE   = u('Environment/Structures/Stations/Furnace/Furnace.png');
export const STATION_ALCHEMY   = u('Environment/Structures/Stations/Alchemy/Alchemy_Table_01-Sheet.png');
export const STATION_SAWMILL   = u('Environment/Structures/Stations/Sawmill/Level_1.png');
export const STATION_COOKING   = u("Environment/Structures/Stations/Cooking Station/Cooking Station.png");

// ─── Player (Body_A) — all 64×64 frames ──────────────────────────────────────
const C = 'Entities/Characters/Body_A/Animations';
export const PLAYER_IDLE_DOWN  = u(`${C}/Idle_Base/Idle_Down-Sheet.png`);   // 256×64 = 4f
export const PLAYER_IDLE_SIDE  = u(`${C}/Idle_Base/Idle_Side-Sheet.png`);
export const PLAYER_IDLE_UP    = u(`${C}/Idle_Base/Idle_Up-Sheet.png`);
export const PLAYER_WALK_DOWN  = u(`${C}/Walk_Base/Walk_Down-Sheet.png`);   // 384×64 = 6f
export const PLAYER_WALK_SIDE  = u(`${C}/Walk_Base/Walk_Side-Sheet.png`);
export const PLAYER_WALK_UP    = u(`${C}/Walk_Base/Walk_Up-Sheet.png`);
export const PLAYER_RUN_DOWN   = u(`${C}/Run_Base/Run_Down-Sheet.png`);     // 384×64 = 6f
export const PLAYER_RUN_SIDE   = u(`${C}/Run_Base/Run_Side-Sheet.png`);
export const PLAYER_RUN_UP     = u(`${C}/Run_Base/Run_Up-Sheet.png`);
export const PLAYER_SLICE_DOWN = u(`${C}/Slice_Base/Slice_Down-Sheet.png`); // 512×64 = 8f
export const PLAYER_SLICE_SIDE = u(`${C}/Slice_Base/Slice_Side-Sheet.png`);
export const PLAYER_SLICE_UP   = u(`${C}/Slice_Base/Slice_Up-Sheet.png`);
export const PLAYER_HIT_DOWN   = u(`${C}/Hit_Base/Hit_Down-Sheet.png`);     // 256×64 = 4f
export const PLAYER_HIT_SIDE   = u(`${C}/Hit_Base/Hit_Side-Sheet.png`);
export const PLAYER_HIT_UP     = u(`${C}/Hit_Base/Hit_Up-Sheet.png`);
export const PLAYER_DEATH_DOWN = u(`${C}/Death_Base/Death_Down-Sheet.png`); // 512×64 = 8f
export const PLAYER_COLLECT_DOWN = u(`${C}/Collect_Base/Collect_Down-Sheet.png`); // 512×64 = 8f
export const PLAYER_COLLECT_SIDE = u(`${C}/Collect_Base/Collect_Side-Sheet.png`);

// ─── NPCs — Idle 128×32 (4f@32), Run 384×64 (6f@64) ─────────────────────────
export const NPC_KNIGHT_IDLE  = u("Entities/Npc's/Knight/Idle/Idle-Sheet.png");
export const NPC_KNIGHT_RUN   = u("Entities/Npc's/Knight/Run/Run-Sheet.png");
export const NPC_ROGUE_IDLE   = u("Entities/Npc's/Rogue/Idle/Idle-Sheet.png");
export const NPC_ROGUE_RUN    = u("Entities/Npc's/Rogue/Run/Run-Sheet.png");
export const NPC_WIZZARD_IDLE = u("Entities/Npc's/Wizzard/Idle/Idle-Sheet.png");
export const NPC_WIZZARD_RUN  = u("Entities/Npc's/Wizzard/Run/Run-Sheet.png");

// ─── Mobs ─────────────────────────────────────────────────────────────────────
// Idle: 128×32 = 4 frames @ 32×32
// Run:  384×64 = 6 frames @ 64×64
// Death varies per mob (see below)

// Orc Base — Death 384×64 = 6f@64
export const ORC_IDLE  = u('Entities/Mobs/Orc Crew/Orc/Idle/Idle-Sheet.png');
export const ORC_RUN   = u('Entities/Mobs/Orc Crew/Orc/Run/Run-Sheet.png');
export const ORC_DEATH = u('Entities/Mobs/Orc Crew/Orc/Death/Death-Sheet.png');

// Orc Rogue — Death 384×64 = 6f@64
export const ORC_ROGUE_IDLE  = u('Entities/Mobs/Orc Crew/Orc - Rogue/Idle/Idle-Sheet.png');
export const ORC_ROGUE_RUN   = u('Entities/Mobs/Orc Crew/Orc - Rogue/Run/Run-Sheet.png');
export const ORC_ROGUE_DEATH = u('Entities/Mobs/Orc Crew/Orc - Rogue/Death/Death-Sheet.png');

// Orc Shaman — Death 448×64 = 7f@64
export const ORC_SHAMAN_IDLE  = u('Entities/Mobs/Orc Crew/Orc - Shaman/Idle/Idle-Sheet.png');
export const ORC_SHAMAN_RUN   = u('Entities/Mobs/Orc Crew/Orc - Shaman/Run/Run-Sheet.png');
export const ORC_SHAMAN_DEATH = u('Entities/Mobs/Orc Crew/Orc - Shaman/Death/Death-Sheet.png');

// Orc Warrior — Death 576×80 = 7f@80×80 (special)
export const ORC_WARRIOR_IDLE  = u('Entities/Mobs/Orc Crew/Orc - Warrior/Idle/Idle-Sheet.png');
export const ORC_WARRIOR_RUN   = u('Entities/Mobs/Orc Crew/Orc - Warrior/Run/Run-Sheet.png');
export const ORC_WARRIOR_DEATH = u('Entities/Mobs/Orc Crew/Orc - Warrior/Death/Death-Sheet.png');

// Skeleton Base — Death 768×64 = 12f@64
export const SKEL_IDLE  = u('Entities/Mobs/Skeleton Crew/Skeleton - Base/Idle/Idle-Sheet.png');
export const SKEL_RUN   = u('Entities/Mobs/Skeleton Crew/Skeleton - Base/Run/Run-Sheet.png');
export const SKEL_DEATH = u('Entities/Mobs/Skeleton Crew/Skeleton - Base/Death/Death-Sheet.png');

// Skeleton Mage — Death 384×64 = 6f@64
export const SKEL_MAGE_IDLE  = u('Entities/Mobs/Skeleton Crew/Skeleton - Mage/Idle/Idle-Sheet.png');
export const SKEL_MAGE_RUN   = u('Entities/Mobs/Skeleton Crew/Skeleton - Mage/Run/Run-Sheet.png');
export const SKEL_MAGE_DEATH = u('Entities/Mobs/Skeleton Crew/Skeleton - Mage/Death/Death-Sheet.png');

// Skeleton Rogue — Death 384×32 = 12f@32
export const SKEL_ROGUE_IDLE  = u('Entities/Mobs/Skeleton Crew/Skeleton - Rogue/Idle/Idle-Sheet.png');
export const SKEL_ROGUE_RUN   = u('Entities/Mobs/Skeleton Crew/Skeleton - Rogue/Run/Run-Sheet.png');
export const SKEL_ROGUE_DEATH = u('Entities/Mobs/Skeleton Crew/Skeleton - Rogue/Death/Death-Sheet.png');

// Skeleton Warrior — Death 384×48 = 8f@48
export const SKEL_WARRIOR_IDLE  = u('Entities/Mobs/Skeleton Crew/Skeleton - Warrior/Idle/Idle-Sheet.png');
export const SKEL_WARRIOR_RUN   = u('Entities/Mobs/Skeleton Crew/Skeleton - Warrior/Run/Run-Sheet.png');
export const SKEL_WARRIOR_DEATH = u('Entities/Mobs/Skeleton Crew/Skeleton - Warrior/Death/Death-Sheet.png');

// ─── Loader ───────────────────────────────────────────────────────────────────
const _cache = new Map();

export function loadImg(src) {
  if (_cache.has(src)) return _cache.get(src);
  const p = new Promise(res => {
    const img = new Image();
    img.onload  = () => res(img);
    img.onerror = () => { console.warn('Missing asset:', src); res(null); };
    img.src = src;
  });
  _cache.set(src, p);
  return p;
}

export async function loadAll(map) {
  const entries = Object.entries(map);
  const imgs    = await Promise.all(entries.map(([, src]) => loadImg(src)));
  return Object.fromEntries(entries.map(([k], i) => [k, imgs[i]]));
}
