import { readMotionVariable } from './useSizeMorph';

const EXIT_DURATION_MS = 150;

type ExitPart = { element: HTMLElement; property: 'opacity' | 'transform'; to: string };

const replaceFrameWithBlankBox = (frame: HTMLIFrameElement): void => {
  const box = document.createElement('div');
  box.className = frame.className;
  box.style.cssText = frame.style.cssText;
  frame.replaceWith(box);
};

const makeInert = (surface: HTMLElement): void => {
  surface.inert = true;
  surface.removeAttribute('role');
  surface.removeAttribute('aria-modal');
  surface.style.pointerEvents = 'none';
};

export const playSurfaceExit = (surface: HTMLElement, parts: readonly ExitPart[]): void => {
  const root = surface.parentElement;
  if (!root || !('animate' in surface) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const siblings = [...root.children];
  const below = siblings.slice(0, siblings.indexOf(surface));
  const bottomAtClose = getComputedStyle(surface).bottom;
  const exits = parts.map((part) => ({ ...part, from: getComputedStyle(part.element)[part.property] }));
  const scrolled = [...surface.querySelectorAll('*')]
    .filter((element) => element.scrollTop !== 0 || element.scrollLeft !== 0)
    .map((element) => ({ element, top: element.scrollTop, left: element.scrollLeft }));

  queueMicrotask(() => {
    const onlyReattached = surface.isConnected;
    if (onlyReattached || !root.isConnected) return;
    surface.querySelectorAll('iframe').forEach(replaceFrameWithBlankBox);
    makeInert(surface);
    surface.style.bottom = bottomAtClose;
    const nearestBelow = below.filter((sibling) => sibling.parentElement === root).pop();
    if (nearestBelow) nearestBelow.after(surface);
    else root.prepend(surface);
    for (const replayedEntrance of surface.getAnimations({ subtree: true })) replayedEntrance.cancel();
    surface.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => media.pause());
    for (const { element, top, left } of scrolled) {
      element.scrollTop = top;
      element.scrollLeft = left;
    }
    const easing = readMotionVariable('--oc-ease-drawer') || 'ease-out';
    const running = exits.map(({ element, property, from, to }) => element.animate(
      [{ [property]: from }, { [property]: to }],
      { duration: EXIT_DURATION_MS, easing, fill: 'forwards' },
    ));
    void Promise.allSettled(running.map((animation) => animation.finished)).then(() => surface.remove());
  });
};
