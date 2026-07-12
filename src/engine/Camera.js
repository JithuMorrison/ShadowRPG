import { TS, CANVAS_W, CANVAS_H, getVP } from './constants.js';

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
  }

  follow(targetX, targetY, dt) {
    const cx = targetX - CANVAS_W / 2;
    const cy = targetY - CANVAS_H / 2;
    const spd = 8;
    this.x += (cx - this.x) * Math.min(1, spd * dt);
    this.y += (cy - this.y) * Math.min(1, spd * dt);
  }

  toWorld(sx, sy) { return { wx: sx + this.x, wy: sy + this.y }; }
  toScreen(wx, wy) { return { sx: wx - this.x, sy: wy - this.y }; }

  get visibleTiles() {
    const { VP_COLS, VP_ROWS } = getVP();
    const buf = 2;
    const x0 = Math.floor(this.x / TS) - buf;
    const y0 = Math.floor(this.y / TS) - buf;
    return { x0, y0, x1: x0 + VP_COLS + buf * 2, y1: y0 + VP_ROWS + buf * 2 };
  }
}
