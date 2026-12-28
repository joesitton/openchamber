const ESCAPE = '\u001b';
const SIZE_REPORT_OFFER = new RegExp(`${ESCAPE}\\[\\?2048;[1-4]\\$y`, 'g');

export const declineSizeReports = (input: string) => input.replace(SIZE_REPORT_OFFER, `${ESCAPE}[?2048;0$$y`);

export interface TerminalProgram {
  executable: string;
  args: string[];
  env: Record<string, string>;
  observe(data: string): void;
  replay(): string;
  onAttach(): void;
  onExit(): void;
  holdsWork(): boolean;
}
