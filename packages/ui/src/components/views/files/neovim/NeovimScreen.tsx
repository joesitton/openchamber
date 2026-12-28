import React from 'react';

import { TerminalViewport } from '@/components/terminal/TerminalViewport';
import { Button } from '@/components/ui/button';
import { useThemeSystem } from '@/contexts/useThemeSystem';
import { useFontPreferences } from '@/hooks/useFontPreferences';
import { useMonoFontStack } from '@/hooks/useMonoFontStack';
import { useNeovimScreen } from '@/hooks/useNeovimScreen';
import { usePageColors } from '@/hooks/usePageColors';
import { useRuntimeAPIs } from '@/hooks/useRuntimeAPIs';
import { useI18n } from '@/lib/i18n';
import { setNeovimDeclined } from '@/lib/neovim/neovimSessions';
import { convertThemeToXterm } from '@/lib/terminalTheme';
import { useUIStore } from '@/stores/useUIStore';

type NeovimScreenProps = {
  directory: string;
  path: string;
  loaded: boolean;
  visible: boolean;
  onEnterFile: (path: string) => void;
};

export const NeovimScreen: React.FC<NeovimScreenProps> = ({ directory, path, loaded, visible, onEnterFile }) => {
  const { t } = useI18n();
  const { clipboard, terminal } = useRuntimeAPIs();
  const { currentTheme } = useThemeSystem();
  const pageBackground = usePageColors().background;
  const { monoFont } = useFontPreferences();
  const fontFamily = useMonoFontStack(monoFont);
  const fontSize = useUIStore((state) => state.terminalFontSize);

  const theme = React.useMemo(() => convertThemeToXterm(currentTheme, pageBackground), [currentTheme, pageBackground]);
  const themeMode: 'light' | 'dark' = currentTheme.metadata.variant === 'light' ? 'light' : 'dark';
  const appearance = React.useMemo(
    () => ({ themeMode, terminalBackground: theme.background, terminalForeground: theme.foreground }),
    [theme.background, theme.foreground, themeMode],
  );
  const screen = useNeovimScreen({ directory, path, loaded, visible, appearance, terminal, onEnterFile });

  return (
    <div dir="ltr" className="relative h-full overflow-hidden" style={{ backgroundColor: theme.background }}>
      <TerminalViewport
        ref={screen.controllerRef}
        sessionKey={directory}
        chunks={screen.chunks}
        onInput={screen.type}
        onResize={screen.fit}
        onProvisionalSize={screen.estimateSize}
        theme={theme}
        monoFont={monoFont}
        fontFamily={fontFamily}
        fontSize={fontSize}
        clipboard={clipboard}
        isVisible={visible && !screen.blocked}
        takesFocus={screen.takesFocus}
      />
      {screen.blocked ? (
        <div dir="auto" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background px-6 text-center">
          <p role="status" className="typography-ui-label font-medium text-foreground">
            {t(screen.running ? 'filesView.neovim.openFailed' : screen.ended ? 'filesView.neovim.closed' : 'filesView.neovim.startFailed')}
          </p>
          {screen.failure ? <p className="max-w-md break-words typography-meta text-muted-foreground">{screen.failure}</p> : null}
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" size="sm" onClick={screen.restart}>{t(screen.running ? 'terminalView.actions.retry' : 'filesView.neovim.restart')}</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setNeovimDeclined(directory, true)}>
              {t('filesView.neovim.useBuiltIn')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
