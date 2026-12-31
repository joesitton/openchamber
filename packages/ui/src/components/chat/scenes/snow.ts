import { TAU, between, crowd, fading, type Scene, type SceneStage } from './scene';

const DRIFT_STEP = 6;
const DRIFT_MAX = 8;

export function createScene(stage: SceneStage): Scene {
  const flakes = crowd(stage, 1700, 1200, () => ({
    x: between(0, stage.width), y: between(0, stage.height), depth: between(0.3, 1), phase: between(0, TAU),
  }));
  let drift = new Float32Array(0);
  let gust = 0;
  let time = 0;

  const settle = (seconds: number) => {
    const last = drift.length - 1;
    for (let i = 1; i < last; i++) drift[i] += ((drift[i - 1] + drift[i + 1]) / 2 - drift[i]) * 0.05;
    for (let i = 0; i <= last; i++) drift[i] = i === 0 || i === last ? 0 : drift[i] * (1 - seconds * 0.012);
  };

  return {
    step(seconds) {
      time += seconds;
      gust = fading(gust, 0.975, seconds);
      const { width, height, ledge } = stage;
      const columns = ledge ? Math.max(2, Math.floor((ledge.end - ledge.start) / DRIFT_STEP)) : 0;
      if (columns !== drift.length) drift = new Float32Array(columns);
      for (const flake of flakes) {
        flake.y += flake.depth * (34 + stage.liveliness * 45) * seconds;
        flake.x += (Math.sin(time * 0.7 + flake.phase) * 11 + gust * 150 * flake.depth) * seconds;
        if (flake.x < -5) flake.x = width + 4;
        if (flake.x > width + 5) flake.x = -4;
        const landed = ledge && flake.depth > 0.62 && flake.y > ledge.top - 2 && flake.y < ledge.top + 8
          && flake.x > ledge.start + 8 && flake.x < ledge.end - 8;
        if (landed) {
          const column = Math.min(columns - 1, Math.floor((flake.x - ledge.start) / DRIFT_STEP));
          if (drift[column] < DRIFT_MAX) drift[column] += 1.5;
        }
        if (landed || flake.y > height + 5) {
          flake.y = -6;
          flake.x = between(0, width);
        }
      }
      settle(seconds);
    },
    react() {
      gust = Math.random() < 0.5 ? -1 : 1;
      drift.fill(0);
    },
    draw(canvas) {
      canvas.fillStyle = stage.dark ? '#ffffff' : '#93a9bf';
      for (const flake of flakes) {
        canvas.globalAlpha = 0.25 + flake.depth * 0.65;
        canvas.beginPath();
        canvas.arc(flake.x, flake.y, flake.depth * 2.9, 0, TAU);
        canvas.fill();
      }
    },
    drawOnLedge(canvas) {
      const { ledge } = stage;
      if (!ledge || drift.length === 0) return;
      canvas.fillStyle = stage.dark ? '#e4ebf2' : '#b9c9d8';
      canvas.beginPath();
      canvas.moveTo(ledge.start + DRIFT_STEP, ledge.top + 3);
      for (let i = 1; i < drift.length - 1; i++) canvas.lineTo(ledge.start + i * DRIFT_STEP + 3, ledge.top + 1 - drift[i]);
      canvas.lineTo(ledge.end - DRIFT_STEP, ledge.top + 3);
      canvas.fill();
    },
  };
}
