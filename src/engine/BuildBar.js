import { TILE, TS, VEG_SPRITES } from './constants.js';

// ── All 259 non-empty tiles from Floors_Tiles.png (16×16 each, 25 cols × 26 rows) ──
export const FLOOR_TILES = [
  { id: "ft_1_0", col: 1, row: 0 },
  { id: "ft_2_0", col: 2, row: 0 },
  { id: "ft_3_0", col: 3, row: 0 },
  { id: "ft_6_0", col: 6, row: 0 },
  { id: "ft_7_0", col: 7, row: 0 },
  { id: "ft_8_0", col: 8, row: 0 },
  { id: "ft_11_0", col: 11, row: 0 },
  { id: "ft_12_0", col: 12, row: 0 },
  { id: "ft_13_0", col: 13, row: 0 },
  { id: "ft_16_0", col: 16, row: 0 },
  { id: "ft_17_0", col: 17, row: 0 },
  { id: "ft_18_0", col: 18, row: 0 },
  { id: "ft_0_1", col: 0, row: 1 },
  { id: "ft_1_1", col: 1, row: 1 },
  { id: "ft_3_1", col: 3, row: 1 },
  { id: "ft_4_1", col: 4, row: 1 },
  { id: "ft_5_1", col: 5, row: 1 },
  { id: "ft_6_1", col: 6, row: 1 },
  { id: "ft_8_1", col: 8, row: 1 },
  { id: "ft_9_1", col: 9, row: 1 },
  { id: "ft_10_1", col: 10, row: 1 },
  { id: "ft_11_1", col: 11, row: 1 },
  { id: "ft_13_1", col: 13, row: 1 },
  { id: "ft_14_1", col: 14, row: 1 },
  { id: "ft_15_1", col: 15, row: 1 },
  { id: "ft_16_1", col: 16, row: 1 },
  { id: "ft_17_1", col: 17, row: 1 },
  { id: "ft_18_1", col: 18, row: 1 },
  { id: "ft_19_1", col: 19, row: 1 },
  { id: "ft_0_2", col: 0, row: 2 },
  { id: "ft_4_2", col: 4, row: 2 },
  { id: "ft_5_2", col: 5, row: 2 },
  { id: "ft_9_2", col: 9, row: 2 },
  { id: "ft_10_2", col: 10, row: 2 },
  { id: "ft_14_2", col: 14, row: 2 },
  { id: "ft_15_2", col: 15, row: 2 },
  { id: "ft_16_2", col: 16, row: 2 },
  { id: "ft_17_2", col: 17, row: 2 },
  { id: "ft_18_2", col: 18, row: 2 },
  { id: "ft_19_2", col: 19, row: 2 },
  { id: "ft_0_3", col: 0, row: 3 },
  { id: "ft_1_3", col: 1, row: 3 },
  { id: "ft_3_3", col: 3, row: 3 },
  { id: "ft_4_3", col: 4, row: 3 },
  { id: "ft_5_3", col: 5, row: 3 },
  { id: "ft_6_3", col: 6, row: 3 },
  { id: "ft_8_3", col: 8, row: 3 },
  { id: "ft_9_3", col: 9, row: 3 },
  { id: "ft_10_3", col: 10, row: 3 },
  { id: "ft_11_3", col: 11, row: 3 },
  { id: "ft_13_3", col: 13, row: 3 },
  { id: "ft_14_3", col: 14, row: 3 },
  { id: "ft_15_3", col: 15, row: 3 },
  { id: "ft_16_3", col: 16, row: 3 },
  { id: "ft_17_3", col: 17, row: 3 },
  { id: "ft_18_3", col: 18, row: 3 },
  { id: "ft_19_3", col: 19, row: 3 },
  { id: "ft_1_4", col: 1, row: 4 },
  { id: "ft_2_4", col: 2, row: 4 },
  { id: "ft_3_4", col: 3, row: 4 },
  { id: "ft_6_4", col: 6, row: 4 },
  { id: "ft_7_4", col: 7, row: 4 },
  { id: "ft_8_4", col: 8, row: 4 },
  { id: "ft_11_4", col: 11, row: 4 },
  { id: "ft_12_4", col: 12, row: 4 },
  { id: "ft_13_4", col: 13, row: 4 },
  { id: "ft_16_4", col: 16, row: 4 },
  { id: "ft_17_4", col: 17, row: 4 },
  { id: "ft_18_4", col: 18, row: 4 },
  { id: "ft_1_5", col: 1, row: 5 },
  { id: "ft_2_5", col: 2, row: 5 },
  { id: "ft_3_5", col: 3, row: 5 },
  { id: "ft_6_5", col: 6, row: 5 },
  { id: "ft_7_5", col: 7, row: 5 },
  { id: "ft_8_5", col: 8, row: 5 },
  { id: "ft_11_5", col: 11, row: 5 },
  { id: "ft_12_5", col: 12, row: 5 },
  { id: "ft_13_5", col: 13, row: 5 },
  { id: "ft_0_6", col: 0, row: 6 },
  { id: "ft_1_6", col: 1, row: 6 },
  { id: "ft_3_6", col: 3, row: 6 },
  { id: "ft_4_6", col: 4, row: 6 },
  { id: "ft_5_6", col: 5, row: 6 },
  { id: "ft_6_6", col: 6, row: 6 },
  { id: "ft_8_6", col: 8, row: 6 },
  { id: "ft_9_6", col: 9, row: 6 },
  { id: "ft_10_6", col: 10, row: 6 },
  { id: "ft_11_6", col: 11, row: 6 },
  { id: "ft_13_6", col: 13, row: 6 },
  { id: "ft_14_6", col: 14, row: 6 },
  { id: "ft_0_7", col: 0, row: 7 },
  { id: "ft_4_7", col: 4, row: 7 },
  { id: "ft_5_7", col: 5, row: 7 },
  { id: "ft_9_7", col: 9, row: 7 },
  { id: "ft_10_7", col: 10, row: 7 },
  { id: "ft_14_7", col: 14, row: 7 },
  { id: "ft_0_8", col: 0, row: 8 },
  { id: "ft_1_8", col: 1, row: 8 },
  { id: "ft_3_8", col: 3, row: 8 },
  { id: "ft_4_8", col: 4, row: 8 },
  { id: "ft_5_8", col: 5, row: 8 },
  { id: "ft_6_8", col: 6, row: 8 },
  { id: "ft_8_8", col: 8, row: 8 },
  { id: "ft_9_8", col: 9, row: 8 },
  { id: "ft_10_8", col: 10, row: 8 },
  { id: "ft_11_8", col: 11, row: 8 },
  { id: "ft_13_8", col: 13, row: 8 },
  { id: "ft_14_8", col: 14, row: 8 },
  { id: "ft_1_9", col: 1, row: 9 },
  { id: "ft_2_9", col: 2, row: 9 },
  { id: "ft_3_9", col: 3, row: 9 },
  { id: "ft_6_9", col: 6, row: 9 },
  { id: "ft_7_9", col: 7, row: 9 },
  { id: "ft_8_9", col: 8, row: 9 },
  { id: "ft_11_9", col: 11, row: 9 },
  { id: "ft_12_9", col: 12, row: 9 },
  { id: "ft_13_9", col: 13, row: 9 },
  { id: "ft_1_10", col: 1, row: 10 },
  { id: "ft_2_10", col: 2, row: 10 },
  { id: "ft_3_10", col: 3, row: 10 },
  { id: "ft_6_10", col: 6, row: 10 },
  { id: "ft_7_10", col: 7, row: 10 },
  { id: "ft_8_10", col: 8, row: 10 },
  { id: "ft_11_10", col: 11, row: 10 },
  { id: "ft_12_10", col: 12, row: 10 },
  { id: "ft_13_10", col: 13, row: 10 },
  { id: "ft_1_11", col: 1, row: 11 },
  { id: "ft_2_11", col: 2, row: 11 },
  { id: "ft_3_11", col: 3, row: 11 },
  { id: "ft_6_11", col: 6, row: 11 },
  { id: "ft_7_11", col: 7, row: 11 },
  { id: "ft_8_11", col: 8, row: 11 },
  { id: "ft_11_11", col: 11, row: 11 },
  { id: "ft_12_11", col: 12, row: 11 },
  { id: "ft_13_11", col: 13, row: 11 },
  { id: "ft_1_12", col: 1, row: 12 },
  { id: "ft_2_12", col: 2, row: 12 },
  { id: "ft_3_12", col: 3, row: 12 },
  { id: "ft_6_12", col: 6, row: 12 },
  { id: "ft_7_12", col: 7, row: 12 },
  { id: "ft_8_12", col: 8, row: 12 },
  { id: "ft_0_13", col: 0, row: 13 },
  { id: "ft_1_13", col: 1, row: 13 },
  { id: "ft_2_13", col: 2, row: 13 },
  { id: "ft_3_13", col: 3, row: 13 },
  { id: "ft_4_13", col: 4, row: 13 },
  { id: "ft_5_13", col: 5, row: 13 },
  { id: "ft_6_13", col: 6, row: 13 },
  { id: "ft_7_13", col: 7, row: 13 },
  { id: "ft_8_13", col: 8, row: 13 },
  { id: "ft_9_13", col: 9, row: 13 },
  { id: "ft_0_14", col: 0, row: 14 },
  { id: "ft_1_14", col: 1, row: 14 },
  { id: "ft_2_14", col: 2, row: 14 },
  { id: "ft_3_14", col: 3, row: 14 },
  { id: "ft_4_14", col: 4, row: 14 },
  { id: "ft_5_14", col: 5, row: 14 },
  { id: "ft_6_14", col: 6, row: 14 },
  { id: "ft_7_14", col: 7, row: 14 },
  { id: "ft_8_14", col: 8, row: 14 },
  { id: "ft_9_14", col: 9, row: 14 },
  { id: "ft_0_15", col: 0, row: 15 },
  { id: "ft_1_15", col: 1, row: 15 },
  { id: "ft_2_15", col: 2, row: 15 },
  { id: "ft_3_15", col: 3, row: 15 },
  { id: "ft_4_15", col: 4, row: 15 },
  { id: "ft_5_15", col: 5, row: 15 },
  { id: "ft_6_15", col: 6, row: 15 },
  { id: "ft_7_15", col: 7, row: 15 },
  { id: "ft_8_15", col: 8, row: 15 },
  { id: "ft_9_15", col: 9, row: 15 },
  { id: "ft_1_16", col: 1, row: 16 },
  { id: "ft_2_16", col: 2, row: 16 },
  { id: "ft_3_16", col: 3, row: 16 },
  { id: "ft_6_16", col: 6, row: 16 },
  { id: "ft_7_16", col: 7, row: 16 },
  { id: "ft_8_16", col: 8, row: 16 },
  { id: "ft_1_17", col: 1, row: 17 },
  { id: "ft_2_17", col: 2, row: 17 },
  { id: "ft_3_17", col: 3, row: 17 },
  { id: "ft_6_17", col: 6, row: 17 },
  { id: "ft_7_17", col: 7, row: 17 },
  { id: "ft_8_17", col: 8, row: 17 },
  { id: "ft_0_18", col: 0, row: 18 },
  { id: "ft_1_18", col: 1, row: 18 },
  { id: "ft_2_18", col: 2, row: 18 },
  { id: "ft_3_18", col: 3, row: 18 },
  { id: "ft_4_18", col: 4, row: 18 },
  { id: "ft_5_18", col: 5, row: 18 },
  { id: "ft_6_18", col: 6, row: 18 },
  { id: "ft_7_18", col: 7, row: 18 },
  { id: "ft_8_18", col: 8, row: 18 },
  { id: "ft_9_18", col: 9, row: 18 },
  { id: "ft_0_19", col: 0, row: 19 },
  { id: "ft_1_19", col: 1, row: 19 },
  { id: "ft_2_19", col: 2, row: 19 },
  { id: "ft_3_19", col: 3, row: 19 },
  { id: "ft_4_19", col: 4, row: 19 },
  { id: "ft_5_19", col: 5, row: 19 },
  { id: "ft_6_19", col: 6, row: 19 },
  { id: "ft_7_19", col: 7, row: 19 },
  { id: "ft_8_19", col: 8, row: 19 },
  { id: "ft_9_19", col: 9, row: 19 },
  { id: "ft_0_20", col: 0, row: 20 },
  { id: "ft_1_20", col: 1, row: 20 },
  { id: "ft_2_20", col: 2, row: 20 },
  { id: "ft_3_20", col: 3, row: 20 },
  { id: "ft_4_20", col: 4, row: 20 },
  { id: "ft_5_20", col: 5, row: 20 },
  { id: "ft_6_20", col: 6, row: 20 },
  { id: "ft_7_20", col: 7, row: 20 },
  { id: "ft_8_20", col: 8, row: 20 },
  { id: "ft_9_20", col: 9, row: 20 },
  { id: "ft_1_21", col: 1, row: 21 },
  { id: "ft_2_21", col: 2, row: 21 },
  { id: "ft_3_21", col: 3, row: 21 },
  { id: "ft_6_21", col: 6, row: 21 },
  { id: "ft_7_21", col: 7, row: 21 },
  { id: "ft_8_21", col: 8, row: 21 },
  { id: "ft_0_22", col: 0, row: 22 },
  { id: "ft_1_22", col: 1, row: 22 },
  { id: "ft_2_22", col: 2, row: 22 },
  { id: "ft_3_22", col: 3, row: 22 },
  { id: "ft_4_22", col: 4, row: 22 },
  { id: "ft_5_22", col: 5, row: 22 },
  { id: "ft_6_22", col: 6, row: 22 },
  { id: "ft_7_22", col: 7, row: 22 },
  { id: "ft_8_22", col: 8, row: 22 },
  { id: "ft_9_22", col: 9, row: 22 },
  { id: "ft_0_23", col: 0, row: 23 },
  { id: "ft_1_23", col: 1, row: 23 },
  { id: "ft_2_23", col: 2, row: 23 },
  { id: "ft_3_23", col: 3, row: 23 },
  { id: "ft_4_23", col: 4, row: 23 },
  { id: "ft_5_23", col: 5, row: 23 },
  { id: "ft_6_23", col: 6, row: 23 },
  { id: "ft_7_23", col: 7, row: 23 },
  { id: "ft_8_23", col: 8, row: 23 },
  { id: "ft_9_23", col: 9, row: 23 },
  { id: "ft_0_24", col: 0, row: 24 },
  { id: "ft_1_24", col: 1, row: 24 },
  { id: "ft_2_24", col: 2, row: 24 },
  { id: "ft_3_24", col: 3, row: 24 },
  { id: "ft_4_24", col: 4, row: 24 },
  { id: "ft_5_24", col: 5, row: 24 },
  { id: "ft_6_24", col: 6, row: 24 },
  { id: "ft_7_24", col: 7, row: 24 },
  { id: "ft_8_24", col: 8, row: 24 },
  { id: "ft_9_24", col: 9, row: 24 },
  { id: "ft_0_25", col: 0, row: 25 },
  { id: "ft_1_25", col: 1, row: 25 },
  { id: "ft_2_25", col: 2, row: 25 },
  { id: "ft_3_25", col: 3, row: 25 },
  { id: "ft_4_25", col: 4, row: 25 },
  { id: "ft_5_25", col: 5, row: 25 },
  { id: "ft_6_25", col: 6, row: 25 },
  { id: "ft_7_25", col: 7, row: 25 },
  { id: "ft_8_25", col: 8, row: 25 },
  { id: "ft_9_25", col: 9, row: 25 },
];

