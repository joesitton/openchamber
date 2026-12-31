import React from 'react';
import type { Session } from '@/lib/opencode/model';

export const HomeCardTitle: React.FC<{ session: Session; title: string; onOpen: () => void }> = ({ session, title, onOpen }) => (
  <button type="button" data-home-item="card" data-home-id={session.id} onClick={onOpen} dir="auto" className="truncate rounded-sm oc-ui-start-align text-start typography-ui-label font-medium text-foreground outline-none">
    {title}
  </button>
);
