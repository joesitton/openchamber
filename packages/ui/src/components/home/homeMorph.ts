import type React from 'react';
import { flushSync } from 'react-dom';

const MORPHING = 'data-home-morph';
const MORPHS = 'data-home-morphs';

export const homeMorphStyle = (sessionId: string): React.CSSProperties => (
  // SAFETY: CSS custom properties are valid inline styles; React's type lists only standard ones.
  { '--home-morph': `home-${sessionId.replace(/[^\w-]/g, '_')}` } as React.CSSProperties
);

let latest: ViewTransition | null = null;

export const morphHome = (page: HTMLElement | null, update: () => void, onlyId?: string): void => {
  if (!page || !('startViewTransition' in document) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  const marked = onlyId === undefined ? [] : [...page.querySelectorAll(`:is(.home-card, .home-wide)[data-home-id="${CSS.escape(onlyId)}"]`)];
  for (const card of marked) card.setAttribute(MORPHS, '');
  page.setAttribute(MORPHING, onlyId === undefined ? 'all' : 'one');
  const transition = document.startViewTransition(() => flushSync(update));
  latest = transition;
  const settle = () => {
    for (const card of marked) card.removeAttribute(MORPHS);
    if (latest !== transition) return;
    latest = null;
    page.removeAttribute(MORPHING);
  };
  void transition.ready.catch(() => undefined);
  void transition.finished.then(settle, settle);
};
