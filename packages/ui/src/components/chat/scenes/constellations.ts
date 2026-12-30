import { TAU, between, crowd, fading, type Scene, type SceneStage } from './scene';

const LINK = 5200;
const POINTER_LINK = 21000;

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

export function createScene(stage: SceneStage): Scene {
  const stars = crowd(stage, 4300, 360, () => ({
    x: between(0, stage.width), y: between(0, stage.height), vx: between(-7, 7), vy: between(-7, 7), size: between(1, 2.1),
  }));
  let rush = 0;

  const link = (canvas: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, limit: number, strength: number) => {
    const distance = (fromX - toX) ** 2 + (fromY - toY) ** 2;
    if (distance >= limit) return;
    canvas.globalAlpha = (1 - distance / limit) * strength;
    canvas.beginPath();
    canvas.moveTo(fromX, fromY);
    canvas.lineTo(toX, toY);
    canvas.stroke();
  };

  return {
    step(seconds) {
      rush = fading(rush, 0.96, seconds);
      const { width, height } = stage;
      const travel = seconds * (1 + stage.liveliness * 2.5 + rush * 12);
      for (const star of stars) {
        star.x += star.vx * travel;
        star.y += star.vy * travel;
        if (star.x < 0 || star.x > width) star.vx *= -1;
        if (star.y < 0 || star.y > height) star.vy *= -1;
        star.x = clamp(star.x, width);
        star.y = clamp(star.y, height);
      }
    },
    react() {
      rush = 1;
    },
    draw(canvas) {
      const { pointer } = stage;
      canvas.strokeStyle = canvas.fillStyle = stage.dark ? '#cfe3f2' : '#56707f';
      canvas.lineWidth = 0.9;
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        for (let j = i + 1; j < stars.length; j++) link(canvas, star.x, star.y, stars[j].x, stars[j].y, LINK, 0.42);
        if (pointer) link(canvas, star.x, star.y, pointer.x, pointer.y, POINTER_LINK, 0.9);
        canvas.globalAlpha = 0.9;
        canvas.beginPath();
        canvas.arc(star.x, star.y, star.size, 0, TAU);
        canvas.fill();
      }
    },
  };
}
