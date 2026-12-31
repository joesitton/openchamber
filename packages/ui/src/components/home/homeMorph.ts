import React from 'react';
import { flushSync } from 'react-dom';

const MORPHING = 'data-home-morph';
const MORPHS = 'data-home-morphs';

export const homeMorphStyle = (sessionId: string): React.CSSProperties => (
  // SAFETY: CSS custom properties are valid inline styles; React's type lists only standard ones.
  { '--home-morph': `home-${sessionId.replace(/[^\w-]/g, '_')}` } as React.CSSProperties
);

let latest: ViewTransition | null = null;

let isChangingView = false;
const watchers = new Set<() => void>();
const setChangingView = (next: boolean): void => {
  if (isChangingView === next) return;
  isChangingView = next;
  for (const watcher of watchers) watcher();
};
const watch = (watcher: () => void): (() => void) => {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
};
const isChanging = (): boolean => isChangingView;
export const useHomeViewChanging = (): boolean => React.useSyncExternalStore(watch, isChanging, isChanging);

export const homeMorphSettled = async (): Promise<void> => {
  await latest?.finished.catch(() => undefined);
};

export const morphHome = (page: HTMLElement | null, update: () => void, onlyId?: string): void => {
  if (!page || !('startViewTransition' in document) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  const marked = onlyId === undefined ? [] : [...page.querySelectorAll(`:is(.home-card, .home-wide)[data-home-id="${CSS.escape(onlyId)}"]`)];
  for (const card of marked) card.setAttribute(MORPHS, '');
  const root = document.documentElement;
  root.setAttribute(MORPHING, onlyId === undefined ? 'all' : 'one');
  const transition = document.startViewTransition(() => {
    if (onlyId === undefined) setChangingView(true);
    flushSync(update);
  });
  latest = transition;
  const settle = () => {
    for (const card of marked) card.removeAttribute(MORPHS);
    if (latest !== transition) return;
    latest = null;
    setChangingView(false);
    root.removeAttribute(MORPHING);
  };
  void transition.ready.catch(() => undefined);
  void transition.finished.then(settle, settle);
};