const WATER_TILES = [];
for (let row = 0; row < 25; row++) {
  for (let col = 0; col < 25; col++) {
    WATER_TILES.push({ id: `wt_${col}_${row}`, col, row });
  }
}

export const PALETTE = [
  // Build
  { id: 'wall_tl', label: 'Wall TL', cat: 'Build', preview: { type: 'wall', col: 0, row: 0 } },
  { id: 'wall_h',  label: 'Wall H',  cat: 'Build', preview: { type: 'wall', col: 1, row: 0 } },
  { id: 'wall_tr', label: 'Wall TR', cat: 'Build', preview: { type: 'wall', col: 2, row: 0 } },
  { id: 'wall_v',  label: 'Wall V',  cat: 'Build', preview: { type: 'wall', col: 0, row: 1 } },
  { id: 'wall_bl', label: 'Wall BL', cat: 'Build', preview: { type: 'wall', col: 0, row: 2 } },
  { id: 'wall_br', label: 'Wall BR', cat: 'Build', preview: { type: 'wall', col: 2, row: 2 } },
  { id: 'roof',    label: 'Roof',    cat: 'Build', preview: { type: 'roof', col: 0, row: 0 } },
  { id: 'door',    label: 'Door',    cat: 'Build', preview: { type: 'wall', col: 3, row: 0 } },
  { id: 'fence_h', label: 'Fence H', cat: 'Build', preview: { type: 'color', color: '#8d6e63' } },
  { id: 'fence_v', label: 'Fence V', cat: 'Build', preview: { type: 'color', color: '#6d4c41' } },

  // Stations
  { id: 'bonfire',   label: 'Bonfire',   cat: 'Station', preview: { type: 'sheet32', key: 'BONFIRE',   col: 0, row: 0 } },
  { id: 'anvil',     label: 'Anvil',     cat: 'Station', preview: { type: 'img',     key: 'ANVIL'   } },
  { id: 'workbench', label: 'Workbench', cat: 'Station', preview: { type: 'img',     key: 'WORKBENCH' } },
  { id: 'furnace',   label: 'Furnace',   cat: 'Station', preview: { type: 'img',     key: 'FURNACE'   } },
  { id: 'alchemy',   label: 'Alchemy',   cat: 'Station', preview: { type: 'img',     key: 'ALCHEMY'   } },
  { id: 'sawmill',   label: 'Sawmill',   cat: 'Station', preview: { type: 'img',     key: 'SAWMILL'   } },
  { id: 'cooking',   label: 'Cooking',   cat: 'Station', preview: { type: 'img',     key: 'COOKING'   } },

  // Tools
  { id: '__erase_prop__', label: 'Del Prop',   cat: 'Tools', preview: { type: 'color', color: '#e65100' } },
];

