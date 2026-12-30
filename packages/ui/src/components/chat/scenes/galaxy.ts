import { TAU, between, crowd, fading, glow, many, oneOf, type Scene, type SceneStage } from './scene';

const ARMS = 3;

export function createScene(stage: SceneStage): Scene {
  const colors = stage.dark ? ['#ffffff', '#f3cf9a', '#a9c9ff', '#d3a7e6'] : ['#5a5048', '#a8692c', '#4b7596', '#8a5f9e'];
  const besideText = () => stage.lane.start > 30;
  const reach = () => stage.width * (besideText() ? 0.6 : 0.55);
  const arms = many(1500 * stage.density, (index) => {
    const share = Math.random() ** 0.62;
    const color = share < 0.28 ? (Math.random() < 0.7 ? 1 : 0) : oneOf([0, 2, 2, 3]);
    const angle = index % ARMS * TAU / ARMS + Math.log((share * reach() + 4) / 8 + 1) * 2.1 + between(-0.58, 0.58);
    return { share, color, angle, size: between(1, 2.4) };
  }).sort((a, b) => a.color - b.color);
  const stars = crowd(stage, 3600, 600, () => ({ x: Math.random(), y: Math.random(), phase: between(0, TAU), size: between(0.5, 1.3) }));
  const core = stage.dark ? glow('255, 220, 170', 0.55, 128) : glow('214, 150, 80', 0.4, 128);
  let time = 0;
  let spin = 0;

  return {
    step(seconds) {
      time += seconds * (1 + stage.liveliness * 2.2 + spin * 6);
      spin = fading(spin, 0.96, seconds);
    },
    react() {
      spin = 1;
    },
    draw(canvas) {
      const { width, height } = stage;
      const radius = reach();
      canvas.fillStyle = colors[0];
      for (const star of stars) {
        canvas.globalAlpha = 0.3 + 0.3 * Math.sin(time * 1.3 + star.phase);
        canvas.fillRect(star.x * width, star.y * height, star.size, star.size);
      }
      canvas.save();
      canvas.translate(besideText() ? (stage.lane.end + width) / 2 : width / 2, height * 0.52);
      canvas.rotate(-0.42);
      canvas.globalAlpha = 1;
      canvas.drawImage(core, -radius * 0.42, -radius * 0.2, radius * 0.84, radius * 0.4);
      let color = -1;
      for (const star of arms) {
        if (star.color !== color) {
          color = star.color;
          canvas.fillStyle = colors[color];
        }
        const distance = star.share * radius + 4;
        const angle = star.angle + time * 0.05 * (1 + 40 / (distance + 30));
        canvas.globalAlpha = 0.85 - 0.5 * star.share;
        canvas.fillRect(Math.cos(angle) * distance, Math.sin(angle) * distance * 0.46, star.size, star.size);
      }
      canvas.restore();
    },
  };
}
