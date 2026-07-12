/**
 * WorldStore — chunk-based tile cache.
 *
 * The world is infinite. Tiles are grouped into CHUNK_SIZE×CHUNK_SIZE chunks.
 * Only chunks near the player are kept in memory.
 * Chunks are requested from the server; evicted when far away.
 *
 * Chunk lifecycle:
 *   UNKNOWN  → requestChunk() sent to server
 *   LOADING  → waiting for chunk_data response
 *   LOADED   → tiles in memory, rendered
 *   EVICTED  → removed from cache (too far from player)
 */

import { generateChunkTiles } from '../../worldgen.js';

export const CHUNK_SIZE = 16; // tiles per chunk side

const SOLID_PROPS = new Set([
  'tree1','tree2','tree3','rock',
  'wall_h','wall_v','wall_tl','wall_tr','wall_bl','wall_br',
  'bonfire','anvil','workbench','furnace','alchemy','sawmill','cooking',
]);

function chunkKey(cx, cy) { return `${cx},${cy}`; }

export function tileToChunk(tx, ty) {
  return {
    cx: Math.floor(tx / CHUNK_SIZE),
    cy: Math.floor(ty / CHUNK_SIZE),
  };
}

export class WorldStore {
  constructor(onRequestChunk) {
    // onRequestChunk(cx, cy) — called when a chunk needs to be fetched
    this._requestChunk = onRequestChunk || (() => {});

    // chunk key → { tiles: Map<"x,y" → cell>, status: 'loading'|'loaded' }
    this._chunks = new Map();

    // Flat tile cache for fast get() — populated from chunks
    this._tiles = new Map();
  }

  // ── Chunk management ───────────────────────────────────────────────────────

  /** Called by Multiplayer when server sends chunk_data */
  receiveChunk(cx, cy, tilesObj) {
    const key = chunkKey(cx, cy);
    const tiles = new Map(Object.entries(tilesObj));
    this._chunks.set(key, { tiles, status: 'loaded' });

    // Merge into flat tile cache
    for (const [k, cell] of tiles) {
      this._tiles.set(k, cell);
    }
  }

  /** Ensure a chunk is loaded; request from server if not */
  ensureChunk(cx, cy) {
    const key = chunkKey(cx, cy);
    if (!this._chunks.has(key)) {
      // Procedurally generate terrain instantly as base layer while waiting for authoritative server data
      const localTilesObj = generateChunkTiles(cx, cy, 9842374);
      const tiles = new Map(Object.entries(localTilesObj));
      this._chunks.set(key, { tiles, status: 'loading' });
      for (const [k, cell] of tiles) {
        if (!this._tiles.has(k)) this._tiles.set(k, cell);
      }
      this._requestChunk(cx, cy);
    }
  }

  isChunkLoaded(cx, cy) {
    const c = this._chunks.get(chunkKey(cx, cy));
    return c?.status === 'loaded';
  }

  /**
   * Evict chunks that are outside the keep range.
   * keepCx/keepCy: current chunk the player is in
   * radius: how many chunks to keep around player
   */
  evictFarChunks(keepCx, keepCy, radius = 4) {
    for (const [key, chunk] of this._chunks) {
      const [cx, cy] = key.split(',').map(Number);
      if (Math.abs(cx - keepCx) > radius || Math.abs(cy - keepCy) > radius) {
        // Remove tiles from flat cache
        for (const tileKey of chunk.tiles.keys()) {
          this._tiles.delete(tileKey);
        }
        this._chunks.delete(key);
      }
    }
  }

  // ── Tile access ────────────────────────────────────────────────────────────

  get(x, y) {
    let cell = this._tiles.get(`${x},${y}`);
    if (!cell) {
      const { cx, cy } = tileToChunk(x, y);
      this.ensureChunk(cx, cy);
      cell = this._tiles.get(`${x},${y}`) ?? null;
    }
    return cell;
  }

  set(x, y, cell) {
    const key = `${x},${y}`;
    this._tiles.set(key, cell);
    // Also update chunk
    const { cx, cy } = tileToChunk(x, y);
    const chunk = this._chunks.get(chunkKey(cx, cy));
    if (chunk) chunk.tiles.set(key, cell);
  }

  remove(x, y) {
    const key = `${x},${y}`;
    this._tiles.delete(key);
    const { cx, cy } = tileToChunk(x, y);
    const chunk = this._chunks.get(chunkKey(cx, cy));
    if (chunk) chunk.tiles.delete(key);
  }

  isSolid(x, y) {
    const cell = this._tiles.get(`${x},${y}`);
    if (!cell) return false;
    if (cell.tile === 'water') return true;
    if (cell.tile && cell.tile.startsWith('wt_')) return true;
    if (cell.prop && SOLID_PROPS.has(cell.prop)) return true;
    return false;
  }

  /** How many chunks are currently loaded */
  get loadedChunkCount() {
    let n = 0;
    for (const c of this._chunks.values()) if (c.status === 'loaded') n++;
    return n;
  }
}
