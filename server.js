/**
 * RPG Server — Full featured
 * - Chunk-based world streaming
 * - Player persistence (stats, inventory, skills, land)
 * - Economy (gold, land ownership, resource trading)
 * - Skills/powers system with approval
 * - Admin dashboard API
 * - Mob state persistence
 */

import { WebSocketServer, WebSocket } from 'ws';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import http from 'http';
import { generateChunkTiles } from './worldgen.js';
import { SKILL_DEFS_BUILTIN } from './src/engine/PlayerState.js';

const PORT       = process.env.PORT || 3001;
const DATA_DIR   = './data';
const CHUNK_DIR  = join(DATA_DIR, 'chunks');
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123';

mkdirSync(CHUNK_DIR, { recursive: true });

// ── World seed (deterministic generation) ─────────────────────────────────────
const SEED_FILE = join(DATA_DIR, 'world_seed.json');
let worldSeedData = existsSync(SEED_FILE)
  ? JSON.parse(readFileSync(SEED_FILE, 'utf8'))
  : null;
if (!worldSeedData) {
  worldSeedData = { seed: 9842374 };  // default seed
  writeFileSync(SEED_FILE, JSON.stringify(worldSeedData, null, 2));
  console.log(`[worldgen] Created world seed: ${worldSeedData.seed}`);
}
const WORLD_SEED = worldSeedData.seed;

// ── File helpers ──────────────────────────────────────────────────────────────
function readJSON(path, def = {}) {
  if (!existsSync(path)) return def;
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return def; }
}
function writeJSON(path, data) {
  try { writeFileSync(path, JSON.stringify(data, null, 2)); } catch (e) {
    console.error('writeJSON failed:', path, e.message);
  }
}
function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

// ── Data stores ───────────────────────────────────────────────────────────────
const PLAYERS_FILE  = join(DATA_DIR, 'players.json');
const SKILLS_FILE   = join(DATA_DIR, 'skills.json');
const LAND_FILE     = join(DATA_DIR, 'land.json');
const MOBS_FILE     = join(DATA_DIR, 'mobs.json');
const ECONOMY_FILE  = join(DATA_DIR, 'economy.json');
const SUGGESTIONS_FILE = join(DATA_DIR, 'suggestions.json');

let players     = readJSON(PLAYERS_FILE, {});
let skills      = readJSON(SKILLS_FILE,  { approved: [], pending: [] });
let land        = readJSON(LAND_FILE,    {});  // "x,y" → { ownerId, price, purchasedAt }
let mobs        = readJSON(MOBS_FILE,    {});
let economy     = readJSON(ECONOMY_FILE, { market: [] }); // market listings
let suggestions = readJSON(SUGGESTIONS_FILE, []); // { id, type, data, submittedBy, status }

const saveAll = debounce(() => {
  writeJSON(PLAYERS_FILE, players);
  writeJSON(SKILLS_FILE,  skills);
  writeJSON(LAND_FILE,    land);
  writeJSON(MOBS_FILE,    mobs);
  writeJSON(ECONOMY_FILE, economy);
  writeJSON(SUGGESTIONS_FILE, suggestions);
}, 1500);

// ── Chunk store ───────────────────────────────────────────────────────────────
const chunkCache = new Map();

function chunkKey(cx, cy) { return `${cx},${cy}`; }
function chunkFile(cx, cy) { return join(CHUNK_DIR, `c_${cx}_${cy}.json`); }

function getChunk(cx, cy) {
  const key = chunkKey(cx, cy);
  if (chunkCache.has(key)) return chunkCache.get(key);

  const file = chunkFile(cx, cy);
  if (existsSync(file)) {
    // Load saved chunk (includes player edits)
    const tiles = readJSON(file, {});
    if (Object.keys(tiles).length > 0) {
      chunkCache.set(key, tiles);
      return tiles;
    }
  }

  // Procedurally generate chunk terrain
  const tiles = generateChunkTiles(cx, cy, WORLD_SEED);
  chunkCache.set(key, tiles);
  // Save generated chunk so it persists
  writeJSON(file, tiles);
  return tiles;
}

