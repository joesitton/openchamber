import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import { isPanelTreeShown, isTreeInSidebar, panelTreeSide } from '@/lib/workspace/fileTreePlace';
import { useUIStore } from '@/stores/useUIStore';

export const FileColumnToggles: React.FC<{ hasOpenFile: boolean; showsEditor: boolean }> = ({ hasOpenFile, showsEditor }) => {
  const { t } = useI18n();
  const treeInSidebar = useUIStore(isTreeInSidebar);
  const treeSide = useUIStore(panelTreeSide);
  const treeShown = useUIStore(isPanelTreeShown);
  const toggleContextEditorTree = useUIStore((state) => state.toggleContextEditorTree);
  const toggleContextEditor = useUIStore((state) => state.toggleContextEditor);
  if (treeInSidebar) return null;
  return (['left', 'right'] as const).map((side) => {
    const isTree = side === treeSide;
    if (!isTree && !hasOpenFile) return null;
    const label = isTree ? t('contextRail.editorTree.toggle') : t('contextRail.editor.toggle');
    const shown = isTree ? treeShown : showsEditor;
    const tooltip = isTree
      ? t(shown ? 'contextTooltips.panel.hideFileTree' : 'contextTooltips.panel.showFileTree')
      : t(shown ? 'contextTooltips.panel.hideFileEditor' : 'contextTooltips.panel.showFileEditor');
    return (
      <Tooltip key={side}>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={isTree ? toggleContextEditorTree : toggleContextEditor}
            className="h-7 w-7 p-0 aria-pressed:text-foreground"
            aria-label={label}
            aria-pressed={shown}
          >
            <Icon name={side === 'left' ? 'layout-left' : 'layout-right'} className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>{tooltip}</TooltipContent>
      </Tooltip>
    );
  });
};
