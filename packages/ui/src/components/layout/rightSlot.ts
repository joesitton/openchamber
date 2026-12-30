import { create } from 'zustand';
import type { ContextZone } from '@/lib/workspace/zones';


type RightSlotState = {
  workStatusHost: HTMLElement | null;
  workStatusReserved: boolean;
  workStatusBesidePanel: boolean;
  chatCovered: boolean;
  sideSessionId: string | null;
};

export const useRightSlotStore = create<RightSlotState>(() => ({
  workStatusHost: null,
  workStatusReserved: false,
  workStatusBesidePanel: false,
  chatCovered: false,
  sideSessionId: null,
}));

export const setWorkStatusHost = (node: HTMLElement | null): void => {
  if (useRightSlotStore.getState().workStatusHost !== node) useRightSlotStore.setState({ workStatusHost: node });
};

export const setChatCovered = (covered: boolean): void => {
  if (useRightSlotStore.getState().chatCovered !== covered) useRightSlotStore.setState({ chatCovered: covered });
};

export const setSideSessionId = (sessionId: string | null): void => {
  if (useRightSlotStore.getState().sideSessionId !== sessionId) useRightSlotStore.setState({ sideSessionId: sessionId });
};

export const isZoneCoveredByPage = (zone: ContextZone, chatCovered: boolean): boolean =>
  zone === 'bottom' && chatCovered;

export const setWorkStatusColumn = (reserved: boolean, besidePanel: boolean): void => {
  const state = useRightSlotStore.getState();
  if (state.workStatusReserved !== reserved || state.workStatusBesidePanel !== besidePanel) {
    useRightSlotStore.setState({ workStatusReserved: reserved, workStatusBesidePanel: besidePanel });
  }
};
