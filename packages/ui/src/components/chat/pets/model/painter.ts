import * as THREE from 'three';
import { CLIPS, type ClipName, type Frame, type ModelLook } from './clips';
import { LAPTOP_CLIPS, type LaptopClip } from './laptopMoves';
import { eachPart } from './parts';
import { laptopScene, sceneAt } from './scenes';

const SHADOW_PIXELS = 2048;

const lightFor = (sun: THREE.DirectionalLight, { left, right, top }: Frame): void => {
  const { camera } = sun.shadow;
  Object.assign(camera, { left: Math.min(-40, left - 8), right: Math.max(40, right + 10), top: Math.max(40, top + 6), bottom: -40, near: 1, far: 140 });
  camera.updateProjectionMatrix();
};

const sunlight = (): THREE.DirectionalLight => {
  const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  sun.position.set(-16, 34, 46);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.35;
  sun.shadow.intensity = 0.3;
  return sun;
};

export type Painter = {
  paint: (look: ModelLook, clip: ClipName, index: number, width: number) => void;
  paintLaptop: (clip: LaptopClip, index: number, width: number) => void;
  dispose: () => void;
};

export const createPainter = (canvas: OffscreenCanvas | HTMLCanvasElement): Painter => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const sun = sunlight();
  scene.add(sun);
  const camera = new THREE.OrthographicCamera();
  camera.position.set(0, 0, 100);

  let keepsShadersAlive: THREE.Object3D | undefined;
  const freeLastFrame = () => {
    if (!keepsShadersAlive) return;
    eachPart(keepsShadersAlive, ({ geometry, material }) => {
      geometry.dispose();
      material.dispose();
    });
    keepsShadersAlive = undefined;
  };

  const draw = (subject: THREE.Object3D, frame: Frame, width: number) => {
    const height = Math.round((width * (frame.top - frame.bottom)) / (frame.right - frame.left));
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    Object.assign(camera, { ...frame, near: 1, far: 200 });
    camera.updateProjectionMatrix();
    lightFor(sun, frame);
    scene.add(subject);
    renderer.render(scene, camera);
    scene.remove(subject);
    freeLastFrame();
    keepsShadersAlive = subject;
    if (renderer.getContext().isContextLost()) throw new Error('The graphics context was lost while drawing');
  };

  return {
    paint: (look, clip, index, width) => draw(sceneAt(look, clip, index), CLIPS[clip].frame, width),
    paintLaptop: (clip, index, width) => draw(laptopScene(clip, index), LAPTOP_CLIPS[clip].frame, width),
    dispose: () => {
      freeLastFrame();
      sun.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
};
