import React from 'react';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';

export const ContextReveal: React.FC<{ open: boolean; id: string; children: React.ReactNode }> = ({ open, id, children }) => (
  <Collapsible open={open}>
    <CollapsibleContent id={id} className="group/reveal duration-(--oc-motion-layout-duration) data-[ending-style]:duration-180">
      <div className="grid grid-rows-[1fr] transition-[grid-template-rows] duration-(--oc-motion-layout-duration) ease-(--oc-motion-layout-easing) group-data-[ending-style]/reveal:grid-rows-[0fr] group-data-[starting-style]/reveal:grid-rows-[0fr] group-data-[ending-style]/reveal:duration-180 motion-reduce:transition-none">
        <div className="-mx-1 min-h-0 min-w-0 overflow-hidden px-1">{children}</div>
      </div>
    </CollapsibleContent>
  </Collapsible>
);
