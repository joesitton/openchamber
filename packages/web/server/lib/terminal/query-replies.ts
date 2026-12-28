import type { createStartupInput } from './startup-input.js';
import { consumeTerminalThemeQueries, type TerminalThemeMode } from './theme-response.js';

interface QueriedSession {
  process: { write(data: string): void } | null;
  pendingThemeControlSequence: string;
  themeModeEnabled?: boolean;
  themeMode: TerminalThemeMode;
  terminalBackground: unknown;
  terminalForeground: unknown;
  startupInput: ReturnType<typeof createStartupInput> | undefined;
}

export const answerTerminalQueries = (session: QueriedSession, data: string) => {
  const theme = consumeTerminalThemeQueries(session.pendingThemeControlSequence, data, {
    themeMode: session.themeMode,
    background: session.terminalBackground,
    foreground: session.terminalForeground,
    modeEnabled: session.themeModeEnabled,
  }, { respondToPrimaryDeviceAttributes: true });
  session.pendingThemeControlSequence = theme.pending;
  session.themeModeEnabled = theme.modeEnabled;
  for (const response of theme.responses) session.process?.write(response);
  session.startupInput?.onOutput(theme.responses);
};
