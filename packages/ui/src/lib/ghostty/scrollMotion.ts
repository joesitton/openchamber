import type { GhosttyScrollbar } from './core';

const GLIDE_MS = 150;
const MAX_FRAME_MS = 50;
const FIRST_FRAME_MS = 1000 / 60;
const GLIDE_REST_PX = 0.5;
const WHEEL_TICK = 120;

/** Read `deltaMode` before `deltaY`: Firefox reports a wheel in lines only to code that asks for the unit first. */
export function isNotchedWheel(event: { readonly deltaMode: number; readonly wheelDeltaY?: number }): boolean {
  if (event.deltaMode !== 0) return true;
  const ticks = event.wheelDeltaY ?? 0;
  return ticks !== 0 && ticks % WHEEL_TICK === 0;
}

/** The scroll position between two rows, and the motion toward the next one. */
export class TerminalScrollMotion {
  /** CSS pixels the text sits above its row position, from 0 up to one cell height. */
  shift = 0;
  private direct = 0;
  private glide = 0;
  private lastFrameAt: number | null = null;

  get moving(): boolean {
    return this.glide !== 0;
  }

  push(pixels: number, animate: boolean): void {
    if (this.glide * pixels < 0) this.glide = 0;
    if (animate) {
      this.glide += pixels;
      return;
    }
    this.direct += pixels + this.glide;
    this.glide = 0;
  }

  /** Applies this frame's distance. Returns the rows the viewport has to move; `shift` holds the rest. */
  advance(now: number, cellHeight: number, scrollbar: GhosttyScrollbar | null): number {
    const distance = this.direct + this.glideStep(now);
    this.direct = 0;
    const maxOffset = scrollbar === null ? 0 : Math.max(0, scrollbar.total - scrollbar.len);
    const offset = scrollbar?.offset ?? 0;
    const wanted = offset * cellHeight + this.shift + distance;
    if (wanted <= 0 || wanted >= maxOffset * cellHeight) {
      this.reset();
      return (wanted <= 0 ? 0 : maxOffset) - offset;
    }
    const row = Math.floor(wanted / cellHeight);
    this.shift = wanted - row * cellHeight;
    return row - offset;
  }

  /** Ends any motion and puts the text back on whole rows. */
  reset(): void {
    this.shift = 0;
    this.stop();
  }

  /** Ends any motion where it is. */
  stop(): void {
    this.direct = 0;
    this.glide = 0;
    this.lastFrameAt = null;
  }

  private glideStep(now: number): number {
    if (this.glide === 0) return 0;
    const elapsed = this.lastFrameAt === null ? FIRST_FRAME_MS : Math.min(MAX_FRAME_MS, now - this.lastFrameAt);
    const step = this.glide * (1 - Math.exp((-3 * elapsed) / GLIDE_MS));
    const rest = this.glide - step;
    const arrived = Math.abs(rest) < GLIDE_REST_PX;
    this.lastFrameAt = arrived ? null : now;
    const distance = arrived ? this.glide : step;
    this.glide = arrived ? 0 : rest;
    return distance;
  }
}
