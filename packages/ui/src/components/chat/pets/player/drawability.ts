import { create } from 'zustand';

export const usePetDrawability = create<{ canDraw: boolean }>(() => ({ canDraw: true }));
