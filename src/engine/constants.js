// Tile source size in spritesheets
export const TILE = 16;
// Render scale: each tile = 48px on screen
export const SCALE = 3;
export const TS = TILE * SCALE; // 48px per tile on screen

// Entity sprite source sizes
export const CHAR_SRC  = 64;
export const CHAR_DRAW = TS;

export const VEG_SPRITES = {
  v_bush_1:  { x: 2, y: 5, w: 29, h: 27 },
  v_bush_2:  { x: 50, y: 5, w: 29, h: 27 },
  v_bush_3:  { x: 98, y: 5, w: 29, h: 27 },
  v_bush_4:  { x: 146, y: 5, w: 29, h: 27 },
  v_tree_tall_1: { x: 3, y: 32, w: 42, h: 64 },
  v_tree_tall_2: { x: 51, y: 32, w: 42, h: 64 },
  v_tree_tall_3: { x: 99, y: 32, w: 42, h: 64 },
  v_tree_tall_4: { x: 147, y: 32, w: 42, h: 64 },
  v_tree_round_1: { x: 2, y: 99, w: 43, h: 43 },
  v_tree_round_2: { x: 50, y: 99, w: 43, h: 43 },
  v_tree_round_3: { x: 98, y: 99, w: 43, h: 43 },
  v_tree_round_4: { x: 146, y: 99, w: 43, h: 43 },
  v_plant_1: { x: 260, y: 0, w: 9, h: 16 },
  v_plant_2: { x: 276, y: 0, w: 11, h: 14 },
  v_plant_3: { x: 243, y: 2, w: 9, h: 11 },
  v_plant_4: { x: 293, y: 3, w: 9, h: 11 },
  v_plant_5: { x: 308, y: 4, w: 8, h: 10 },
  v_flower_1: { x: 290, y: 19, w: 13, h: 9 },
  v_flower_2: { x: 306, y: 20, w: 11, h: 8 },
  v_flower_3: { x: 323, y: 20, w: 11, h: 10 },
  v_bush_large_1: { x: 197, y: 65, w: 34, h: 31 },
  v_bush_large_2: { x: 196, y: 98, w: 39, h: 46 },
  v_tree_pine_1: { x: 4, y: 4, w: 37, h: 76, img: 'TREE_2_SIZE_3' },
  v_tree_pine_2: { x: 52, y: 4, w: 37, h: 76, img: 'TREE_2_SIZE_3' },
  v_tree_pine_3: { x: 99, y: 6, w: 40, h: 74, img: 'TREE_2_SIZE_3' },
  v_tree_pine_4: { x: 4, y: 84, w: 37, h: 76, img: 'TREE_2_SIZE_3' },
  v_tree_pine_5: { x: 52, y: 84, w: 37, h: 76, img: 'TREE_2_SIZE_3' }
};

// Storage keys
export const WORLD_KEY  = 'rpg_world_v3';
export const PLAYER_KEY = 'rpg_player_v3';

// Canvas size is set dynamically to window size in App.jsx
// These are fallback values used before resize
export let CANVAS_W = window.innerWidth;
export let CANVAS_H = window.innerHeight;

export function updateCanvasSize(w, h) {
  CANVAS_W = w;
  CANVAS_H = h;
}

// Viewport tile counts — recalculated from canvas size
export function getVP() {
  return {
    VP_COLS: Math.ceil(CANVAS_W / TS) + 2,
    VP_ROWS: Math.ceil(CANVAS_H / TS) + 2,
  };
}
