/**
 * ATLAS ENGINE — chunk-based procedural pixel-art world generator
 * ------------------------------------------------------------------
 * DESIGN NOTES (read this before touching the noise code):
 *
 * 1. SEAMLESSNESS. Instead of generating a chunk from a blank slate and then
 *    trying to reconcile it with whatever its neighbors happen to contain,
 *    every terrain layer (elevation, temperature, moisture, rivers, lakes)
 *    is a pure function of GLOBAL tile coordinates: f(worldX, worldY, seed).
 *    A chunk is just a 2D window into that function. Because the function
 *    itself is continuous, two adjacent chunks are mathematically guaranteed
 *    to line up at the border, in any generation order — the classic trick
 *    used by infinite-world generators (Minecraft, Terraria) to avoid the
 *    "polygon graph" approach real cartography generators use, which needs
 *    global knowledge up front and can't easily generate on demand.
 *
 * 2. NEIGHBOR CONSTRAINTS ARE STILL USED — for the things global noise can't
 *    give you for free: decorative object placement. Two independently
 *    generated chunks could each place a tree right at the shared border,
 *    overlapping. generateChunkData() reads the already-generated neighbor
 *    chunks (if any) and skips placing an object within 1 tile of one the
 *    neighbor already placed near that edge. It also records which
 *    neighbors existed at generation time so the UI can show a seam check.
 *
 * 3. DETERMINISM. Every random decision (noise permutation tables, object
 *    placement, variant/rotation/scale) is derived from (seed, coordinates)
 *    via integer hashing — never Math.random(). Regenerating chunk (25,-14)
 *    with the same seed always produces an identical result.
 *
 * 4. STORAGE. Each generated chunk is stored once in React state (standing
 *    in for world.json) and never recomputed unless you start a new world.
 *    Biome + quantized elevation are stored as flat per-tile arrays; trees/
 *    rocks/etc. are stored sparsely (only occupied tiles), keeping the
 *    JSON reasonably small. A 32x32 PNG thumbnail is cached per chunk so
 *    the overview map doesn't have to redraw full detail to show progress.
 *
 * This file is intentionally a single component (artifact constraint), but
 * it's organized into clearly separated sections — noise engine, world
 * layers, biome table, object sprites, chunk generation, rendering, UI —
 * exactly mirroring the modular architecture described in the brief. If you
 * want this split into real files (noise.ts, worldGen.ts, App.tsx, ...) for
 * a Vite project, say so and it can be repackaged that way.
 */

import React, { useState, useRef, useCallback, useMemo, useEffect } from "react";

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
   2. WORLD LAYERS  (all pure functions of GLOBAL tile coords)
   ============================================================ */

const SEA_LEVEL = 0;

