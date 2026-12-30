import { isMacPlatform } from '../terminalInput';

export function isTerminalAltGraphText(
  event: Pick<KeyboardEvent, 'getModifierState' | 'key'>,
): boolean {
  return event.getModifierState('AltGraph') && [...event.key].length === 1;
}

export function isTerminalMacAppShortcut(
  event: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey'>,
  platform = navigator.platform,
): boolean {
  return isMacPlatform(platform) && event.metaKey && !event.ctrlKey;
}

export class CapturedTerminalKeys {
  private readonly codes = new Set<string>();

  consumePress(event: KeyboardEvent): boolean {
    if (!event.repeat) this.codes.delete(event.code);
    if (!event.defaultPrevented && !this.codes.has(event.code)) return false;

    this.codes.add(event.code);
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  consumeRelease(code: string): boolean {
    return this.codes.delete(code);
  }
}
