type Span = { start: number; end: number };

export type SceneStage = {
  width: number;
  height: number;
  dark: boolean;
  liveliness: number;
  density: number;
  pointer: { x: number; y: number } | null;
  lane: Span;
  ledge: (Span & { top: number }) | null;
};

export type Scene = {
  step(seconds: number): void;
  draw(canvas: CanvasRenderingContext2D): void;
  drawOnLedge?(canvas: CanvasRenderingContext2D): void;
  react(): void;
};

export type SceneFactory = (stage: SceneStage) => Scene;

export const TAU = Math.PI * 2;

export const between = (low: number, high: number): number => low + Math.random() * (high - low);

export const oneOf = <T>(values: readonly T[]): T => values[Math.floor(Math.random() * values.length)];

export const many = <T>(count: number, make: (index: number) => T): T[] => (
  Array.from({ length: Math.max(1, Math.floor(count)) }, (_, index) => make(index))
);

export const crowd = <T>(stage: SceneStage, areaPerParticle: number, cap: number, make: (index: number) => T): T[] => (
  many(Math.min(cap, stage.width * stage.height / areaPerParticle) * stage.density, make)
);

export const fading = (value: number, keep: number, seconds: number): number => value * keep ** (seconds * 30);

export const offscreen = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.floor(width));
  canvas.height = Math.max(2, Math.floor(height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas context');
  return { canvas, context };
};

export const glow = (rgb: string, alpha: number, size: number): HTMLCanvasElement => {
  const { canvas, context } = offscreen(size, size);
  const half = size / 2;
  const gradient = context.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  gradient.addColorStop(0.25, `rgba(${rgb}, 0.45)`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return canvas;
};
