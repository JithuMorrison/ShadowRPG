/**
 * worldgen.js — Server-side procedural world chunk generator
 * Ported from world.jsx noise engine for server use.
 *
 * Generates 16×16 chunks of tiles using deterministic Perlin noise.
 * Each tile maps to existing spritesheet tile IDs (ft_*, wt_*) and
 * natural props (tree1, v_bush_*, rock, etc.) that TileRenderer supports.
 */

const CHUNK_SIZE = 16;

/* ============================================================
   1. NOISE ENGINE
   ============================================================ */

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPermutation(seed) {
  const rand = mulberry32(seed >>> 0);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  return perm;
}

const permCache = new Map();
function getPerm(seed, channel) {
  const key = (seed * 131 + channel) >>> 0;
  if (!permCache.has(key)) {
    permCache.set(key, buildPermutation((seed * 2654435761 ^ (channel * 40503)) >>> 0));
  }
  return permCache.get(key);
}

const GRAD = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];
function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function lerp(a, b, t) { return a + t * (b - a); }
function gradDot(hash, x, y) {
  const g = GRAD[hash & 7];
  return g[0] * x + g[1] * y;
}
function perlin2(x, y, perm) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
  const xf = x - Math.floor(x), yf = y - Math.floor(y);
  const u = fade(xf), v = fade(yf);
  const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1];
  const ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
  const x1 = lerp(gradDot(aa, xf, yf), gradDot(ba, xf - 1, yf), u);
  const x2 = lerp(gradDot(ab, xf, yf - 1), gradDot(bb, xf - 1, yf - 1), u);
  return lerp(x1, x2, v);
}

function fbm(x, y, perm, opts) {
  const octaves = (opts && opts.octaves) || 4;
  const lacunarity = (opts && opts.lacunarity) || 2;
  const gain = (opts && opts.gain) || 0.5;
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += perlin2(x * freq, y * freq, perm) * amp;
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return norm > 0 ? sum / norm : 0;
}

function ridgedFbm(x, y, perm, opts) {
  const octaves = (opts && opts.octaves) || 4;
  const lacunarity = (opts && opts.lacunarity) || 2;
  const gain = (opts && opts.gain) || 0.5;
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(perlin2(x * freq, y * freq, perm));
    n = n * n;
    sum += n * amp;
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return norm > 0 ? (sum / norm) * 2 - 1 : 0;
}

function domainWarp(x, y, perm, strength) {
  const wx = fbm(x + 11.7, y - 3.2, perm, { octaves: 3 });
  const wy = fbm(x - 7.1, y + 9.4, perm, { octaves: 3 });
  return [x + wx * strength, y + wy * strength];
}