export const CATEGORIES = ['Build', 'Station', 'Tools'];

const PAD      = 6;
const ITEM     = 52;   // item cell size
const COLS     = 13;   // items per row — fits 260 floor tiles in ~20 rows
const TAB_H    = 28;
const PANEL_HEADER = PAD + TAB_H + PAD;

export class BuildBar {
  constructor(canvas, imgs) {
    this.canvas   = canvas;
    this.imgs     = imgs;
    this.open     = false;
    this.selectedId     = 'wall_h';
    this.activeCategory = 'Build';
    this._animH   = 0;
    this._targetH = 0;
    this._hovered = null;
    this._scrollY = 0;
    this._bindEvents();
  }

  get _maxPanelH() { return Math.round(this.canvas.height * 0.38); }

  get selected() { return PALETTE.find(p => p.id === this.selectedId) ?? PALETTE[0]; }

  toggle() {
    this.open = !this.open;
    this._scrollY = 0;
    this._targetH = this.open ? this._calcH() : 0;
  }

  _calcH() {
    // Cap at _maxPanelH — grid scrolls inside
    return Math.min(this._maxPanelH, this._fullGridH() + PANEL_HEADER + PAD);
  }

  _fullGridH() {
    const n = PALETTE.filter(p => p.cat === this.activeCategory).length;
    return Math.ceil(n / COLS) * (ITEM + PAD);
  }

