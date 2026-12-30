import { TAU, between, fading, many, oneOf, type Scene, type SceneStage } from './scene';

const TILT = -0.3;
const FLATTEN = 0.42;

export function createScene(stage: SceneStage): Scene {
  const colors = stage.dark ? ['#ffffff', '#f7ca88', '#7cafc2'] : ['#5a5048', '#8c5520', '#3d6a86'];
  const bodies = many(110 * stage.density, () => ({ reach: between(0, 1), angle: between(0, TAU), size: between(1, 2.6), color: oneOf(colors) }));
  const orbit = (reach: number) => 40 + reach * Math.max(0, stage.width * 0.62 - 40);
  let push = 0;

  return {
    step(seconds) {
      push = fading(push, 0.97, seconds);
      for (const body of bodies) body.angle = (body.angle + seconds * (1 + stage.liveliness * 1.2) * 900 / orbit(body.reach) ** 1.5) % TAU;
    },
    react() {
      push = 1;
    },
    draw(canvas) {
      const centerX = stage.width / 2;
      const centerY = stage.height * 0.42;
      const cos = Math.cos(TILT);
      const sin = Math.sin(TILT);
      for (const body of bodies) {
        const radius = orbit(body.reach) * (1 + push * 0.25);
        canvas.strokeStyle = canvas.fillStyle = body.color;
        canvas.lineWidth = body.size * 0.7;
        canvas.globalAlpha = 0.28;
        canvas.beginPath();
        canvas.ellipse(centerX, centerY, radius, radius * FLATTEN, TILT, body.angle - 0.35, body.angle);
        canvas.stroke();
        const x = Math.cos(body.angle) * radius;
        const y = Math.sin(body.angle) * radius * FLATTEN;
        canvas.globalAlpha = 0.9;
        canvas.beginPath();
        canvas.arc(centerX + x * cos - y * sin, centerY + x * sin + y * cos, body.size, 0, TAU);
        canvas.fill();
      }
    },
  };
}
