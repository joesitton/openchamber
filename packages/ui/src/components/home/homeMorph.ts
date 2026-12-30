import type React from 'react';
import { flushSync } from 'react-dom';

const MORPHING = 'data-home-morph';

export const homeMorphStyle = (sessionId: string): React.CSSProperties => (
  // SAFETY: CSS custom properties are valid inline styles; React's type lists only standard ones.
  { '--home-morph': `home-${sessionId.replace(/[^\w-]/g, '_')}` } as React.CSSProperties
);

let latest: ViewTransition | null = null;

export const morphHome = (page: HTMLElement | null, update: () => void): void => {
  if (!page || !('startViewTransition' in document) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  page.setAttribute(MORPHING, '');
  const transition = document.startViewTransition(() => flushSync(update));
  latest = transition;
  const settle = () => {
    if (latest !== transition) return;
    latest = null;
    page.removeAttribute(MORPHING);
  };
  void transition.ready.catch(() => undefined);
  void transition.finished.then(settle, settle);
};
