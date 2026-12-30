import { between, fading, many, offscreen, type Scene, type SceneStage } from './scene';

const DARK = ['92, 240, 170', '70, 190, 220', '170, 110, 230'];
const LIGHT = ['90, 190, 140', '90, 160, 200', '190, 140, 200'];

const curtainStrip = (rgb: string): HTMLCanvasElement => {
  const { canvas, context } = offscreen(2, 64);
  const gradient = context.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, `rgba(${rgb}, 0)`);
  gradient.addColorStop(0.72, `rgba(${rgb}, 0.55)`);
  gradient.addColorStop(0.9, `rgba(${rgb}, 0.85)`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 2, 64);
  return canvas;
};

export function createScene(stage: SceneStage): Scene {
  const sky = offscreen(Math.min(320, Math.max(30, stage.width / 6)), Math.min(240, stage.height / 6));
  const curtains = (stage.dark ? DARK : LIGHT).map((rgb, index) => ({ strip: curtainStrip(rgb), base: 0.42 + index * 0.13, phase: index * 2.1 }));
  const stars = many(Math.min(400, stage.width * stage.height / 6000), () => ({ x: Math.random(), y: between(0, 0.8), size: between(0.6, 1.5) }));
  let time = between(0, 50);
  let flare = 0;

  return {
    step(seconds) {
      time += seconds * (0.5 + stage.liveliness * 0.9);
      flare = fading(flare, 0.97, seconds);
    },
    react() {
      flare = 1;
    },
    draw(canvas) {
      if (stage.dark) {
        canvas.fillStyle = '#ffffff';
        canvas.globalAlpha = 0.45;
        for (const star of stars) canvas.fillRect(star.x * stage.width, star.y * stage.height, star.size, star.size);
      }
      const { width, height } = sky.canvas;
      sky.context.clearRect(0, 0, width, height);
      for (const { strip, base, phase } of curtains) {
        for (let x = 0; x < width; x++) {
          const along = x / width * 6;
          const foot = height * (base + 0.11 * Math.sin(along * 0.9 + time * 0.32 + phase) + 0.05 * Math.sin(along * 2.3 - time * 0.5 + phase * 2));
          const length = height * (0.38 + 0.14 * Math.sin(along * 1.7 + time * 0.4 + phase) + flare * 0.2);
          sky.context.globalAlpha = Math.max(0, 0.36 + 0.22 * Math.sin(along * 5 + time * 1.1 + phase) + 0.14 * Math.sin(along * 13 - time * 1.7));
          sky.context.drawImage(strip, x, foot - length, 1.6, length);
        }
      }
      canvas.imageSmoothingQuality = 'high';
      canvas.globalAlpha = stage.dark ? 0.95 : 0.7;
      canvas.drawImage(sky.canvas, 0, 0, stage.width, stage.height);
    },
  };
}