  _bindEvents() {
    const cv = this.canvas;

    cv.addEventListener('mousemove', e => {
      const [mx, my] = this._canvasXY(e);
      this._hovered = this._hitItem(mx, my);
    });

    // Scroll wheel inside panel
    cv.addEventListener('wheel', e => {
      if (!this.open || this._animH < 8) return;
      const [, my] = this._canvasXY(e);
      if (my < cv.height - this._animH) return;
      e.preventDefault();
      const maxScroll = Math.max(0, this._fullGridH() - (this._animH - PANEL_HEADER - PAD));
      this._scrollY = Math.max(0, Math.min(maxScroll, this._scrollY + e.deltaY * 0.5));
    }, { passive: false });

    cv.addEventListener('click', e => {
      const [mx, my] = this._canvasXY(e);

      if (!this.open || this._animH < 8) return;

      // Category tabs
      const panelY = cv.height - this._animH;
      const tabY   = panelY + PAD;
      const tabW   = (cv.width - PAD * 2) / CATEGORIES.length;
      if (my >= tabY && my <= tabY + TAB_H) {
        const idx = Math.floor((mx - PAD) / tabW);
        if (idx >= 0 && idx < CATEGORIES.length) {
          this.activeCategory = CATEGORIES[idx];
          this._scrollY = 0;
          this._targetH = this._calcH();
        }
        return;
      }

      // Item click
      const hit = this._hitItem(mx, my);
      if (hit) this.selectedId = hit;
    });
  }

