import { TS, TILE, SCALE, VEG_SPRITES } from './constants.js';

// Legacy named tiles → col,row in Floors_Tiles.png (kept for seeded world compat)
const NAMED_FLOOR = {
  grass:    [0, 0], grass2:   [1, 0], grass3:   [2, 0], grass4:   [3, 0],
  dirt:     [0, 2], path:     [1, 2], stone:    [2, 2], stone2:   [3, 2],
  sand:     [0, 4], sand2:    [1, 4],
  dungeon:  [0, 6], dungeon2: [1, 6],
};

const FALLBACK = {
  grass: '#4a7c3f', grass2: '#3d6b34', grass3: '#5a8f4a', grass4: '#6aaf5a',
  dirt: '#7a5c3a', path: '#9a7a5a', stone: '#5a6a7a', stone2: '#4a5a6a',
  sand: '#c8a84a', sand2: '#d4b85a', dungeon: '#2a3a4a', dungeon2: '#1a2a3a',
  water: '#1a5a9a',
};

function parseFtId(id) {
  if (!id || !id.startsWith('ft_')) return null;
  const parts = id.slice(3).split('_');
  if (parts.length !== 2) return null;
  return [parseInt(parts[0], 10), parseInt(parts[1], 10)];
}

/** Parse "wt_COL_ROW" → [col, row] or null */
function parseWtId(id) {
  if (!id || !id.startsWith('wt_')) return null;
  const parts = id.slice(3).split('_');
  if (parts.length !== 2) return null;
  return [parseInt(parts[0], 10), parseInt(parts[1], 10)];
}

export { parseFtId, parseWtId };

export class TileRenderer {
  constructor(imgs) { this.imgs = imgs; }

  drawTile(ctx, tile, sx, sy) {
    ctx.imageSmoothingEnabled = false;
    const img = this.imgs.FLOORS;
    const x = sx | 0, y = sy | 0;

    // Dynamic ft_COL_ROW tiles
    const ft = parseFtId(tile);
    if (ft) {
      if (img) {
        ctx.drawImage(img, ft[0] * TILE, ft[1] * TILE, TILE, TILE, x, y, TS, TS);
      } else {
        ctx.fillStyle = '#4a7c3f';
        ctx.fillRect(x, y, TS, TS);
      }
      return;
    }

    // Dynamic wt_COL_ROW tiles
    const wt = parseWtId(tile);
    if (wt) {
      const imgWater = this.imgs.WATER;
      if (imgWater) {
        ctx.drawImage(imgWater, wt[0] * TILE, wt[1] * TILE, TILE, TILE, x, y, TS, TS);
      } else {
        ctx.fillStyle = '#1a5a9a';
        ctx.fillRect(x, y, TS, TS);
      }
      return;
    }

    // Legacy named tiles
    const src = NAMED_FLOOR[tile];
    if (src && img) {
      ctx.drawImage(img, src[0] * TILE, src[1] * TILE, TILE, TILE, x, y, TS, TS);
    } else {
      ctx.fillStyle = FALLBACK[tile] ?? '#2a3a2a';
      ctx.fillRect(x, y, TS, TS);
    }
  }

  drawWater(ctx, sx, sy) {
    ctx.imageSmoothingEnabled = false;
    const img = this.imgs.WATER;
    if (img) {
      const frame = (Date.now() / 200 | 0) % 4;
      ctx.drawImage(img, frame * TILE, 0, TILE, TILE, sx | 0, sy | 0, TS, TS);
    } else {
      ctx.fillStyle = '#1a5a9a';
      ctx.fillRect(sx | 0, sy | 0, TS, TS);
    }
  }

