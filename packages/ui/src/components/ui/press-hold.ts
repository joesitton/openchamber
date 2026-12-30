export const holdPressedLook = (button: HTMLElement, pointerButton: number): void => {
  if (pointerButton !== 0) return;
  button.setAttribute('data-press-held', '');
  const release = (): void => {
    button.removeAttribute('data-press-held');
    for (const name of ['pointerup', 'pointercancel', 'blur'] as const) window.removeEventListener(name, releaseOnWindow, true);
  };
  const releaseOnWindow = (event: Event): void => {
    if (event.type !== 'blur' || event.target === window) release();
  };
  for (const name of ['pointerup', 'pointercancel', 'blur'] as const) window.addEventListener(name, releaseOnWindow, true);
};