function hash2i(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ============================================================
   2. WORLD LAYERS (pure functions of global tile coords)
   ============================================================ */

const SEA_LEVEL = 0;

function getContinent(gx, gy, seed) {
  let c = fbm(gx * 0.0022, gy * 0.0022, getPerm(seed, 1), { octaves: 5, lacunarity: 2.15, gain: 0.5 });
  // Bias near spawn (0,0) to ensure player starts on land
  const distFromSpawn = Math.sqrt(gx * gx + gy * gy);
  const spawnBias = Math.max(0, 1 - distFromSpawn / 200) * 0.3;
  c += spawnBias;
  return c;
}

function getElevation(gx, gy, seed) {
  const c = getContinent(gx, gy, seed);
  let elev = c * 0.75;
  if (c > -0.08) {
    const [wx, wy] = domainWarp(gx * 0.012, gy * 0.012, getPerm(seed, 3), 0.8);
    const ridge = ridgedFbm(wx, wy, getPerm(seed, 2), { octaves: 5, lacunarity: 2.05, gain: 0.55 });
    const landFactor = smoothstep(-0.08, 0.25, c);
    elev += ridge * 0.5 * landFactor;
  }
  const detail = fbm(gx * 0.035, gy * 0.035, getPerm(seed, 4), { octaves: 3 });
  elev += detail * 0.06;
  return clamp(elev, -1, 1);
}

function getTemperature(gx, gy, seed, elevation) {
  const POLE_DIST = 8000;
  const lat = clamp(Math.abs(gy) / POLE_DIST, 0, 1);
  let t = 1 - lat * 2;
  const wobble = fbm(gx * 0.004, gy * 0.004, getPerm(seed, 10), { octaves: 3 }) * 0.25;
  t += wobble;
  t -= Math.max(0, elevation) * 0.5;
  return clamp(t, -1, 1);
}

function getMoisture(gx, gy, seed, elevation) {
  const raw = fbm(gx * 0.006, gy * 0.006, getPerm(seed, 11), { octaves: 4 });
  let m = raw * 0.85 + 0.5;
  if (elevation < 0.06 && elevation > -0.1) m += 0.15;
  return clamp(m, 0, 1);
}

function getRiverValue(gx, gy, seed) {
  const [wx, wy] = domainWarp(gx * 0.02, gy * 0.02, getPerm(seed, 5), 0.6);
  const n = fbm(wx, wy, getPerm(seed, 6), { octaves: 2, lacunarity: 2, gain: 0.5 });
  return Math.abs(n);
}

/* ============================================================
   3. BIOME TABLE
   ============================================================ */

const B = {};
const BIOME_LIST = [
  ['DEEP_OCEAN',     0,    []],
  ['OCEAN',          0,    []],
  ['ROCKY_SHORE',    0.02, ['stone_small']],
  ['BEACH',          0.015,['stone_small', 'log']],
  ['RIVER',          0,    []],
  ['LAKE',           0,    []],
  ['MARSH',          0.14, ['dead_bush', 'mushroom']],
  ['SWAMP',          0.16, ['tree_dead', 'mushroom']],
  ['PLAINS',         0.05, ['flower', 'bush']],
  ['GRASSLAND',      0.06, ['flower', 'bush']],
  ['FOREST',         0.22, ['tree_oak', 'tree_birch']],
  ['DENSE_FOREST',   0.38, ['tree_oak', 'tree_pine', 'tree_birch']],
  ['JUNGLE',         0.34, ['tree_palm', 'tree_oak']],
  ['SAVANNAH',       0.04, ['tree_palm', 'bush']],
  ['DESERT',         0.025,['cactus', 'rock']],
  ['ROCKY_DESERT',   0.03, ['rock', 'dead_bush']],
  ['OASIS',          0.3,  ['tree_palm']],
  ['SNOW_PLAINS',    0.03, ['tree_pine', 'rock']],
  ['TUNDRA',         0.025,['dead_bush', 'rock']],
  ['GLACIER',        0.008,['rock']],
  ['MOUNTAINS',      0.1,  ['rock', 'stone_small']],
  ['HIGH_MOUNTAINS', 0.05, ['rock']],
  ['VOLCANO',        0.06, ['rock']],
  ['CANYON',         0.06, ['rock', 'dead_bush']],
];
BIOME_LIST.forEach((row, i) => { B[row[0]] = i; });

const BIOME_DEFS = BIOME_LIST.map(([key, objectDensity, objectKinds]) => ({
  key, objectDensity, objectKinds,
}));

function classifyBiome(gx, gy, seed, elevation, temperature, moisture, isRiver, isLake) {
  if (elevation < -0.32) return B.DEEP_OCEAN;
  if (elevation < SEA_LEVEL) return B.OCEAN;
  if (isLake) return B.LAKE;
  if (isRiver) return B.RIVER;

  const coastBand = SEA_LEVEL + 0.035;
  if (elevation < coastBand) return temperature < -0.25 ? B.ROCKY_SHORE : B.BEACH;

  if (elevation > 0.72) {
    const regionalRarity = hash2i(Math.floor(gx / 40), Math.floor(gy / 40), seed + 7001);
    if (regionalRarity > 0.95) return B.VOLCANO;
    return temperature < -0.1 ? B.HIGH_MOUNTAINS : B.MOUNTAINS;
  }
  if (elevation > 0.5) {
    if (temperature < -0.35) return B.GLACIER;
    if (moisture < 0.22 && temperature > 0.1) return B.CANYON;
    return B.MOUNTAINS;
  }

  if (temperature < -0.35) return moisture > 0.5 ? B.SNOW_PLAINS : B.TUNDRA;
  if (temperature < -0.05) {
    if (moisture < 0.3) return B.TUNDRA;
    if (moisture < 0.55) return B.PLAINS;
    if (moisture < 0.75) return B.FOREST;
    return B.DENSE_FOREST;
  }
  if (temperature < 0.3) {
    if (moisture < 0.2) return B.DESERT;
    if (moisture < 0.4) return B.ROCKY_DESERT;
    if (moisture < 0.6) return B.GRASSLAND;
    if (moisture < 0.8) return B.FOREST;
    return B.SWAMP;
  }
  // hot
  if (moisture < 0.18) {
    const oasisRoll = hash2i(gx, gy, seed + 8002);
    return oasisRoll > 0.997 ? B.OASIS : B.DESERT;
  }
  if (moisture < 0.38) return B.ROCKY_DESERT;
  if (moisture < 0.55) return B.SAVANNAH;
  if (moisture < 0.75) return B.JUNGLE;
  return moisture < 0.88 ? B.SWAMP : B.MARSH;
}

function sampleTile(gx, gy, seed) {
  const elevation = getElevation(gx, gy, seed);
  const temperature = getTemperature(gx, gy, seed, elevation);
  let moisture = getMoisture(gx, gy, seed, elevation);
  let isRiver = false, isLake = false;

  if (elevation > SEA_LEVEL + 0.01 && elevation < 0.62) {
    const riverVal = getRiverValue(gx, gy, seed);
    const widthN = fbm(gx * 0.0015, gy * 0.0015, getPerm(seed, 12), { octaves: 2 }) * 0.5 + 0.5;
    const threshold = 0.0025 + widthN * 0.006;
    isRiver = riverVal < threshold;
    if (isRiver) moisture = clamp(moisture + 0.25, 0, 1);
  }
  if (!isRiver && elevation > SEA_LEVEL + 0.01 && elevation < 0.3) {
    const basin = fbm(gx * 0.012, gy * 0.012, getPerm(seed, 13), { octaves: 3 }) * 0.5 + 0.5;
    isLake = basin > 0.66 && elevation < 0.2;
    if (isLake) moisture = clamp(moisture + 0.3, 0, 1);
  }

  const biomeId = classifyBiome(gx, gy, seed, elevation, temperature, moisture, isRiver, isLake);
  return { biomeId };
}

/* ============================================================
   4. BIOME → TILE ID MAPPING
   ============================================================ */

// Maps biome keys to floor/water tile IDs from the existing spritesheets
const BIOME_TILE_MAP = {
  DEEP_OCEAN:     { tiles: ['wt_10_0'], isWater: true },
  OCEAN:          { tiles: ['wt_10_0'], isWater: true },
  ROCKY_SHORE:    { tiles: ['ft_12_10', 'ft_11_10'] },
  BEACH:          { tiles: ['ft_7_10', 'ft_7_11', 'ft_6_10'] },
  RIVER:          { tiles: ['wt_10_0'], isWater: true },
  LAKE:           { tiles: ['wt_10_0'], isWater: true },
  MARSH:          { tiles: ['ft_2_11', 'ft_3_11'] },
  SWAMP:          { tiles: ['ft_2_11', 'ft_3_11'] },
  PLAINS:         { tiles: ['ft_1_0', 'ft_2_10', 'ft_3_10'] },
  GRASSLAND:      { tiles: ['ft_2_10', 'ft_1_10', 'ft_3_10'] },
  FOREST:         { tiles: ['ft_2_10', 'ft_2_11', 'ft_1_10'] },
  DENSE_FOREST:   { tiles: ['ft_2_11', 'ft_2_10', 'ft_3_11'] },
  JUNGLE:         { tiles: ['ft_2_11', 'ft_3_11', 'ft_2_10'] },
  SAVANNAH:       { tiles: ['ft_7_10', 'ft_2_10', 'ft_6_10'] },
  DESERT:         { tiles: ['ft_7_10', 'ft_7_11', 'ft_6_10'] },
  ROCKY_DESERT:   { tiles: ['ft_7_10', 'ft_12_10'] },
  OASIS:          { tiles: ['ft_2_10', 'ft_1_10'] },
  SNOW_PLAINS:    { tiles: ['ft_17_0', 'ft_17_2', 'ft_16_0'] },
  TUNDRA:         { tiles: ['ft_17_0', 'ft_16_0'] },
  GLACIER:        { tiles: ['ft_17_0', 'ft_17_2'] },
  MOUNTAINS:      { tiles: ['ft_12_10', 'ft_12_11', 'ft_11_10'] },
  HIGH_MOUNTAINS: { tiles: ['ft_12_10', 'ft_13_10'] },
  VOLCANO:        { tiles: ['ft_12_10', 'ft_12_11'] },
  CANYON:         { tiles: ['ft_7_10', 'ft_12_10'] },
};

/* ============================================================
   5. BIOME OBJECT → GAME PROP MAPPING
   ============================================================ */

// Maps world.jsx object kinds to actual game prop IDs that TileRenderer supports
const PROP_MAP = {
  tree_oak:    ['tree1'],
  tree_birch:  ['tree2'],
  tree_pine:   ['v_tree_pine_1', 'v_tree_pine_2', 'v_tree_pine_3', 'v_tree_pine_4', 'v_tree_pine_5'],
  tree_palm:   ['v_tree_tall_1', 'v_tree_tall_2', 'v_tree_tall_3', 'v_tree_tall_4'],
  tree_dead:   ['tree3'],
  bush:        ['v_bush_1', 'v_bush_2', 'v_bush_3', 'v_bush_4'],
  flower:      ['v_flower_1', 'v_flower_2', 'v_flower_3'],
  cactus:      ['rock'],
  dead_bush:   ['v_plant_1', 'v_plant_2', 'v_plant_3', 'v_plant_4', 'v_plant_5'],
  mushroom:    ['v_plant_2', 'v_plant_3'],
  rock:        ['rock'],
  stone_small: ['rock'],
  log:         [],     // skip
  ruins:       [],     // skip
};

function pickObjectKind(def, gx, gy, seed) {
  const r = hash2i(gx, gy, seed + 777);
  const kinds = def.objectKinds;
  if (!kinds.length) return null;
  const idx = Math.min(kinds.length - 1, Math.floor(r * kinds.length));
  return kinds[idx];
}

/* ============================================================
   6. CHUNK GENERATOR
   ============================================================ */

/**
 * Generate tiles for a 16×16 chunk at chunk coordinates (cx, cy).
 * Returns an object: { "gx,gy": { tile, prop }, ... }
 * Compatible with WorldStore and existing chunk JSON format.
 */
export function generateChunkTiles(cx, cy, seed) {
  const tiles = {};

  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const gx = cx * CHUNK_SIZE + lx;
      const gy = cy * CHUNK_SIZE + ly;
      const sample = sampleTile(gx, gy, seed);
      const biomeDef = BIOME_DEFS[sample.biomeId];
      const biomeKey = biomeDef.key;

      // Pick floor tile from biome mapping
      const mapping = BIOME_TILE_MAP[biomeKey] || { tiles: ['ft_2_10'] };
      const tileChoices = mapping.tiles;
      const tileIdx = Math.floor(hash2i(gx, gy, seed + 9999) * tileChoices.length);
      const tile = tileChoices[Math.min(tileIdx, tileChoices.length - 1)];

      // Possibly place a natural prop based on biome density
      let prop = null;
      if (biomeDef.objectDensity > 0 && biomeDef.objectKinds.length > 0) {
        const r = hash2i(gx, gy, seed + 911);
        if (r < biomeDef.objectDensity) {
          const kind = pickObjectKind(biomeDef, gx, gy, seed);
          if (kind) {
            const propChoices = PROP_MAP[kind];
            if (propChoices && propChoices.length > 0) {
              const propIdx = Math.floor(hash2i(gx, gy, seed + 555) * propChoices.length);
              prop = propChoices[Math.min(propIdx, propChoices.length - 1)];
            }
          }
        }
      }

      tiles[`${gx},${gy}`] = { tile, prop };
    }
  }

  return tiles;
}