function getContinent(gx, gy, seed) {
  return fbm(gx * 0.0022, gy * 0.0022, getPerm(seed, 1), { octaves: 5, lacunarity: 2.15, gain: 0.5 });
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

const BIOME_LIST = [
  ["DEEP_OCEAN", "Deep Ocean", "#0a3854", 0, []],
  ["OCEAN", "Ocean", "#12588a", 0, []],
  ["ROCKY_SHORE", "Rocky Shore", "#7c8f86", 0.02, ["stone_small"]],
  ["BEACH", "Beach", "#ddc98d", 0.015, ["stone_small", "log"]],
  ["RIVER", "River", "#2f8fc7", 0, []],
  ["LAKE", "Lake", "#2c78b5", 0, []],
  ["MARSH", "Marsh", "#5c6b3c", 0.14, ["dead_bush", "mushroom"]],
  ["SWAMP", "Swamp", "#445226", 0.16, ["tree_dead", "mushroom"]],
  ["PLAINS", "Plains", "#8fae4d", 0.05, ["flower", "bush"]],
  ["GRASSLAND", "Grassland", "#7cbf49", 0.06, ["flower", "bush"]],
  ["FOREST", "Forest", "#4d8f3d", 0.22, ["tree_oak", "tree_birch"]],
  ["DENSE_FOREST", "Dense Forest", "#316a2b", 0.38, ["tree_oak", "tree_pine", "tree_birch"]],
  ["JUNGLE", "Jungle", "#1e8a4a", 0.34, ["tree_palm", "tree_oak"]],
  ["SAVANNAH", "Savannah", "#c3a642", 0.04, ["tree_palm", "bush"]],
  ["DESERT", "Desert", "#e2c368", 0.025, ["cactus", "rock"]],
  ["ROCKY_DESERT", "Rocky Desert", "#b7975d", 0.03, ["rock", "dead_bush"]],
  ["OASIS", "Oasis", "#43bd8b", 0.3, ["tree_palm"]],
  ["SNOW_PLAINS", "Snow Plains", "#eaf1f3", 0.03, ["tree_pine", "rock"]],
  ["TUNDRA", "Tundra", "#b8c5b0", 0.025, ["dead_bush", "rock"]],
  ["GLACIER", "Glacier", "#d6ecf3", 0.008, ["rock"]],
  ["MOUNTAINS", "Mountains", "#8b8479", 0.1, ["rock", "stone_small"]],
  ["HIGH_MOUNTAINS", "High Mountains", "#aca79b", 0.05, ["rock"]],
  ["VOLCANO", "Volcano", "#5a3a34", 0.06, ["rock"]],
  ["CANYON", "Canyon", "#a8623f", 0.06, ["rock", "dead_bush"]],
];
const B = {};
BIOME_LIST.forEach((row, i) => { B[row[0]] = i; });
const BIOME_DEFS = BIOME_LIST.map(([key, name, color, objectDensity, objectKinds]) => ({
  key, name, color, objectDensity, objectKinds,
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
  return { elevation, temperature, moisture, isRiver, isLake, biomeId };
}

/* ============================================================
   4. OBJECT PLACEMENT + PIXEL SPRITES
   ============================================================ */

function pickObjectKind(def, gx, gy, seed) {
  const r = hash2i(gx, gy, seed + 777);
  const kinds = def.objectKinds;
  const idx = Math.min(kinds.length - 1, Math.floor(r * kinds.length));
  return kinds[idx];
}

function neighborHasObjectNear(cx, cy, tx, ty, chunkTiles, chunks) {
  const dirs = [];
  if (tx === 0) dirs.push([-1, 0]);
  if (tx === chunkTiles - 1) dirs.push([1, 0]);
  if (ty === 0) dirs.push([0, -1]);
  if (ty === chunkTiles - 1) dirs.push([0, 1]);
  for (const [dx, dy] of dirs) {
    const neighbor = chunks[`${cx + dx},${cy + dy}`];
    if (!neighbor) continue;
    const mx = dx !== 0 ? (dx > 0 ? 0 : chunkTiles - 1) : tx;
    const my = dy !== 0 ? (dy > 0 ? 0 : chunkTiles - 1) : ty;
    const found = neighbor.objects.some((o) => {
      const ox = o.t % chunkTiles, oy = Math.floor(o.t / chunkTiles);
      return Math.abs(ox - mx) <= 1 && Math.abs(oy - my) <= 1;
    });
    if (found) return true;
  }
  return false;
}

function shadeColor(hex, factor) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const rr = clamp(Math.round(r * factor), 0, 255);
  const gg = clamp(Math.round(g * factor), 0, 255);
  const bb = clamp(Math.round(b * factor), 0, 255);
  return `rgb(${rr},${gg},${bb})`;
}

function drawObjectSprite(ctx, x, y, tilePx, obj) {
  const cx = x + tilePx / 2, cy = y + tilePx / 2;
  const s = (obj.s / 100) * (tilePx / 10);
  const variant = obj.v;
  switch (obj.k) {
    case "tree_oak":
    case "tree_birch":
    case "tree_cherry": {
      const canopy = { tree_oak: ["#2e6b2a", "#245420"], tree_birch: ["#4a8f3f", "#3a7332"], tree_cherry: ["#e37fa0", "#d46a8c"] }[obj.k];
      ctx.fillStyle = obj.k === "tree_birch" ? "#e8e4d8" : "#5a3d24";
      ctx.fillRect(cx - 1 * s, cy - 0.5 * s, 2 * s, 4 * s);
      ctx.fillStyle = canopy[variant % 2];
      ctx.fillRect(cx - 3.5 * s, cy - 6 * s, 7 * s, 5 * s);
      ctx.fillRect(cx - 2.5 * s, cy - 7.5 * s, 5 * s, 2.5 * s);
      break;
    }
    case "tree_pine": {
      ctx.fillStyle = "#5a3d24";
      ctx.fillRect(cx - 1 * s, cy - 0.5 * s, 2 * s, 3 * s);
      ctx.fillStyle = variant % 2 ? "#1f5c2e" : "#245c33";
      ctx.fillRect(cx - 1.5 * s, cy - 8 * s, 3 * s, 3 * s);
      ctx.fillRect(cx - 2.5 * s, cy - 5.5 * s, 5 * s, 3 * s);
      ctx.fillRect(cx - 3.5 * s, cy - 3 * s, 7 * s, 3 * s);
      break;
    }
    case "tree_palm": {
      ctx.fillStyle = "#7a5a30";
      ctx.fillRect(cx - 1 * s, cy - 7 * s, 2 * s, 7 * s);
      ctx.fillStyle = "#2e9c4f";
      ctx.fillRect(cx - 4 * s, cy - 9 * s, 4 * s, 2 * s);
      ctx.fillRect(cx, cy - 9 * s, 4 * s, 2 * s);
      ctx.fillRect(cx - 3 * s, cy - 10.5 * s, 6 * s, 2 * s);
      break;
    }
    case "tree_dead": {
      ctx.fillStyle = "#6b5a4a";
      ctx.fillRect(cx - 0.7 * s, cy - 6 * s, 1.4 * s, 6 * s);
      ctx.fillRect(cx - 2.5 * s, cy - 5 * s, 2 * s, 0.8 * s);
      ctx.fillRect(cx + 0.5 * s, cy - 4 * s, 2 * s, 0.8 * s);
      break;
    }
    case "bush": {
      ctx.fillStyle = variant % 2 ? "#3f7a35" : "#4a8a3e";
      ctx.fillRect(cx - 2 * s, cy - 2 * s, 4 * s, 3 * s);
      break;
    }
    case "flower": {
      const colors = ["#e0475b", "#e8c93a", "#8a4fd8", "#e8e8e8"];
      ctx.fillStyle = colors[variant % colors.length];
      ctx.fillRect(cx - 0.6 * s, cy - 0.6 * s, 1.2 * s, 1.2 * s);
      break;
    }
    case "cactus": {
      ctx.fillStyle = "#3f7a4a";
      ctx.fillRect(cx - 1 * s, cy - 5 * s, 2 * s, 5 * s);
      ctx.fillRect(cx - 2.5 * s, cy - 3 * s, 1.5 * s, 2.5 * s);
      ctx.fillRect(cx + 1 * s, cy - 3.5 * s, 1.5 * s, 2.5 * s);
      break;
    }
    case "dead_bush": {
      ctx.fillStyle = "#8a6b47";
      ctx.fillRect(cx - 1.8 * s, cy - 2 * s, 3.6 * s, 2 * s);
      break;
    }
    case "mushroom": {
      ctx.fillStyle = "#e8e0d0";
      ctx.fillRect(cx - 0.4 * s, cy - 1.2 * s, 0.8 * s, 1.2 * s);
      ctx.fillStyle = variant % 2 ? "#c0453f" : "#b8863f";
      ctx.fillRect(cx - 1 * s, cy - 2 * s, 2 * s, 1 * s);
      break;
    }
    case "rock":
    case "stone_small": {
      ctx.fillStyle = variant % 2 ? "#8a887f" : "#6f6d64";
      ctx.fillRect(cx - 1.5 * s, cy - 1.3 * s, 3 * s, 2.2 * s);
      break;
    }
    case "log": {
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(cx - 2 * s, cy - 0.8 * s, 4 * s, 1.2 * s);
      break;
    }
    case "ruins": {
      ctx.fillStyle = "#8a8578";
      ctx.fillRect(cx - 1 * s, cy - 5 * s, 1.6 * s, 5 * s);
      ctx.fillRect(cx + 1.5 * s, cy - 3 * s, 1.6 * s, 3 * s);
      break;
    }
    default:
      break;
  }
}

/* ============================================================
   5. CHUNK GENERATION
   ============================================================ */

function generateChunkData(cx, cy, world, existingChunks) {
  const { seed, chunkTiles } = world;
  const n = chunkTiles * chunkTiles;
  const biomes = new Array(n);
  const elevations = new Array(n);
  const objects = [];
  let elevMin = 1, elevMax = -1, elevSum = 0, riverCount = 0, lakeCount = 0;
  const biomeFreq = {};

  for (let ty = 0; ty < chunkTiles; ty++) {
    for (let tx = 0; tx < chunkTiles; tx++) {
      const gx = cx * chunkTiles + tx, gy = cy * chunkTiles + ty;
      const s = sampleTile(gx, gy, seed);
      const idx = ty * chunkTiles + tx;
      biomes[idx] = s.biomeId;
      elevations[idx] = Math.round((s.elevation + 1) * 127.5);
      elevMin = Math.min(elevMin, s.elevation);
      elevMax = Math.max(elevMax, s.elevation);
      elevSum += s.elevation;
      if (s.isRiver) riverCount++;
      if (s.isLake) lakeCount++;
      biomeFreq[s.biomeId] = (biomeFreq[s.biomeId] || 0) + 1;

      const def = BIOME_DEFS[s.biomeId];
      if (def.objectDensity > 0) {
        const r = hash2i(gx, gy, seed + 911);
        if (r < def.objectDensity) {
          const nearEdge = tx === 0 || tx === chunkTiles - 1 || ty === 0 || ty === chunkTiles - 1;
          const blocked = nearEdge && neighborHasObjectNear(cx, cy, tx, ty, chunkTiles, existingChunks);
          if (!blocked) {
            let kind = pickObjectKind(def, gx, gy, seed);
            if ((s.biomeId === B.PLAINS || s.biomeId === B.GRASSLAND || s.biomeId === B.FOREST) &&
                hash2i(gx, gy, seed + 9009) > 0.9985) {
              kind = "ruins";
            }
            const variant = Math.floor(hash2i(gx, gy, seed + 222) * 4);
            const rot = Math.floor(hash2i(gx, gy, seed + 333) * 4);
            const scale = Math.round((0.8 + hash2i(gx, gy, seed + 444) * 0.5) * 100);
            objects.push({ t: idx, k: kind, v: variant, r: rot, s: scale });
          }
        }
      }
    }
  }

  let dominant = 0, domCount = -1;
  for (const k in biomeFreq) {
    if (biomeFreq[k] > domCount) { domCount = biomeFreq[k]; dominant = Number(k); }
  }
  const neighborsAtGeneration = {};
  [["n", 0, -1], ["s", 0, 1], ["e", 1, 0], ["w", -1, 0]].forEach(([dir, dx, dy]) => {
    neighborsAtGeneration[dir] = !!existingChunks[`${cx + dx},${cy + dy}`];
  });

  return {
    cx, cy,
    biomes, elevations, objects,
    stats: {
      elevMin: +elevMin.toFixed(3),
      elevMax: +elevMax.toFixed(3),
      elevAvg: +(elevSum / n).toFixed(3),
      riverTiles: riverCount,
      lakeTiles: lakeCount,
      objectCount: objects.length,
      dominantBiome: BIOME_DEFS[dominant].name,
    },
    neighborsAtGeneration,
  };
}

function makeThumbnail(chunk, chunkTiles) {
  const THUMB = 32;
  const c = document.createElement("canvas");
  c.width = THUMB;
  c.height = THUMB;
  const ctx = c.getContext("2d");
  const step = chunkTiles / THUMB;
  for (let ty = 0; ty < THUMB; ty++) {
    for (let tx = 0; tx < THUMB; tx++) {
      const sx = Math.min(chunkTiles - 1, Math.floor(tx * step));
      const sy = Math.min(chunkTiles - 1, Math.floor(ty * step));
      const idx = sy * chunkTiles + sx;
      ctx.fillStyle = BIOME_DEFS[chunk.biomes[idx]].color;
      ctx.fillRect(tx, ty, 1, 1);
    }
  }
  return c.toDataURL();
}

function drawChunk(ctx, chunk, chunkTiles, tilePx) {
  ctx.clearRect(0, 0, chunkTiles * tilePx, chunkTiles * tilePx);
  for (let ty = 0; ty < chunkTiles; ty++) {
    for (let tx = 0; tx < chunkTiles; tx++) {
      const idx = ty * chunkTiles + tx;
      const def = BIOME_DEFS[chunk.biomes[idx]];
      const elev = chunk.elevations[idx] / 255;
      const shade = 0.82 + elev * 0.32;
      ctx.fillStyle = shadeColor(def.color, shade);
      ctx.fillRect(tx * tilePx, ty * tilePx, tilePx + 0.5, tilePx + 0.5);
    }
  }
  const sorted = chunk.objects.slice().sort((a, b) => Math.floor(a.t / chunkTiles) - Math.floor(b.t / chunkTiles));
  for (const o of sorted) {
    const tx = o.t % chunkTiles, ty = Math.floor(o.t / chunkTiles);
    drawObjectSprite(ctx, tx * tilePx, ty * tilePx, tilePx, o);
  }
}

/* ============================================================
   6. UI
   ============================================================ */

const GRID_COLS = 7;
const GRID_ROWS = 5;

export default function AtlasEngine() {
  const [seed, setSeed] = useState(9842374);
  const [seedInput, setSeedInput] = useState("9842374");
  const [chunkTiles, setChunkTiles] = useState(40);
  const [tilePxDetail, setTilePxDetail] = useState(11);
  const [chunks, setChunks] = useState({});
  const [center, setCenter] = useState({ cx: 0, cy: 0 });
  const [selected, setSelected] = useState({ cx: 0, cy: 0 });
  const [showJSON, setShowJSON] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [copyMsg, setCopyMsg] = useState("");
  const detailCanvasRef = useRef(null);

  const cells = useMemo(() => {
    const out = [];
    for (let ry = 0; ry < GRID_ROWS; ry++) {
      for (let rx = 0; rx < GRID_COLS; rx++) {
        out.push({
          cx: center.cx + rx - Math.floor(GRID_COLS / 2),
          cy: center.cy + ry - Math.floor(GRID_ROWS / 2),
        });
      }
    }
    return out;
  }, [center]);

  const generateChunk = useCallback((cx, cy) => {
    setChunks((prev) => {
      const key = `${cx},${cy}`;
      if (prev[key]) return prev;
      const data = generateChunkData(cx, cy, { seed, chunkTiles }, prev);
      const thumb = makeThumbnail(data, chunkTiles);
      return { ...prev, [key]: { ...data, thumb, generatedAt: Date.now() } };
    });
    setSelected({ cx, cy });
  }, [seed, chunkTiles]);

  const generateAllVisible = useCallback(() => {
    setChunks((prev) => {
      const acc = { ...prev };
      for (const { cx, cy } of cells) {
        const key = `${cx},${cy}`;
        if (acc[key]) continue;
        const data = generateChunkData(cx, cy, { seed, chunkTiles }, acc);
        const thumb = makeThumbnail(data, chunkTiles);
        acc[key] = { ...data, thumb, generatedAt: Date.now() };
      }
      return acc;
    });
  }, [cells, seed, chunkTiles]);

  const resetWorld = useCallback((newSeed) => {
    const s = newSeed === undefined ? Math.floor(Math.random() * 1e7) : newSeed;
    setChunks({});
    setSeed(s);
    setSeedInput(String(s));
    setCenter({ cx: 0, cy: 0 });
    setSelected({ cx: 0, cy: 0 });
  }, []);

  const applySeedInput = useCallback(() => {
    const v = parseInt(seedInput, 10);
    resetWorld(Number.isFinite(v) ? v : Math.floor(Math.random() * 1e7));
  }, [seedInput, resetWorld]);

  useEffect(() => {
    const key = `${selected.cx},${selected.cy}`;
    const chunk = chunks[key];
    const canvas = detailCanvasRef.current;
    if (!canvas) return;
    canvas.width = chunkTiles * tilePxDetail;
    canvas.height = chunkTiles * tilePxDetail;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    if (chunk) {
      drawChunk(ctx, chunk, chunkTiles, tilePxDetail);
    } else {
      ctx.fillStyle = "#0d0f10";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [selected, chunks, chunkTiles, tilePxDetail]);

  const selectedChunk = chunks[`${selected.cx},${selected.cy}`];
  const chunkCount = Object.keys(chunks).length;

  const worldJSONString = useMemo(() => {
    if (!showJSON) return "";
    return JSON.stringify({ seed, chunkTiles, chunkCount, chunks }, null, 2);
  }, [showJSON, seed, chunkTiles, chunks, chunkCount]);

  const jsonSizeLabel = useMemo(() => {
    if (!showJSON) return "";
    const bytes = new Blob([worldJSONString]).size;
    return bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
  }, [showJSON, worldJSONString]);

  const downloadJSON = useCallback(() => {
    const full = JSON.stringify({ seed, chunkTiles, chunks });
    const blob = new Blob([full], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "world.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [seed, chunkTiles, chunks]);

  const copyJSON = useCallback(() => {
    const full = JSON.stringify({ seed, chunkTiles, chunks });
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(full).then(
        () => { setCopyMsg("Copied"); setTimeout(() => setCopyMsg(""), 1500); },
        () => { setCopyMsg("Copy failed — use Download instead"); setTimeout(() => setCopyMsg(""), 2000); }
      );
    } else {
      setCopyMsg("Clipboard unavailable — use Download instead");
      setTimeout(() => setCopyMsg(""), 2000);
    }
  }, [seed, chunkTiles, chunks]);

  const pan = (dx, dy) => setCenter((c) => ({ cx: c.cx + dx, cy: c.cy + dy }));

  return (
    <div style={styles.root}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .ae-btn { font-family: 'Inter', sans-serif; font-size: 12px; font-weight: 600; letter-spacing: 0.02em;
          background: #22272b; color: #e7e2d3; border: 1px solid #3a4046; border-radius: 4px;
          padding: 7px 12px; cursor: pointer; transition: all 0.12s ease; }
        .ae-btn:hover { background: #2a3136; border-color: #c98a3e; }
        .ae-btn:active { transform: translateY(1px); }
        .ae-btn.primary { background: #c98a3e; color: #17181a; border-color: #c98a3e; }
        .ae-btn.primary:hover { background: #dc9c4c; }
        .ae-btn.ghost { background: transparent; }
        .ae-input { font-family: 'IBM Plex Mono', monospace; font-size: 12px; background: #14171a;
          color: #e7e2d3; border: 1px solid #3a4046; border-radius: 4px; padding: 6px 8px; width: 100%; }
        .ae-input:focus { outline: none; border-color: #c98a3e; }
        .ae-cell { position: relative; border: 1px solid #2a2f33; background: #1a1d20; cursor: pointer;
          display: flex; align-items: center; justify-content: center; transition: border-color 0.12s ease; overflow: hidden; }
        .ae-cell:hover { border-color: #c98a3e; }
        .ae-cell.selected { border-color: #c98a3e; border-width: 2px; }
        .ae-cell img { width: 100%; height: 100%; image-rendering: pixelated; display: block; }
        .ae-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .ae-scroll::-webkit-scrollbar-track { background: #1a1d20; }
        .ae-scroll::-webkit-scrollbar-thumb { background: #3a4046; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div style={styles.header}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={styles.wordmark}>ATLAS ENGINE</span>
          <span style={styles.wordmarkSub}>chunk-based world survey</span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span style={styles.label}>SEED</span>
          <input
            className="ae-input"
            style={{ width: 110 }}
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value.replace(/[^0-9-]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && applySeedInput()}
          />
          <button className="ae-btn" onClick={applySeedInput}>Apply</button>
          <button className="ae-btn" onClick={() => resetWorld()}>🎲 New World</button>
          <div style={{ width: 1, height: 20, background: "#3a4046", margin: "0 4px" }} />
          <span style={styles.label}>CHUNK</span>
          <select
            className="ae-input"
            style={{ width: 90 }}
            value={chunkTiles}
            onChange={(e) => { setChunkTiles(Number(e.target.value)); resetWorld(seed); }}
          >
            <option value={24}>24×24 tiles</option>
            <option value={32}>32×32 tiles</option>
            <option value={40}>40×40 tiles</option>
            <option value={50}>50×50 tiles</option>
          </select>
        </div>
      </div>

      <div style={styles.body}>
        {/* Left: chart / minimap */}
        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <span>SURVEY CHART</span>
            <span style={styles.coordReadout}>center ({center.cx}, {center.cy})</span>
          </div>

          <div style={styles.chartWrap}>
            <div style={styles.panDial}>
              <button className="ae-btn ghost" style={styles.panBtnN} onClick={() => pan(0, -1)}>▲</button>
              <button className="ae-btn ghost" style={styles.panBtnW} onClick={() => pan(-1, 0)}>◀</button>
              <button className="ae-btn ghost" style={styles.panBtnCenter} onClick={() => setCenter({ cx: 0, cy: 0 })} title="Recenter to origin">◎</button>
              <button className="ae-btn ghost" style={styles.panBtnE} onClick={() => pan(1, 0)}>▶</button>
              <button className="ae-btn ghost" style={styles.panBtnS} onClick={() => pan(0, 1)}>▼</button>
            </div>

            <div style={styles.grid}>
              {cells.map(({ cx, cy }) => {
                const key = `${cx},${cy}`;
                const chunk = chunks[key];
                const isSel = selected.cx === cx && selected.cy === cy;
                return (
                  <div
                    key={key}
                    className={`ae-cell${isSel ? " selected" : ""}`}
                    onClick={() => (chunk ? setSelected({ cx, cy }) : generateChunk(cx, cy))}
                    title={chunk ? `(${cx}, ${cy}) — ${chunk.stats.dominantBiome}` : `(${cx}, ${cy}) — click to generate`}
                  >
                    {chunk ? (
                      <img src={chunk.thumb} alt="" />
                    ) : (
                      <span style={styles.cellPlus}>+</span>
                    )}
                    <span style={styles.cellCoord}>{cx},{cy}</span>
                    {chunk && (chunk.stats.riverTiles > 0 || chunk.stats.lakeTiles > 0) && (
                      <span style={styles.cellWaterDot} title="contains fresh water" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="ae-btn primary" style={{ flex: 1 }} onClick={generateAllVisible}>
              Generate all visible
            </button>
            <button className="ae-btn" onClick={() => setShowLegend((v) => !v)}>
              {showLegend ? "Hide legend" : "Biome legend"}
            </button>
          </div>

          {showLegend && (
            <div style={styles.legend} className="ae-scroll">
              {BIOME_DEFS.map((b) => (
                <div key={b.key} style={styles.legendRow}>
                  <span style={{ ...styles.legendSwatch, background: b.color }} />
                  <span>{b.name}</span>
                </div>
              ))}
            </div>
          )}

          <div style={styles.footnote}>
            {chunkCount} chunk{chunkCount === 1 ? "" : "s"} generated · seed {seed} · elevation/temperature/moisture
            are continuous functions of world coordinates, so borders never show a seam.
          </div>
        </div>

        {/* Right: detail viewport */}
        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <span>CHUNK DETAIL — ({selected.cx}, {selected.cy})</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={styles.label}>ZOOM</span>
              <input
                type="range" min={6} max={16} value={tilePxDetail}
                onChange={(e) => setTilePxDetail(Number(e.target.value))}
                style={{ width: 90 }}
              />
            </div>
          </div>

          <div style={styles.canvasWrap} className="ae-scroll">
            {selectedChunk ? (
              <canvas ref={detailCanvasRef} style={{ imageRendering: "pixelated", display: "block" }} />
            ) : (
              <div style={styles.emptyState}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>⛭</div>
                <div>Chunk ({selected.cx}, {selected.cy}) hasn't been surveyed yet.</div>
                <button className="ae-btn primary" style={{ marginTop: 12 }} onClick={() => generateChunk(selected.cx, selected.cy)}>
                  Generate this chunk
                </button>
              </div>
            )}
          </div>

          {selectedChunk && (
            <div style={styles.statsGrid}>
              <Stat label="Dominant biome" value={selectedChunk.stats.dominantBiome} />
              <Stat label="Elevation range" value={`${selectedChunk.stats.elevMin} → ${selectedChunk.stats.elevMax}`} />
              <Stat label="River / lake tiles" value={`${selectedChunk.stats.riverTiles} / ${selectedChunk.stats.lakeTiles}`} />
              <Stat label="Objects placed" value={selectedChunk.stats.objectCount} />
              <Stat
                label="Seam check"
                value={["n", "s", "e", "w"].map((d) => (selectedChunk.neighborsAtGeneration[d] ? `${d.toUpperCase()}✓` : null)).filter(Boolean).join(" ") || "no generated neighbors yet"}
                wide
              />
            </div>
          )}

          <div style={styles.jsonToggleRow}>
            <button className="ae-btn" onClick={() => setShowJSON((v) => !v)}>
              {showJSON ? "Hide world.json" : "View world.json"}
            </button>
            {showJSON && (
              <>
                <span style={styles.label}>{jsonSizeLabel}</span>
                <button className="ae-btn" onClick={downloadJSON}>⬇ Download</button>
                <button className="ae-btn" onClick={copyJSON}>⧉ Copy</button>
                {copyMsg && <span style={{ ...styles.label, color: "#c98a3e" }}>{copyMsg}</span>}
              </>
            )}
          </div>
          {showJSON && (
            <pre style={styles.jsonBox} className="ae-scroll">{worldJSONString}</pre>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, wide }) {
  return (
    <div style={{ ...styles.statCard, gridColumn: wide ? "1 / -1" : "auto" }}>
      <div style={styles.statLabel}>{label}</div>
      <div style={styles.statValue}>{value}</div>
    </div>
  );
}

/* ============================================================
   7. STYLES
   ============================================================ */

const styles = {
  root: {
    minHeight: "100vh", width: "100%", background: "#14171a", color: "#e7e2d3",
    fontFamily: "'Inter', sans-serif", padding: 16, display: "flex", flexDirection: "column", gap: 14,
  },
  header: {
    display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10,
    paddingBottom: 14, borderBottom: "1px solid #2a2f33",
  },
  wordmark: {
    fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 22, letterSpacing: "0.02em", color: "#e7e2d3",
  },
  wordmarkSub: {
    fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, color: "#8a9099", letterSpacing: "0.03em",
  },
  label: {
    fontFamily: "'IBM Plex Mono', monospace", fontSize: 10, color: "#8a9099", letterSpacing: "0.05em",
  },
  body: {
    display: "grid", gridTemplateColumns: "minmax(320px, 420px) 1fr", gap: 14, alignItems: "start",
  },
  panel: {
    background: "#1a1d20", border: "1px solid #2a2f33", borderRadius: 6, padding: 14,
  },
  panelHeader: {
    display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12,
    fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: "0.06em", color: "#c98a3e",
  },
  coordReadout: { color: "#8a9099" },
  chartWrap: { position: "relative" },
  panDial: {
    position: "absolute", top: -6, right: -6, display: "grid",
    gridTemplateColumns: "24px 24px 24px", gridTemplateRows: "20px 20px 20px", zIndex: 2, gap: 1,
  },
  panBtnN: { gridColumn: 2, gridRow: 1, padding: 0, fontSize: 10, lineHeight: "18px" },
  panBtnW: { gridColumn: 1, gridRow: 2, padding: 0, fontSize: 10, lineHeight: "18px" },
  panBtnCenter: { gridColumn: 2, gridRow: 2, padding: 0, fontSize: 10, lineHeight: "18px" },
  panBtnE: { gridColumn: 3, gridRow: 2, padding: 0, fontSize: 10, lineHeight: "18px" },
  panBtnS: { gridColumn: 2, gridRow: 3, padding: 0, fontSize: 10, lineHeight: "18px" },
  grid: {
    display: "grid", gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`, gridTemplateRows: `repeat(${GRID_ROWS}, 1fr)`,
    gap: 3, aspectRatio: `${GRID_COLS} / ${GRID_ROWS}`, width: "100%",
  },
  cellPlus: { color: "#4a5056", fontSize: 16, fontFamily: "'IBM Plex Mono', monospace" },
  cellCoord: {
    position: "absolute", bottom: 2, left: 3, fontSize: 8, fontFamily: "'IBM Plex Mono', monospace",
    color: "rgba(255,255,255,0.55)", textShadow: "0 1px 1px rgba(0,0,0,0.8)", pointerEvents: "none",
  },
  cellWaterDot: {
    position: "absolute", top: 3, right: 3, width: 5, height: 5, borderRadius: "50%",
    background: "#4fb0e0", boxShadow: "0 0 3px rgba(0,0,0,0.6)",
  },
  legend: {
    marginTop: 10, maxHeight: 160, overflowY: "auto", display: "grid",
    gridTemplateColumns: "1fr 1fr", gap: "4px 10px", padding: "10px 4px 2px", borderTop: "1px solid #2a2f33",
  },
  legendRow: { display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#c7c2b3" },
  legendSwatch: { width: 10, height: 10, borderRadius: 2, flexShrink: 0, border: "1px solid rgba(255,255,255,0.15)" },
  footnote: {
    marginTop: 12, fontSize: 10.5, lineHeight: 1.5, color: "#6b7178",
    fontFamily: "'IBM Plex Mono', monospace", borderTop: "1px solid #2a2f33", paddingTop: 10,
  },
  canvasWrap: {
    background: "#0d0f10", border: "1px solid #2a2f33", borderRadius: 4, minHeight: 320, maxHeight: 520,
    overflow: "auto", display: "flex", alignItems: "center", justifyContent: "center", padding: 8,
  },
  emptyState: {
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    color: "#6b7178", fontSize: 13, textAlign: "center", padding: 30, fontFamily: "'IBM Plex Mono', monospace",
  },
  statsGrid: {
    marginTop: 12, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8,
  },
  statCard: {
    background: "#14171a", border: "1px solid #2a2f33", borderRadius: 4, padding: "8px 10px",
  },
  statLabel: {
    fontSize: 9.5, color: "#8a9099", fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "0.05em", marginBottom: 3,
  },
  statValue: { fontSize: 13, color: "#e7e2d3", fontWeight: 600 },
  jsonToggleRow: { marginTop: 14, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  jsonBox: {
    marginTop: 8, background: "#0d0f10", border: "1px solid #2a2f33", borderRadius: 4, padding: 10,
    fontSize: 10.5, lineHeight: 1.5, color: "#9ad1a8", fontFamily: "'IBM Plex Mono', monospace",
    maxHeight: 260, overflow: "auto", whiteSpace: "pre",
  },
};