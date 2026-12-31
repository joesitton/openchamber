import React from 'react';

import { SimpleMarkdownRenderer } from '@/components/chat/MarkdownRenderer';
import { fenceUiBlocks } from '@/components/chat/uiBlocks/taggedBlocks';
import { useProgramCheck } from '@/components/chat/uiBlocks/useUiBlockComponent';
import { CopyValueButton } from '@/components/chat/workflows/WorkflowResultView';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useI18n } from '@/lib/i18n';

export const PetReport: React.FC<{ report: string; directory: string | null }> = ({ report, directory }) => {
  const { t } = useI18n();
  useProgramCheck(report);
  return (
    <div className="relative" data-pet-report="">
      <ScrollableOverlay outerClassName="max-h-80" useScrollShadow scrollShadowSize={24} disableHorizontal>
        <span aria-hidden className="float-end h-6 w-8" />
        <SimpleMarkdownRenderer content={fenceUiBlocks(report)} directory={directory} singleTilde={false} variant="tool" enableFileReferences={false} uiBlocks />
      </ScrollableOverlay>
      <span className="absolute -end-1.5 -top-1 z-10 rounded-md bg-[var(--oc-pet-bubble-fill)]">
        <CopyValueButton value={report} label={t('chat.generatedResult.actions.copy')} size="xs" />
      </span>
    </div>
  );
};
