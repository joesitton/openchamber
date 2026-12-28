import React from 'react';

import { toast } from '@/components/ui';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { fileDraftKey, useFileDraftsStore, type HeldFileTextResult } from '@/lib/fileDrafts';
import { useNeovimAvailability } from '@/hooks/useNeovimAvailability';
import { useI18n } from '@/lib/i18n';
import { traitsOf } from '@/lib/locations/traits';
import type { NeovimCommand } from '@/lib/neovim/neovimApi';
import { loadNeovimAvailability, runNeovimCommand, setNeovimDeclined, useNeovimStore } from '@/lib/neovim/neovimSessions';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { NeovimScreen } from '../neovim/NeovimScreen';
import { neovimResultMessage } from '../neovim/neovimResultMessage';
import { type useFileDocument } from './useFileDocument';
import { type useFileKinds } from './useFileKinds';
import { type useFileViewModes } from './useFilePreviewModes';
import { type useFileScope } from './useFileScope';
import { type useFileTabs } from './useFileTabs';
import type { useRuntimeAPIs } from '@/hooks/useRuntimeAPIs';

const NOTICE_ROW = 'shrink-0 rounded-none py-1.5';

export function useFileNeovim({ fileDocument, fileKinds, scope, tabs, viewModes, isMobile, isTablet, runtime, t, visible }: {
  fileDocument: Pick<ReturnType<typeof useFileDocument>, 'fileError' | 'fileLoading' | 'loadedFilePath'>;
  fileKinds: Pick<ReturnType<typeof useFileKinds>, 'canEdit' | 'sourceEditorShown'>;
  scope: Pick<ReturnType<typeof useFileScope>, 'panelRoot' | 'root' | 'runtimeKey'>;
  tabs: Pick<ReturnType<typeof useFileTabs>, 'selectedFile'>;
  viewModes: Pick<ReturnType<typeof useFileViewModes>, 'canvasViewModeByPathRef' | 'drawioViewModeByPathRef' | 'htmlViewModeByPathRef' | 'jsonViewModeByPathRef' | 'mdViewModeByPathRef' | 'mermaidViewModeByPathRef' | 'svgViewModeByPathRef' | 'tableViewModeByPathRef' | 'textViewModeByPathRef'>;
  isMobile: boolean;
  isTablet: boolean;
  runtime: Pick<ReturnType<typeof useRuntimeAPIs>['runtime'], 'isVSCode'>;
  t: ReturnType<typeof useI18n>['t'];
  visible: boolean;
}) {
  const { fileError, fileLoading, loadedFilePath } = fileDocument;
  const { canEdit, sourceEditorShown } = fileKinds;
  const { panelRoot, root, runtimeKey } = scope;
  const { canvasViewModeByPathRef, drawioViewModeByPathRef, htmlViewModeByPathRef, jsonViewModeByPathRef, mdViewModeByPathRef, mermaidViewModeByPathRef, svgViewModeByPathRef, tableViewModeByPathRef, textViewModeByPathRef } = viewModes;
  const path = tabs.selectedFile?.path ?? null;

  const possible = !isMobile && !isTablet && !runtime.isVSCode && Boolean(root) && !traitsOf(root).ownServer;
  const chosen = useUIStore((state) => state.fileEditorProgram === 'neovim') && possible;
  const availability = useNeovimAvailability(chosen && visible);
  const declined = useNeovimStore((state) => state.sessions[root]?.declined === true);
  const held = useNeovimStore((state) => state.sessions[root]?.state?.unsaved.find((file) => file.path === path));
  const hasDraft = useFileDraftsStore((state) => path !== null && state.drafts[fileDraftKey(path)] !== undefined);

  const checking = availability === null;
  const owns = possible && path !== null && canEdit && !hasDraft && !declined
    && (held !== undefined || (chosen && (checking || availability.status === 'available')));
  const shown = owns && sourceEditorShown && !fileError;

  const mountedRootRef = React.useRef<string | null>(null);
  if (shown && !checking) mountedRootRef.current = root;
  const mounted = mountedRootRef.current === root && path !== null && !declined && availability !== null;

  const enterFile = React.useCallback((file: string) => {
    for (const modes of [textViewModeByPathRef, mdViewModeByPathRef, htmlViewModeByPathRef, drawioViewModeByPathRef, canvasViewModeByPathRef, svgViewModeByPathRef, mermaidViewModeByPathRef]) {
      modes.current[file] = 'edit';
    }
    tableViewModeByPathRef.current[file] = 'text';
    jsonViewModeByPathRef.current[file] = 'text';
    useUIStore.getState().openContextFile(panelRoot || root, file);
  }, [canvasViewModeByPathRef, drawioViewModeByPathRef, htmlViewModeByPathRef, jsonViewModeByPathRef, mdViewModeByPathRef, mermaidViewModeByPathRef, panelRoot, root, svgViewModeByPathRef, tableViewModeByPathRef, textViewModeByPathRef]);

  const run = (command: NeovimCommand) => {
    void runNeovimCommand(root, command).then((result: HeldFileTextResult) => {
      if (result !== 'done') toast.error(t(neovimResultMessage(result)));
    });
  };

  const renderNotice = (): React.ReactNode => {
    if (path !== null && held?.conflict) {
      return (
        <Banner
          tone="warning"
          className={NOTICE_ROW}
          title={t('filesView.neovim.conflict.title', { name: path.split('/').pop() ?? path })}
          action={(
            <>
              <Button type="button" size="xs" variant="outline" onClick={() => run({ t: 'compare', path })}>{t('filesView.neovim.conflict.compare')}</Button>
              <Button type="button" size="xs" variant="outline" onClick={() => run({ t: 'reload', path })}>{t('filesView.neovim.conflict.loadDisk')}</Button>
              <Button type="button" size="xs" variant="outline" onClick={() => run({ t: 'save', path, overwrite: true })}>{t('filesView.neovim.conflict.keepMine')}</Button>
            </>
          )}
        >
          {t('filesView.neovim.conflict.description')}
        </Banner>
      );
    }
    if (!chosen || !canEdit || !sourceEditorShown || availability === null) return null;
    if (declined) {
      return (
        <Banner
          className={NOTICE_ROW}
          action={<Button type="button" size="xs" variant="outline" onClick={() => setNeovimDeclined(root, false)}>{t('filesView.neovim.useNeovim')}</Button>}
        >
          {t('filesView.neovim.builtInActive')}
        </Banner>
      );
    }
    if (availability.status === 'available') return null;
    return (
      <Banner
        className={NOTICE_ROW}
        action={<Button type="button" size="xs" variant="outline" onClick={() => void loadNeovimAvailability()}>{t('filesView.neovim.checkAgain')}</Button>}
      >
        {availability.status === 'outdated'
          ? t('settings.neovim.info.outdated', { version: availability.version ?? '' })
          : t('settings.neovim.info.missing')}
      </Banner>
    );
  };

  const layer = mounted && path !== null ? (
    <div className={cn('absolute inset-0', !shown && 'hidden')}>
      <NeovimScreen
        key={`${runtimeKey}:${root}`}
        directory={root}
        path={path}
        loaded={!fileLoading && loadedFilePath === path}
        visible={visible && shown}
        onEnterFile={enterFile}
      />
    </div>
  ) : null;

  return { owns, shown, checking, layer, notice: renderNotice() };
}
