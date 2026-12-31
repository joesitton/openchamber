import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { usePetDrawability } from '@/components/chat/pets/player/drawability';
import { useChatSurfaceMode } from '@/components/chat/useChatSurfaceMode';
import { isVSCodeRuntime } from '@/lib/desktop';
import { useUIStore } from '@/stores/useUIStore';

export const usePetsInApp = (): boolean => {
  const isMobile = useUIStore((state) => state.isMobile);
  const petsEnabled = useUIStore((state) => state.petsEnabled);
  const canDraw = usePetDrawability((state) => state.canDraw);
  return petsEnabled && canDraw && !isMobile && !isVSCodeRuntime();
};

export const usePetsShown = (): boolean => {
  const { pinned } = useChatColumnActions();
  const surface = useChatSurfaceMode();
  const inApp = usePetsInApp();
  return inApp && !pinned && surface !== 'mini-chat';
};