const saveChunk = debounce((cx, cy) => {
  const key = chunkKey(cx, cy);
  const tiles = chunkCache.get(key);
  if (tiles) writeJSON(chunkFile(cx, cy), tiles);
}, 800);

function tileToChunk(tx, ty) {
  return { cx: Math.floor(tx / 16), cy: Math.floor(ty / 16) };
}

// ── Default player ────────────────────────────────────────────────────────────
function defaultPlayer(id, name) {
  return {
    id, name,
    x: 0, y: 0,
    stats: { hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, attack: 10, defense: 5, speed: 100, xp: 0, level: 1 },
    gold: 50,
    inventory: [],   // [{ id, type, qty, data }]
    skills: [],      // skill ids
    equippedWeapon: null,
    ownedLand: [],   // ["x,y", ...]
    createdAt: Date.now(),
    lastSeen: Date.now(),
  };
}

// ── WebSocket server ──────────────────────────────────────────────────────────
const httpServer = http.createServer((req, res) => {
  // Admin REST API
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const auth = req.headers['x-admin-pass'];

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Pass');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const isAdmin = auth === ADMIN_PASS;
  const path = url.pathname;

  if (path === '/api/status') {
    json(res, { online: clients.size, players: Object.keys(players).length });
    return;
  }

  if (path === '/api/skills' && req.method === 'GET') {
    json(res, skills);
    return;
  }

  if (path === '/api/suggestions' && req.method === 'GET') {
    if (!isAdmin) { json(res, { error: 'Unauthorized' }, 401); return; }
    json(res, suggestions);
    return;
  }

  if (path === '/api/players' && req.method === 'GET') {
    if (!isAdmin) { json(res, { error: 'Unauthorized' }, 401); return; }
    json(res, Object.values(players).map(p => ({
      id: p.id, name: p.name, level: p.stats.level, gold: p.gold,
      skills: p.skills, ownedLand: p.ownedLand.length, lastSeen: p.lastSeen,
    })));
    return;
  }

  if (path === '/api/land' && req.method === 'GET') {
    json(res, land);
    return;
  }

  if (path === '/api/economy' && req.method === 'GET') {
    json(res, economy);
    return;
  }

  // Admin actions
  if (path.startsWith('/api/admin/') && req.method === 'POST') {
    if (!isAdmin) { json(res, { error: 'Unauthorized' }, 401); return; }
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => {
      try {
        const data = body ? JSON.parse(body) : {};
        handleAdminAction(path.replace('/api/admin/', ''), data, res);
      } catch { json(res, { error: 'Bad JSON' }, 400); }
    });
    return;
  }

  res.writeHead(404); res.end('Not found');
});

function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function handleAdminAction(action, data, res) {
  switch (action) {
    case 'approve_skill': {
      const idx = skills.pending.findIndex(s => s.id === data.id);
      if (idx === -1) { json(res, { error: 'Not found' }, 404); return; }
      const skill = skills.pending.splice(idx, 1)[0];
      skill.status = 'approved';
      skills.approved.push(skill);
      saveAll();
      broadcast({ type: 'skill_approved', skill });
      json(res, { ok: true, skill });
      break;
    }
    case 'reject_skill': {
      const idx = skills.pending.findIndex(s => s.id === data.id);
      if (idx !== -1) skills.pending.splice(idx, 1);
      saveAll();
      json(res, { ok: true });
      break;
    }
    case 'approve_suggestion': {
      const s = suggestions.find(s => s.id === data.id);
      if (s) { s.status = 'approved'; saveAll(); broadcast({ type: 'suggestion_approved', suggestion: s }); }
      json(res, { ok: true });
      break;
    }
    case 'reject_suggestion': {
      const s = suggestions.find(s => s.id === data.id);
      if (s) { s.status = 'rejected'; saveAll(); }
      json(res, { ok: true });
      break;
    }
    case 'give_gold': {
      const p = players[data.playerId];
      if (p) { p.gold += data.amount; saveAll(); sendToPlayer(data.playerId, { type: 'gold_update', gold: p.gold }); }
      json(res, { ok: true });
      break;
    }
    case 'give_skill': {
      const p = players[data.playerId];
      if (p && !p.skills.includes(data.skillId)) { p.skills.push(data.skillId); saveAll(); sendToPlayer(data.playerId, { type: 'player_data', player: p }); }
      json(res, { ok: true });
      break;
    }
    case 'set_land_price': {
      economy.landPricePerTile = data.price;
      saveAll();
      json(res, { ok: true });
      break;
    }
    default:
      json(res, { error: 'Unknown action' }, 400);
  }
}

