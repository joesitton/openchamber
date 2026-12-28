import { useStableCallback } from '@/hooks/useStableCallback';
import type { ContextPanelMode } from '@/lib/surfaces/modes';
import { storedZoneSize, type ContextZone } from '@/lib/workspace/zones';
import { useUIStore } from '@/stores/useUIStore';

export const useDockedZoneSize = (zone: ContextZone, mode: ContextPanelMode | undefined) => {
  const size = useUIStore((state) => storedZoneSize(state, zone, mode));
  const saveDraggedSize = useStableCallback((from: number, to: number) => {
    const { contextSurfaceSizesRemembered, setContextZoneSize } = useUIStore.getState();
    if (contextSurfaceSizesRemembered && (!mode || from === to)) return;
    setContextZoneSize(zone, to, mode);
  });
  return [size, saveDraggedSize] as const;
};
