import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { useChatSurfaceMode } from '@/components/chat/useChatSurfaceMode';
import { isVSCodeRuntime } from '@/lib/desktop';
import { useUIStore } from '@/stores/useUIStore';

export const useBuddiesShown = (): boolean => {
  const { pinned } = useChatColumnActions();
  const surface = useChatSurfaceMode();
  const isMobile = useUIStore((state) => state.isMobile);
  return !pinned && !isMobile && surface !== 'mini-chat' && !isVSCodeRuntime();
};