const wss = new WebSocketServer({ server: httpServer });
const clients = new Map(); // ws → { id, loadedChunks }

function broadcast(msg, excludeWs = null) {
  const raw = JSON.stringify(msg);
  for (const [ws] of clients) {
    if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
      try { ws.send(raw); } catch {}
    }
  }
}

function sendToPlayer(playerId, msg) {
  for (const [ws, info] of clients) {
    if (info.id === playerId) {
      try { ws.send(JSON.stringify(msg)); } catch {}
      break;
    }
  }
}

function broadcastToChunkViewers(cx, cy, msg, excludeWs = null) {
  const key = chunkKey(cx, cy);
  for (const [ws, info] of clients) {
    if (ws !== excludeWs && info.loadedChunks.has(key)) {
      try { ws.send(JSON.stringify(msg)); } catch {}
    }
  }
}

wss.on('connection', ws => {
  let clientId = null;

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {

      // ── Auth / Join ─────────────────────────────────────────────────────────
      case 'join': {
        clientId = msg.id;
        if (!players[clientId]) {
          players[clientId] = defaultPlayer(clientId, msg.name || `Hero_${clientId.slice(0,4)}`);
        } else {
          players[clientId].name = msg.name || players[clientId].name;
          players[clientId].lastSeen = Date.now();
        }
        clients.set(ws, { id: clientId, loadedChunks: new Set() });
        console.log(`[+] ${players[clientId].name} joined  (${clients.size} online)`);

        // Send player's own data back
        ws.send(JSON.stringify({ type: 'player_data', player: players[clientId] }));
        // Send approved skills
        ws.send(JSON.stringify({ type: 'skills_list', skills: [...SKILL_DEFS_BUILTIN, ...skills.approved] }));
        // Send land ownership
        ws.send(JSON.stringify({ type: 'land_data', land }));
        // Send mob states
        ws.send(JSON.stringify({ type: 'mob_state', mobs }));
        // Send existing players
        for (const [otherWs, info] of clients) {
          if (otherWs !== ws && info.lastData) {
            ws.send(JSON.stringify({ type: 'player', id: info.id, data: info.lastData }));
          }
        }
        saveAll();
        break;
      }

      // ── Chunk streaming ─────────────────────────────────────────────────────
      case 'chunk_request': {
        const { cx, cy } = msg;
        const info = clients.get(ws);
        if (!info) break;
        info.loadedChunks.add(chunkKey(cx, cy));
        const tiles = getChunk(cx, cy);
        ws.send(JSON.stringify({ type: 'chunk_data', cx, cy, tiles }));
        break;
      }

      // ── Tile editing (props only on owned land) ──────────────────────────────
      case 'tile_set': {
        const { x, y, cell } = msg;
        const landKey = `${x},${y}`;
        const landCell = land[landKey];
        // Must own the land to edit it
        if (!landCell || landCell.ownerId !== clientId) {
          ws.send(JSON.stringify({ type: 'error', msg: 'You must own this land to build here' }));
          break;
        }
        // Only allow prop changes — terrain tiles are procedurally generated
        const { cx, cy } = tileToChunk(x, y);
        const chunk = getChunk(cx, cy);
        const existing = chunk[landKey];
        // Preserve the terrain tile, only update the prop
        const updatedCell = { tile: existing?.tile ?? cell.tile, prop: cell.prop };
        chunk[landKey] = updatedCell;
        saveChunk(cx, cy);
        broadcastToChunkViewers(cx, cy, { type: 'tile_set', x, y, cell: updatedCell }, ws);
        break;
      }

      case 'tile_remove': {
        const { x, y } = msg;
        const landKey = `${x},${y}`;
        const landCell = land[landKey];
        // Must own the land
        if (!landCell || landCell.ownerId !== clientId) {
          ws.send(JSON.stringify({ type: 'error', msg: 'You must own this land' }));
          break;
        }
        // Only remove the prop, not the terrain tile
        const { cx, cy } = tileToChunk(x, y);
        const chunk = getChunk(cx, cy);
        const existing = chunk[landKey];
        if (existing) {
          existing.prop = null;
          saveChunk(cx, cy);
          broadcastToChunkViewers(cx, cy, { type: 'tile_set', x, y, cell: existing }, ws);
        }
        break;
      }

      // ── Player movement ─────────────────────────────────────────────────────
      case 'player': {
        const info = clients.get(ws);
        if (info) {
          info.lastData = msg.data;
          // Update server-side position
          if (players[clientId]) {
            players[clientId].x = msg.data.x;
            players[clientId].y = msg.data.y;
          }
        }
        broadcast({ type: 'player', id: msg.id, data: msg.data }, ws);
        break;
      }

      // ── Stats sync ──────────────────────────────────────────────────────────
      case 'stats_update': {
        const p = players[clientId];
        if (p) {
          Object.assign(p.stats, msg.stats);
          saveAll();
        }
        break;
      }

      // ── Inventory ───────────────────────────────────────────────────────────
      case 'inventory_update': {
        const p = players[clientId];
        if (p) { p.inventory = msg.inventory; saveAll(); }
        break;
      }

      // ── Economy ─────────────────────────────────────────────────────────────
      case 'buy_land': {
        const { x, y } = msg;
        const key = `${x},${y}`;
        const p = players[clientId];
        if (!p) break;
        if (land[key]) { ws.send(JSON.stringify({ type: 'error', msg: 'Land already owned' })); break; }
        const price = (economy.landPricePerTile || 10);
        if (p.gold < price) { ws.send(JSON.stringify({ type: 'error', msg: 'Not enough gold' })); break; }
        p.gold -= price;
        land[key] = { ownerId: clientId, price, purchasedAt: Date.now() };
        p.ownedLand.push(key);
        saveAll();
        ws.send(JSON.stringify({ type: 'player_data', player: p }));
        broadcast({ type: 'land_update', key, data: land[key] });
        break;
      }

      case 'sell_item': {
        const { itemId, qty, askPrice } = msg;
        const p = players[clientId];
        if (!p) break;
        const item = p.inventory.find(i => i.id === itemId);
        if (!item || item.qty < qty) { ws.send(JSON.stringify({ type: 'error', msg: 'Not enough items' })); break; }
        item.qty -= qty;
        if (item.qty <= 0) p.inventory = p.inventory.filter(i => i.id !== itemId);
        economy.market.push({ id: Date.now().toString(), sellerId: clientId, itemId, qty, askPrice, listedAt: Date.now() });
        saveAll();
        ws.send(JSON.stringify({ type: 'player_data', player: p }));
        broadcast({ type: 'market_update', market: economy.market });
        break;
      }

      case 'buy_item': {
        const { listingId } = msg;
        const p = players[clientId];
        if (!p) break;
        const idx = economy.market.findIndex(l => l.id === listingId);
        if (idx === -1) { ws.send(JSON.stringify({ type: 'error', msg: 'Listing not found' })); break; }
        const listing = economy.market[idx];
        if (p.gold < listing.askPrice) { ws.send(JSON.stringify({ type: 'error', msg: 'Not enough gold' })); break; }
        p.gold -= listing.askPrice;
        // Give gold to seller
        const seller = players[listing.sellerId];
        if (seller) { seller.gold += listing.askPrice; sendToPlayer(listing.sellerId, { type: 'player_data', player: seller }); }
        // Give item to buyer
        const existing = p.inventory.find(i => i.itemId === listing.itemId);
        if (existing) existing.qty += listing.qty;
        else p.inventory.push({ id: Date.now().toString(), itemId: listing.itemId, qty: listing.qty });
        economy.market.splice(idx, 1);
        saveAll();
        ws.send(JSON.stringify({ type: 'player_data', player: p }));
        broadcast({ type: 'market_update', market: economy.market });
        break;
      }

      // ── Skills ──────────────────────────────────────────────────────────────
      case 'suggest_skill': {
        const suggestion = {
          id: Date.now().toString(),
          type: 'skill',
          data: msg.skill,
          submittedBy: clientId,
          status: 'pending',
          createdAt: Date.now(),
        };
        skills.pending.push({ ...msg.skill, id: suggestion.id, status: 'pending', submittedBy: clientId });
        suggestions.push(suggestion);
        saveAll();
        ws.send(JSON.stringify({ type: 'suggestion_received', id: suggestion.id }));
        break;
      }

      case 'learn_skill': {
        const { skillId } = msg;
        const p = players[clientId];
        const isApproved = SKILL_DEFS_BUILTIN.some(s => s.id === skillId) || skills.approved.some(s => s.id === skillId);
        if (!p || !isApproved) break;
        if (!p.skills.includes(skillId)) {
          p.skills.push(skillId);
          saveAll();
          ws.send(JSON.stringify({ type: 'player_data', player: p }));
        }
        break;
      }

      // ── Mob sync ────────────────────────────────────────────────────────────
      case 'mob_update': {
        if (Array.isArray(msg.mobs)) {
          const newMobs = {};
          for (const mob of msg.mobs) newMobs[mob.id] = mob;
          mobs = newMobs;
          saveAll();
          broadcast({ type: 'mob_state', mobs }, ws);
        }
        break;
      }

      // ── Suggestions (artifacts, etc.) ────────────────────────────────────────
      case 'suggest': {
        const s = {
          id: Date.now().toString(),
          type: msg.suggestionType,
          data: msg.data,
          submittedBy: clientId,
          status: 'pending',
          createdAt: Date.now(),
        };
        suggestions.push(s);
        saveAll();
        ws.send(JSON.stringify({ type: 'suggestion_received', id: s.id }));
        break;
      }

      case 'ping': {
        const info = clients.get(ws);
        if (info && players[clientId]) players[clientId].lastSeen = Date.now();
        ws.send(JSON.stringify({ type: 'pong' }));
        break;
      }
    }
  });

  ws.on('close', () => {
    const info = clients.get(ws);
    if (info) {
      console.log(`[-] ${players[info.id]?.name || info.id} left  (${clients.size - 1} online)`);
      broadcast({ type: 'player_leave', id: info.id });
      clients.delete(ws);
      if (players[info.id]) { players[info.id].lastSeen = Date.now(); saveAll(); }
    }
  });

  ws.on('error', () => {
    const info = clients.get(ws);
    if (info) clients.delete(ws);
  });
});

// Prune dead connections
setInterval(() => {
  const now = Date.now();
  for (const [ws, info] of clients) {
    if (now - (players[info.id]?.lastSeen || 0) > 30000) {
      ws.terminate();
      clients.delete(ws);
      broadcast({ type: 'player_leave', id: info.id });
    }
  }
}, 15000);

httpServer.listen(PORT, () => {
  console.log(`\n🗺  RPG Server  —  http://localhost:${PORT}`);
  console.log(`   WS:    ws://localhost:${PORT}`);
  console.log(`   Admin: http://localhost:${PORT}/api/admin/*  (pass: ${ADMIN_PASS})`);
  console.log(`   Data:  ${DATA_DIR}/\n`);
});
