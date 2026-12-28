import React from 'react';

import type { TerminalController } from '@/components/terminal/TerminalViewport';
import { isPathWithinRoot, normalizePath } from '@/components/views/files/view/fileViewPaths';
import { messageBoxKeepsFocus } from '@/components/layout/zoneInteractiveContext';
import type { TerminalAPI } from '@/lib/api/types';
import {
  attachNeovimScreen,
  markNeovimShows,
  resizeNeovim,
  showInNeovim,
  takeEnteredFile,
  typeInNeovim,
  useNeovimStore,
} from '@/lib/neovim/neovimSessions';
import type { TerminalChunk } from '@/stores/useTerminalStore';
import { useUIStore } from '@/stores/useUIStore';

const KEPT_CHUNKS = 512;

type NeovimAppearance = { themeMode: 'light' | 'dark'; terminalBackground: string; terminalForeground: string };

export function useNeovimScreen({ directory, path, loaded, visible, appearance, terminal, onEnterFile }: {
  directory: string;
  path: string;
  loaded: boolean;
  visible: boolean;
  appearance: NeovimAppearance;
  terminal: Pick<TerminalAPI, 'updateAppearance'>;
  onEnterFile: (path: string) => void;
}) {
  const session = useNeovimStore((state) => state.sessions[directory]);
  const pendingNavigation = useUIStore((state) => state.pendingFileNavigation);
  const pendingFocusPath = useUIStore((state) => state.pendingFileFocusPath);
  const [chunks, setChunks] = React.useState<TerminalChunk[]>([]);
  const controllerRef = React.useRef<TerminalController | null>(null);
  const sizeRef = React.useRef<{ cols: number; rows: number } | null>(null);
  const wantsFocusRef = React.useRef(false);
  const appearanceRef = React.useRef(appearance);
  appearanceRef.current = appearance;
  const view = React.useCallback(() => ({ ...sizeRef.current, ...appearanceRef.current }), []);

  const running = session?.state?.running === true;
  const ended = session?.state?.running === false;
  const failure = session?.failure ?? null;
  const sessionId = session?.sessionId ?? null;
  const entered = session?.state?.entered;

  React.useEffect(() => {
    let nextId = 0;
    return attachNeovimScreen(directory, (event) => {
      if (event.type !== 'snapshot' && event.type !== 'data') return;
      const data = event.data ?? '';
      nextId += 1;
      const chunk: TerminalChunk = { id: nextId, data, byteLength: data.length };
      if (event.replayData !== undefined) chunk.replayData = event.replayData;
      if (event.type === 'data') {
        setChunks((current) => [...current.slice(1 - KEPT_CHUNKS), chunk]);
        return;
      }
      if (event.cols !== undefined && event.rows !== undefined) chunk.size = { cols: event.cols, rows: event.rows };
      setChunks([chunk]);
    });
  }, [directory]);

  React.useEffect(() => {
    if (!running || !sessionId) return;
    void terminal.updateAppearance?.(sessionId, appearance, directory).catch(() => undefined);
  }, [appearance, directory, running, sessionId, terminal]);

  const takeFocus = React.useCallback(() => {
    wantsFocusRef.current = true;
    if (!messageBoxKeepsFocus()) controllerRef.current?.focus();
  }, []);

  React.useEffect(() => {
    if (!visible || !loaded || ended) return;
    const jump = pendingNavigation && normalizePath(pendingNavigation.path) === path ? pendingNavigation : null;
    if (jump) {
      useUIStore.getState().setPendingFileNavigation(null);
      void showInNeovim(directory, { path, line: jump.line, column: jump.column }, view);
      takeFocus();
      return;
    }
    if (useNeovimStore.getState().sessions[directory]?.shownPath !== path) void showInNeovim(directory, { path }, view);
  }, [directory, ended, loaded, path, pendingNavigation, takeFocus, view, visible]);

  React.useEffect(() => {
    if (!visible || !loaded || !pendingFocusPath || normalizePath(pendingFocusPath) !== path) return;
    useUIStore.getState().setPendingFileFocusPath(null);
    takeFocus();
  }, [loaded, path, pendingFocusPath, takeFocus, visible]);

  React.useEffect(() => {
    if (!visible) return;
    const file = takeEnteredFile(directory);
    if (!file || !isPathWithinRoot(file, directory)) return;
    markNeovimShows(directory, file);
    if (file !== path) onEnterFile(file);
  }, [directory, entered, onEnterFile, path, visible]);

  return {
    chunks,
    controllerRef,
    ended,
    failure,
    running,
    blocked: ended || failure !== null,
    takesFocus: () => wantsFocusRef.current,
    type: (data: string) => {
      if (useNeovimStore.getState().sessions[directory]?.shownPath === path) typeInNeovim(directory, data);
    },
    fit: (cols: number, rows: number) => {
      sizeRef.current = { cols, rows };
      resizeNeovim(directory, cols, rows);
    },
    estimateSize: (cols: number, rows: number) => { sizeRef.current ??= { cols, rows }; },
    restart: () => {
      wantsFocusRef.current = true;
      void showInNeovim(directory, { path }, view);
    },
  };
}