  _canvasXY(e) {
    const r  = this.canvas.getBoundingClientRect();
    const sx = this.canvas.width  / r.width;
    const sy = this.canvas.height / r.height;
    return [(e.clientX - r.left) * sx, (e.clientY - r.top) * sy];
  }

  _btnRect() {
    const { width: cw, height: ch } = this.canvas;
    return { x: cw - 58, y: ch - 58, w: 50, h: 50 };
  }

  _hitItem(mx, my) {
    if (!this.open || this._animH < 8) return null;
    const items   = PALETTE.filter(p => p.cat === this.activeCategory);
    const gridTop = this.canvas.height - this._animH + PANEL_HEADER;
    const gridBot = this.canvas.height;
    if (my < gridTop || my > gridBot) return null;

    for (let i = 0; i < items.length; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const ix  = PAD + col * (ITEM + PAD);
      const iy  = gridTop + row * (ITEM + PAD) - this._scrollY;
      if (iy + ITEM < gridTop || iy > gridBot) continue;
      if (mx >= ix && mx <= ix + ITEM && my >= iy && my <= iy + ITEM) return items[i].id;
    }
    return null;
  }

  update(dt) {
    const spd = 700;
    if (this._animH < this._targetH) this._animH = Math.min(this._targetH, this._animH + spd * dt);
    else if (this._animH > this._targetH) this._animH = Math.max(this._targetH, this._animH - spd * dt);
  }