  drawProp(ctx, prop, sx, sy) {
    const { imgs } = this;
    const x = sx | 0;
    const y = sy | 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    switch (prop) {
      // Trees — draw upward from tile, capped height so they don't bleed too far
      case 'tree1': this._drawTree(ctx, imgs.TREE1, x, y); break;
      case 'tree2': this._drawTree(ctx, imgs.TREE2, x, y); break;
      case 'tree3': this._drawTree(ctx, imgs.TREE3, x, y); break;

      default:
        // Handle VEG_SPRITES dynamically
        if (prop.startsWith('v_')) {
          const s = VEG_SPRITES[prop];
          if (s) {
            const vimg = s.img ? imgs[s.img] : imgs.VEGETATION;
            if (vimg) {
              const dw = s.w * SCALE;
              const dh = s.h * SCALE;
              const dx = x + (TS - dw) / 2 | 0;
              const dy = y + TS - dh | 0;
              ctx.drawImage(vimg, s.x, s.y, s.w, s.h, dx, dy, dw, dh);
            }
          }
          break;
        }

      // Nature
      case 'rock':
        this._t16(ctx, imgs.ROCKS,      0, 0, x + 6, y + 6, TS - 12, TS - 12); break;
      case 'bush':
        this._t16(ctx, imgs.VEGETATION, 0, 0, x, y, TS, TS); break;
      case 'flower':
        this._t16(ctx, imgs.VEGETATION, 1, 0, x, y, TS, TS); break;
      case 'tuft':
        this._t16(ctx, imgs.VEGETATION, 2, 0, x, y, TS, TS); break;
      case 'sapling':
        if (imgs.FARM) this._t16(ctx, imgs.FARM, 0, 0, x + 6, y + 6, TS - 12, TS - 12);
        else this._t16(ctx, imgs.VEGETATION, 2, 0, x + 6, y + 6, TS - 12, TS - 12);
        break;
      case 'seed_planted':
        if (imgs.FARM) this._t16(ctx, imgs.FARM, 1, 0, x + 8, y + 8, TS - 16, TS - 16);
        else this._t16(ctx, imgs.VEGETATION, 2, 0, x + 8, y + 8, TS - 16, TS - 16);
        break;

      // Walls
      case 'wall_h':  this._wall(ctx, 1, 0, x, y); break;
      case 'wall_v':  this._wall(ctx, 0, 1, x, y); break;
      case 'wall_tl': this._wall(ctx, 0, 0, x, y); break;
      case 'wall_tr': this._wall(ctx, 2, 0, x, y); break;
      case 'wall_bl': this._wall(ctx, 0, 2, x, y); break;
      case 'wall_br': this._wall(ctx, 2, 2, x, y); break;
      case 'roof':    this._roof(ctx, 0, 0, x, y); break;
      case 'door':    this._wall(ctx, 3, 0, x, y); break;

      // Stations — fit inside tile, no overflow
      case 'bonfire': {
        const f = (Date.now() / 120 | 0) % 4;
        if (imgs.BONFIRE) {
          ctx.drawImage(imgs.BONFIRE, f * 32, 0, 32, 32, x, y - (TS * 0.3 | 0), TS, TS + (TS * 0.3 | 0));
        } else { ctx.fillStyle = '#ff6600'; ctx.fillRect(x + 8, y + 8, TS - 16, TS - 16); }
        break;
      }
      case 'anvil':     this._station(ctx, imgs.ANVIL,     x, y); break;
      case 'workbench': this._station(ctx, imgs.WORKBENCH, x, y); break;
      case 'furnace':   this._station(ctx, imgs.FURNACE,   x, y); break;
      case 'alchemy':   this._station(ctx, imgs.ALCHEMY,   x, y); break;
      case 'sawmill':   this._station(ctx, imgs.SAWMILL,   x, y); break;
      case 'cooking':   this._station(ctx, imgs.COOKING,   x, y); break;

      // Fences
      case 'fence_h':
        ctx.fillStyle = '#8d6e63';
        ctx.fillRect(x, y + (TS / 2 - 4 | 0), TS, 8);
        break;
      case 'fence_v':
        ctx.fillStyle = '#8d6e63';
        ctx.fillRect(x + (TS / 2 - 4 | 0), y, 8, TS);
        break;
    }
    ctx.restore();
  }

  // Draw tree scaled to max 2×TS tall, anchored at bottom of tile
  _drawTree(ctx, img, sx, sy) {
    if (!img) {
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(sx + 8, sy - TS, TS - 16, TS * 2);
      return;
    }
    const maxH = TS * 2.2;
    const scale = maxH / img.height;
    const dw = (img.width  * scale) | 0;
    const dh = (img.height * scale) | 0;
    const dx = sx + ((TS - dw) / 2 | 0);
    const dy = sy + TS - dh;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  // Draw station image scaled to fit within TS×TS
  _station(ctx, img, sx, sy) {
    if (!img) { ctx.fillStyle = '#546e7a'; ctx.fillRect(sx + 4, sy + 4, TS - 8, TS - 8); return; }
    const scale = Math.min(TS / img.width, TS / img.height);
    const dw = (img.width  * scale) | 0;
    const dh = (img.height * scale) | 0;
    ctx.drawImage(img, sx + ((TS - dw) / 2 | 0), sy + ((TS - dh) / 2 | 0), dw, dh);
  }

  _t16(ctx, img, col, row, dx, dy, dw, dh) {
    if (!img) return;
    ctx.drawImage(img, col * TILE, row * TILE, TILE, TILE, dx | 0, dy | 0, dw, dh);
  }

  _wall(ctx, col, row, sx, sy) {
    const img = this.imgs.WALLS;
    if (img) ctx.drawImage(img, col * TILE, row * TILE, TILE, TILE, sx, sy, TS, TS);
    else { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(sx, sy, TS, TS); }
  }

  _roof(ctx, col, row, sx, sy) {
    const img = this.imgs.ROOFS;
    if (img) ctx.drawImage(img, col * TILE, row * TILE, TILE, TILE, sx, sy, TS, TS);
    else { ctx.fillStyle = '#8b2020'; ctx.fillRect(sx, sy, TS, TS); }
  }
}
