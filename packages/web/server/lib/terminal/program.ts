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
