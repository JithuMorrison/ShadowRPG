/**
 * Sprite — animates a horizontal strip spritesheet.
 * srcW/srcH: source frame size in the image
 * dstW/dstH: drawn size on canvas
 */
export class Sprite {
  constructor({ img, frames, fps = 8, loop = true, srcW, srcH, dstW, dstH }) {
    this.img    = img;
    this.frames = frames;
    this.fps    = fps;
    this.loop   = loop;
    this.srcW   = srcW;
    this.srcH   = srcH;
    this.dstW   = dstW ?? srcW;
    this.dstH   = dstH ?? srcH;
    this.frame  = 0;
    this.t      = 0;
    this.done   = false;
  }

  reset() { this.frame = 0; this.t = 0; this.done = false; }

  update(dt) {
    if (this.done) return;
    this.t += dt;
    const dur = 1 / this.fps;
    while (this.t >= dur) {
      this.t -= dur;
      this.frame++;
      if (this.frame >= this.frames) {
        if (this.loop) this.frame = 0;
        else { this.frame = this.frames - 1; this.done = true; }
      }
    }
  }

  /**
   * Draw at integer canvas position (x, y).
   * Uses a clipping rect equal to dstW×dstH so no pixel bleeds outside the cell.
   */
  draw(ctx, x, y, flipX = false) {
    if (!this.img) return;
    const px = x | 0;
    const py = y | 0;
    const dw = this.dstW;
    const dh = this.dstH;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Clip to the exact destination rect — prevents any bleed from adjacent frames
    ctx.beginPath();
    ctx.rect(px, py, dw, dh);
    ctx.clip();

    if (flipX) {
      // Mirror: translate to right edge, flip, draw at 0
      ctx.translate(px + dw, py);
      ctx.scale(-1, 1);
      ctx.drawImage(
        this.img,
        this.frame * this.srcW, 0, this.srcW, this.srcH,
        0, 0, dw, dh
      );
    } else {
      ctx.drawImage(
        this.img,
        this.frame * this.srcW, 0, this.srcW, this.srcH,
        px, py, dw, dh
      );
    }

    ctx.restore();
  }
}
