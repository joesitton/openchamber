import React from 'react';

import { SimpleMarkdownRenderer } from '@/components/chat/MarkdownRenderer';
import { fenceUiBlocks } from '@/components/chat/uiBlocks/taggedBlocks';
import { useProgramCheck } from '@/components/chat/uiBlocks/useUiBlockComponent';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';

export const BuddyReport: React.FC<{ report: string; directory: string | null }> = ({ report, directory }) => {
  useProgramCheck(report);
  return (
    <ScrollableOverlay outerClassName="mt-3 max-h-80" useScrollShadow scrollShadowSize={24} disableHorizontal data-buddy-report="">
      <SimpleMarkdownRenderer content={fenceUiBlocks(report)} directory={directory} singleTilde={false} variant="tool" enableFileReferences={false} uiBlocks />
    </ScrollableOverlay>
  );
};