  draw(ctx) {
    const { canvas: cv, imgs } = this;
    const cw = cv.width, ch = cv.height;

    // ── Selected item badge (bottom-right, next to HTML button) ──────────────
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    this._rr(ctx, cw - 120, ch - 62, 58, 54, 8);
    ctx.fill();
    this._drawPreview(ctx, this.selected, cw - 116, ch - 58, 44);
    ctx.fillStyle = '#ddd';
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(this.selected.label, cw - 87, ch - 4);
    ctx.restore();

    if (this._animH < 2) return;

    // ── Panel ─────────────────────────────────────────────────────────────────
    const panelY = ch - this._animH;
    ctx.save();
    ctx.fillStyle = 'rgba(10,10,20,0.96)';
    ctx.fillRect(0, panelY, cw, this._animH);
    ctx.strokeStyle = '#f9a825';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, panelY); ctx.lineTo(cw, panelY); ctx.stroke();
    ctx.restore();

    // ── Category tabs ─────────────────────────────────────────────────────────
    const tabY = panelY + PAD;
    const tabW = (cw - PAD * 2) / CATEGORIES.length;
    ctx.save();
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    CATEGORIES.forEach((cat, i) => {
      const tx = PAD + i * tabW;
      const active = cat === this.activeCategory;
      ctx.fillStyle = active ? '#f9a825' : 'rgba(255,255,255,0.12)';
      this._rr(ctx, tx + 2, tabY, tabW - 4, TAB_H, 5);
      ctx.fill();
      ctx.fillStyle = active ? '#000' : '#999';
      ctx.fillText(cat, tx + tabW / 2, tabY + TAB_H / 2);
    });
    ctx.restore();

