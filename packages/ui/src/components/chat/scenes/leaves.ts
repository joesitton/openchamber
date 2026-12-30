import { TAU, between, crowd, fading, oneOf, type Scene, type SceneStage } from './scene';

export function createScene(stage: SceneStage): Scene {
  const colors = stage.dark ? ['#d9793a', '#c2502f', '#e0a83e', '#a8743a'] : ['#d08a4e', '#c06a48', '#d3aa4c', '#a98a5a'];
  const vein = stage.dark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(255, 255, 255, 0.53)';
  const leaves = crowd(stage, 11000, 260, () => ({
    x: between(0, stage.width), y: between(0, stage.height), angle: between(0, TAU), phase: between(0, TAU),
    size: between(7, 14), color: oneOf(colors), speed: between(20, 38),
  }));
  let time = 0;
  let gust = 0;

  return {
    step(seconds) {
      time += seconds;
      gust = fading(gust, 0.975, seconds);
      const { width, height } = stage;
      for (const leaf of leaves) {
        leaf.y += (leaf.speed * (1 + stage.liveliness * 0.7) + Math.cos(time * 1.6 + leaf.phase) * 13 - gust * 70) * seconds;
        leaf.x += (Math.sin(time * 0.8 + leaf.phase) * 30 + 8 + gust * 260) * seconds;
        leaf.angle += (Math.sin(time + leaf.phase) * 1.1 + gust * 5) * seconds;
        if (leaf.y > height + 20) {
          leaf.y = -20;
          leaf.x = between(0, width);
        }
        if (leaf.x > width + 20) leaf.x = -20;
        if (leaf.x < -20) leaf.x = width + 20;
      }
    },
    react() {
      gust = 1;
    },
    draw(canvas) {
      canvas.globalAlpha = 0.85;
      canvas.strokeStyle = vein;
      canvas.lineWidth = 0.9;
      for (const leaf of leaves) {
        const { size } = leaf;
        canvas.save();
        canvas.translate(leaf.x, leaf.y);
        canvas.rotate(leaf.angle);
        canvas.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(time * 1.1 + leaf.phase)));
        canvas.fillStyle = leaf.color;
        canvas.beginPath();
        canvas.moveTo(-size, 0);
        canvas.quadraticCurveTo(-size * 0.2, -size * 0.85, size, 0);
        canvas.quadraticCurveTo(-size * 0.2, size * 0.85, -size, 0);
        canvas.fill();
        canvas.beginPath();
        canvas.moveTo(-size * 1.35, 0);
        canvas.lineTo(size * 0.8, 0);
        canvas.stroke();
        canvas.restore();
      }
    },
  };
}
