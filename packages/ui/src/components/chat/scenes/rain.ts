import { TAU, between, crowd, fading, many, type Scene, type SceneStage } from './scene';

const BEADS = 260;
const RINGS = 70;
const NEAREST = 0.35;
const LAYERS = 3;
const LAYER_DEPTH = (1 - NEAREST) / LAYERS;

export function createScene(stage: SceneStage): Scene {
  const respawn = () => between(0, stage.width + 60);
  const drops = crowd(stage, 1300, 1500, () => ({ x: respawn(), y: between(0, stage.height), depth: between(NEAREST, 1) }));
  const beads = many(BEADS, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0, floor: 0, onLedge: false }));
  const rings = many(RINGS, () => ({ x: 0, y: 0, age: 1, scale: 0, onLedge: false }));
  let nextBead = 0;
  let nextRing = 0;
  let wind = 0;

  const splash = (x: number, y: number, depth: number, onLedge: boolean) => {
    Object.assign(rings[nextRing], { x, y, age: 0, scale: depth * (onLedge ? 0.75 : 1), onLedge });
    nextRing = (nextRing + 1) % RINGS;
    const count = 3 + Math.floor(Math.random() * 5 * depth);
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + between(-1.05, 1.05);
      const speed = between(45, 135) * depth;
      Object.assign(beads[nextBead], {
        x: x + Math.cos(angle) * 2, y: y - 1, vx: Math.cos(angle) * speed * 0.75, vy: Math.sin(angle) * speed,
        life: 1, size: between(0.5, 1.35) * depth, floor: y, onLedge,
      });
      nextBead = (nextBead + 1) % BEADS;
    }
  };

  const falling = () => Math.floor(drops.length * (0.45 + stage.liveliness * 0.55));

  const drawSplashes = (canvas: CanvasRenderingContext2D, onLedge: boolean) => {
    canvas.strokeStyle = canvas.fillStyle = stage.dark ? '#b4cfe9' : '#6283a0';
    for (const ring of rings) {
      if (ring.age >= 1 || ring.onLedge !== onLedge) continue;
      const radius = (2 + (onLedge ? 7 : 14) * (1 - (1 - ring.age) ** 3)) * ring.scale;
      canvas.lineWidth = 1.1 * (1 - ring.age) + 0.2;
      canvas.globalAlpha = (1 - ring.age) * (onLedge ? 0.45 : 0.75);
      canvas.beginPath();
      canvas.ellipse(ring.x, ring.y, radius, radius * (onLedge ? 0.16 : 0.3), 0, onLedge ? Math.PI : 0, TAU);
      canvas.stroke();
      if (ring.age < 0.22) {
        const crown = Math.sin(ring.age / 0.22 * Math.PI);
        canvas.globalAlpha = 0.5 * crown;
        canvas.beginPath();
        canvas.ellipse(ring.x, ring.y, 2.2 * ring.scale, (3 + 4 * ring.scale) * crown, 0, Math.PI, TAU);
        canvas.fill();
      }
    }
    for (const bead of beads) {
      if (bead.life <= 0 || bead.onLedge !== onLedge) continue;
      canvas.globalAlpha = Math.min(1, bead.life * 1.4) * 0.9;
      canvas.beginPath();
      canvas.arc(bead.x, bead.y, bead.size, 0, TAU);
      canvas.fill();
    }
  };

  return {
    step(seconds) {
      wind = fading(wind, 0.97, seconds);
      const { height, ledge } = stage;
      const depthOfGround = Math.min(70, height * 0.16);
      const count = falling();
      for (let i = 0; i < count; i++) {
        const drop = drops[i];
        const speed = drop.depth * drop.depth * 430 + 230;
        drop.y += speed * seconds;
        drop.x -= (speed * 0.11 + wind * 200) * seconds;
        const ground = height - 3 - (1 - drop.depth) / (1 - NEAREST) * depthOfGround;
        const onLedge = ledge !== null && drop.depth > 0.55 && drop.y > ledge.top && drop.y < ledge.top + speed * seconds + 4
          && drop.x > ledge.start + 9 && drop.x < ledge.end - 9;
        if (onLedge) splash(drop.x, ledge.top, drop.depth * 0.9, true);
        else if (drop.y <= ground) continue;
        else if (drop.depth > 0.45) splash(drop.x, ground, drop.depth, false);
        drop.y = -between(0, 60);
        drop.x = respawn();
      }
      for (const ring of rings) ring.age = Math.min(1, ring.age + seconds * 1.9);
      for (const bead of beads) {
        if (bead.life <= 0) continue;
        bead.vy += 520 * seconds;
        bead.x += bead.vx * seconds;
        bead.y += bead.vy * seconds;
        bead.life = bead.y > bead.floor && bead.vy > 0 ? 0 : bead.life - seconds * 1.3;
      }
    },
    react() {
      wind = 1;
      const { ledge } = stage;
      if (!ledge) return;
      for (let i = 0; i < 22; i++) splash(between(ledge.start + 10, ledge.end - 10), ledge.top, between(0.7, 1), true);
    },
    draw(canvas) {
      canvas.strokeStyle = stage.dark ? '#b4cfe9' : '#6283a0';
      canvas.lineCap = 'round';
      const count = falling();
      for (let layer = 0; layer < LAYERS; layer++) {
        const near = NEAREST + layer * LAYER_DEPTH;
        for (const head of [false, true]) {
          canvas.globalAlpha = (0.13 + layer * 0.13) * (head ? 2 : 1);
          canvas.lineWidth = 0.6 + layer * 0.38;
          canvas.beginPath();
          for (let i = 0; i < count; i++) {
            const { x, y, depth } = drops[i];
            if (depth < near || depth >= near + LAYER_DEPTH) continue;
            const length = (9 + depth * depth * 24) * (head ? 0.45 : 1);
            canvas.moveTo(x, y);
            canvas.lineTo(x + length * (0.11 + wind * 0.3), y - length);
          }
          canvas.stroke();
        }
      }
      drawSplashes(canvas, false);
    },
    drawOnLedge(canvas) {
      if (stage.ledge) drawSplashes(canvas, true);
    },
  };
}