    // ── Item grid (clipped + scrollable) ─────────────────────────────────────
    const items   = PALETTE.filter(p => p.cat === this.activeCategory);
    const gridTop = panelY + PANEL_HEADER;
    const gridH   = ch - gridTop;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, gridTop, cw, gridH);
    ctx.clip();

    items.forEach((item, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const ix  = PAD + col * (ITEM + PAD);
      const iy  = gridTop + row * (ITEM + PAD) - this._scrollY;

      // Skip off-screen items
      if (iy + ITEM < gridTop || iy > ch) return;

      const sel = item.id === this.selectedId;
      const hov = item.id === this._hovered;

      ctx.fillStyle = sel ? 'rgba(249,168,37,0.3)' : hov ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
      ctx.strokeStyle = sel ? '#f9a825' : hov ? '#ccc' : '#2a2a2a';
      ctx.lineWidth = sel ? 2 : 1;
      this._rr(ctx, ix, iy, ITEM, ITEM, 5);
      ctx.fill(); ctx.stroke();

      this._drawPreview(ctx, item, ix + 3, iy + 3, ITEM - 14);

      ctx.fillStyle = sel ? '#f9a825' : '#888';
      ctx.font = '6px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(item.label, ix + ITEM / 2, iy + ITEM - 1);
    });

    // Scroll indicator
    const totalH = this._fullGridH();
    if (totalH > gridH) {
      const trackH = gridH;
      const thumbH = Math.max(20, (gridH / totalH) * trackH);
      const thumbY = gridTop + (this._scrollY / (totalH - gridH)) * (trackH - thumbH);
      ctx.fillStyle = 'rgba(249,168,37,0.4)';
      ctx.fillRect(cw - 6, thumbY, 4, thumbH);
    }

    ctx.restore();
  }

  _drawPreview(ctx, item, x, y, size) {
    const { preview } = item;
    const img = this.imgs[preview.key];

    switch (preview.type) {
      case 'color':
        ctx.fillStyle = preview.color;
        ctx.fillRect(x + size * 0.15, y + size * 0.15, size * 0.7, size * 0.7);
        break;
      case 'floor':
        if (this.imgs.FLOORS) ctx.drawImage(this.imgs.FLOORS, preview.col * TILE, preview.row * TILE, TILE, TILE, x, y, size, size);
        else { ctx.fillStyle = '#4a7c3f'; ctx.fillRect(x, y, size, size); }
        break;
      case 'water':
        if (this.imgs.WATER) ctx.drawImage(this.imgs.WATER, 0, 0, TILE, TILE, x, y, size, size);
        else { ctx.fillStyle = '#1a5a9a'; ctx.fillRect(x, y, size, size); }
        break;
      case 'water_tile':
        if (this.imgs.WATER) ctx.drawImage(this.imgs.WATER, preview.col * TILE, preview.row * TILE, TILE, TILE, x, y, size, size);
        else { ctx.fillStyle = '#1a5a9a'; ctx.fillRect(x, y, size, size); }
        break;
      case 'wall':
        if (this.imgs.WALLS) ctx.drawImage(this.imgs.WALLS, preview.col * TILE, preview.row * TILE, TILE, TILE, x, y, size, size);
        else { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x, y, size, size); }
        break;
      case 'roof':
        if (this.imgs.ROOFS) ctx.drawImage(this.imgs.ROOFS, preview.col * TILE, preview.row * TILE, TILE, TILE, x, y, size, size);
        else { ctx.fillStyle = '#8b2020'; ctx.fillRect(x, y, size, size); }
        break;
      case 'sheet16':
        if (img) ctx.drawImage(img, preview.col * TILE, preview.row * TILE, TILE, TILE, x, y, size, size);
        else { ctx.fillStyle = '#555'; ctx.fillRect(x, y, size, size); }
        break;
      case 'sheet32':
        if (img) ctx.drawImage(img, preview.col * 32, preview.row * 32, 32, 32, x, y, size, size);
        else { ctx.fillStyle = '#555'; ctx.fillRect(x, y, size, size); }
        break;
      case 'veg': {
        const s = VEG_SPRITES[preview.key];
        if (s) {
          const vimg = s.img ? this.imgs[s.img] : this.imgs.VEGETATION;
          if (vimg) {
            const a = s.w / s.h;
            let dw = size, dh = size;
            if (a > 1) dh = size / a; else dw = size * a;
            ctx.drawImage(vimg, s.x, s.y, s.w, s.h, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
          } else { ctx.fillStyle = '#555'; ctx.fillRect(x, y, size, size); }
        }
        break;
      }
      case 'tree':
        if (img) {
          // Draw the whole tree scaled to fit, with green background hint
          ctx.fillStyle = 'rgba(30,60,20,0.5)';
          ctx.fillRect(x, y, size, size);
          const a = img.width / img.height;
          let dw = size, dh = size;
          if (a > 1) dh = size / a; else dw = size * a;
          ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
        } else {
          ctx.fillStyle = '#2e7d32';
          ctx.fillRect(x, y, size, size);
          ctx.fillStyle = '#1b5e20';
          ctx.fillRect(x + size * 0.3, y + size * 0.6, size * 0.4, size * 0.4);
        }
        break;
      case 'img':
        if (img) {
          const a = img.width / img.height;
          let dw = size, dh = size;
          if (a > 1) dh = size / a; else dw = size * a;
          ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
        } else { ctx.fillStyle = '#555'; ctx.fillRect(x, y, size, size); }
        break;
    }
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
}
