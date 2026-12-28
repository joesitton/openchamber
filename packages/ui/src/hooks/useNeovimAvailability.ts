import React from 'react';

import { loadNeovimAvailability, useNeovimStore } from '@/lib/neovim/neovimSessions';
import type { NeovimAvailability } from '@/lib/neovim/neovimApi';

export const useNeovimAvailability = (wanted: boolean, recheck = false): NeovimAvailability | null => {
  const availability = useNeovimStore((state) => state.availability);
  const unknown = availability === null;
  React.useEffect(() => {
    if (wanted && (unknown || recheck)) void loadNeovimAvailability();
  }, [recheck, unknown, wanted]);
  return availability;
};
