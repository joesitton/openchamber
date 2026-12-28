const MAX_SCREEN_CHARS = 512 * 1024;
const SYNCHRONIZED_OUTPUT = '2026';
const ESCAPE = '\u001b';
const CONTROL = new RegExp(`${ESCAPE}\\[(?:\\?([0-9;]+)([hl])|(>4;[0-9]+m)|([>=<])([0-9;]*)u|([0-9]* q)|([23]J))`, 'g');

export const createScreenReplay = () => {
  const modes = new Map<string, string>();
  const keyboard: string[] = [];
  let modesAtClear = '';
  let screen = '';
  let overflowed = false;

  const modeText = () => [...modes.values(), ...keyboard].join('');

  const observe = (data: string) => {
    let drawnFrom = 0;
    for (const match of data.matchAll(CONTROL)) {
      const [sequence, privateModes, switched, otherKeys, keyboardAction, keyboardFlags, cursorStyle, clear] = match;
      if (privateModes) {
        for (const mode of privateModes.split(';')) {
          if (mode === SYNCHRONIZED_OUTPUT) continue;
          modes.delete(mode);
          modes.set(mode, `\u001b[?${mode}${switched}`);
        }
      } else if (otherKeys) modes.set('other-keys', sequence);
      else if (cursorStyle) modes.set('cursor-style', sequence);
      else if (keyboardAction === '<') keyboard.splice(Math.max(0, keyboard.length - (Number(keyboardFlags) || 1)));
      else if (keyboardAction) keyboard.push(sequence);
      else if (clear === '2J') {
        modesAtClear = modeText();
        screen = '';
        overflowed = false;
        drawnFrom = match.index;
      }
    }
    if (overflowed) return;
    screen += data.slice(drawnFrom);
    if (screen.length <= MAX_SCREEN_CHARS) return;
    screen = '';
    overflowed = true;
  };

  return {
    observe,
    replay: () => (overflowed ? modeText() : `${modesAtClear}${screen}`),
  };
};
