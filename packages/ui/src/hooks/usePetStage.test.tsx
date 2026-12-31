import { afterEach, beforeEach, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import type { DressedLook } from '@/components/chat/pets/petState';
import type { createPetStage } from '@/components/chat/pets/player/stage';
import { usePetStage } from './usePetStage';

const drops: boolean[] = [];
const idle = () => undefined;
const createStage: typeof createPetStage = (_host, _look, { dropsIn = false } = {}) => {
  drops.push(dropsIn);
  return { show: idle, helpers: idle, hover: idle, watch: idle, still: idle, destroy: idle };
};

const Subject: React.FC<{ kind: DressedLook['kind']; dropsIn: boolean }> = ({ kind, dropsIn }) => {
  const { hostRef } = usePetStage({ look: { kind, coat: 0, hasHat: false }, state: 'think', hovered: false, watching: false, dropsIn }, createStage);
  return <span ref={hostRef} />;
};

let win: Window;
let root: Root;

beforeEach(() => {
  win = new Window();
  Object.assign(globalThis, { window: win, document: win.document, IS_REACT_ACT_ENVIRONMENT: true });
  drops.length = 0;
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await act(async () => root.unmount());
  await win.happyDOM.close();
});

const render = (kind: DressedLook['kind'], dropsIn = true) => act(async () => root.render(<Subject kind={kind} dropsIn={dropsIn} />));

test('a new subagent drops in once, and a new look does not make it arrive again', async () => {
  await render('cat');
  await render('frog');
  await render('cat');
  expect(drops).toEqual([true, false, false]);
});

test('a subagent that was already there never drops in', async () => {
  await render('cat', false);
  await render('frog');
  expect(drops).toEqual([false, false]);
});
