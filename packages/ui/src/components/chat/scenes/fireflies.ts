import { TAU, between, crowd, fading, glow, type Scene, type SceneStage } from './scene';

const wrap = (value: number, size: number) => ((value % size) + size) % size;

export function createScene(stage: SceneStage): Scene {
  const light = stage.dark ? glow('225, 240, 120', 1, 48) : glow('222, 164, 50', 1, 48);
  const flies = crowd(stage, 3600, 600, () => ({
    x: between(0, stage.width), y: between(0, stage.height), heading: between(0, TAU), phase: between(0, TAU), size: between(13, 34), speed: between(8, 20),
  }));
  let blink = 0;
  let alarm = 0;

  return {
    step(seconds) {
      blink += seconds * (0.9 + stage.liveliness * 0.9);
      alarm = fading(alarm, 0.97, seconds);
      for (const fly of flies) {
        fly.heading += between(-7.2, 7.2) * seconds;
        const travel = fly.speed * (1 + stage.liveliness + alarm * 4) * seconds;
        fly.x = wrap(fly.x + Math.cos(fly.heading) * travel, stage.width);
        fly.y = wrap(fly.y + Math.sin(fly.heading) * travel, stage.height);
      }
    },
    react() {
      alarm = 1;
    },
    draw(canvas) {
      for (const fly of flies) {
        const brightness = Math.max(alarm * 0.8, Math.max(0, Math.sin(blink + fly.phase)) ** 1.6);
        if (brightness < 0.03) continue;
        canvas.globalAlpha = brightness;
        canvas.drawImage(light, fly.x - fly.size / 2, fly.y - fly.size / 2, fly.size, fly.size);
      }
    },
  };
}
