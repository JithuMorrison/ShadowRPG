/**
 * Multiplayer — WebSocket client.
 * Works across any computer. Falls back to BroadcastChannel for same-machine.
 *
 * WS URL: localStorage 'rpg_ws_url'  OR  ws://<same-host>:3001
 */

const DEFAULT_WS = () => `ws://${window.location.hostname}:3001`;

export class Multiplayer {
  constructor(handlers) {
    const {
      localId,
      onPeerUpdate, onPeerLeave,
      onChunkData, onTileSet, onTileRemove,
      onMobState,
      onPlayerData, onSkillsList,
      onLandData, onLandUpdate,
      onMarketUpdate, onError,
    } = handlers;

    this.localId   = localId;
    this._h        = handlers;
    this._ws       = null;
    this._connected = false;
    this._destroyed = false;
    this._pingTimer = 0;
    this._reconnTimer = null;
    this._queue    = [];

    this._bc = null;
    try {
      this._bc = new BroadcastChannel('rpg_bc');
      this._bc.onmessage = e => { if (!this._connected) this._dispatch(e.data); };
    } catch {}

    this._connect();
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  get isConnected() { return this._connected; }

  requestChunk(cx, cy) {
    this._send({ type: 'chunk_request', cx, cy });
  }

  sendPlayer(state)        { this._send({ type: 'player',           id: this.localId, data: state }); this._bc?.postMessage({ type: 'player', id: this.localId, data: state }); }
  sendTileSet(x, y, cell)  { this._send({ type: 'tile_set',          x, y, cell }); this._bc?.postMessage({ type: 'tile_set', x, y, cell }); }
  sendTileRemove(x, y)     { this._send({ type: 'tile_remove',       x, y }); this._bc?.postMessage({ type: 'tile_remove', x, y }); }
  sendMobUpdate(mobs)      { this._send({ type: 'mob_update',        mobs }); }
  sendStatsUpdate(stats)   { this._send({ type: 'stats_update',      stats }); }
  sendInventoryUpdate(inv) { this._send({ type: 'inventory_update',  inventory: inv }); }
  sendBuyLand(x, y)        { this._send({ type: 'buy_land',          x, y }); }
  sendSellItem(itemId, qty, askPrice) { this._send({ type: 'sell_item', itemId, qty, askPrice }); }
  sendSuggestSkill(skill)  { this._send({ type: 'suggest_skill',     skill }); }
  sendLearnSkill(skillId)  { this._send({ type: 'learn_skill',       skillId }); }

  update(dt) {
    if (!this._connected) return;
    this._pingTimer += dt;
    if (this._pingTimer > 5) {
      this._pingTimer = 0;
      this._send({ type: 'ping' });
    }
  }

  destroy() {
    this._destroyed = true;
    clearTimeout(this._reconnTimer);
    this._ws?.close();
    this._bc?.close();
  }

  // ── WebSocket ──────────────────────────────────────────────────────────────

  _connect() {
    if (this._destroyed) return;
    const url = localStorage.getItem('rpg_ws_url') || DEFAULT_WS();
    try {
      const ws = new WebSocket(url);
      this._ws = ws;

      ws.onopen = () => {
        this._connected = true;
        console.log('[MP] Connected:', url);
        ws.send(JSON.stringify({ type: 'join', id: this.localId, name: 'Hero' }));
        // Flush queued messages
        for (const m of this._queue) {
          try { ws.send(JSON.stringify(m)); } catch {}
        }
        this._queue = [];
      };

      ws.onmessage = e => {
        try { this._dispatch(JSON.parse(e.data)); } catch {}
      };

      ws.onclose = () => {
        this._connected = false;
        if (!this._destroyed) {
          this._reconnTimer = setTimeout(() => this._connect(), 3000);
        }
      };

      ws.onerror = () => {};
    } catch {
      if (!this._destroyed) {
        this._reconnTimer = setTimeout(() => this._connect(), 3000);
      }
    }
  }

  _send(msg) {
    if (this._ws?.readyState === WebSocket.OPEN) {
      try { this._ws.send(JSON.stringify(msg)); return; } catch {}
    }
    // Queue if not yet connected (only small messages)
    if (!this._connected && msg.type !== 'player') {
      this._queue.push(msg);
    }
  }

  _dispatch(msg) {
    if (!msg) return;
    const h = this._h;
    switch (msg.type) {
      case 'chunk_data':    h.onChunkData?.(msg.cx, msg.cy, msg.tiles); break;
      case 'tile_set':      h.onTileSet?.(msg.x, msg.y, msg.cell); break;
      case 'tile_remove':   h.onTileRemove?.(msg.x, msg.y); break;
      case 'player':        if (msg.id !== this.localId) h.onPeerUpdate?.(msg.id, msg.data); break;
      case 'player_leave':  h.onPeerLeave?.(msg.id); break;
      case 'mob_state':     h.onMobState?.(msg.mobs); break;
      case 'player_data':   h.onPlayerData?.(msg.player); break;
      case 'skills_list':   h.onSkillsList?.(msg.skills); break;
      case 'land_data':     h.onLandData?.(msg.land); break;
      case 'land_update':   h.onLandUpdate?.(msg.key, msg.data); break;
      case 'market_update': h.onMarketUpdate?.(msg.market); break;
      case 'error':         h.onError?.(msg.msg); break;
      case 'gold_update':   h.onPlayerData?.({ gold: msg.gold }); break;
    }
  }
}
