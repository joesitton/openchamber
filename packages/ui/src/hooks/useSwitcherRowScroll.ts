import React from 'react';
import { prefersReducedMotion } from '@/lib/layoutAnimation';

const FADE = 24;
const MIN_VISIBLE = 4;

type HiddenProjects = { before: readonly string[]; after: readonly string[] };

const NONE_HIDDEN: HiddenProjects = { before: [], after: [] };

const sameIds = (left: readonly string[], right: readonly string[]): boolean => (
  left.length === right.length && left.every((id, index) => id === right[index])
);

const hiddenProjects = (row: HTMLElement): HiddenProjects => {
  const view = row.getBoundingClientRect();
  if (view.width <= 0) return NONE_HIDDEN;
  const rtl = getComputedStyle(row).direction === 'rtl';
  const before: string[] = [];
  const after: string[] = [];
  for (const button of row.querySelectorAll<HTMLElement>('[data-switcher-project]')) {
    const id = button.dataset.switcherProject;
    if (!id) continue;
    const box = button.getBoundingClientRect();
    const middle = (box.left + box.right) / 2;
    const fromStart = rtl ? view.right - middle : middle - view.left;
    if (fromStart < MIN_VISIBLE) before.push(id);
    else if (fromStart > view.width - MIN_VISIBLE) after.push(id);
  }
  return { before, after };
};

export const useSwitcherRowScroll = (picked: string | null | undefined, projectOrder: string) => {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = React.useState(NONE_HIDDEN);

  const measure = React.useCallback((): void => {
    const row = rowRef.current;
    if (!row) return;
    const before = Math.abs(row.scrollLeft);
    const after = row.scrollWidth - row.clientWidth - before;
    row.style.setProperty('--fade-start', before > 1 ? `${FADE}px` : '0px');
    row.style.setProperty('--fade-end', after > 1 ? `${FADE}px` : '0px');
    const next = hiddenProjects(row);
    setHidden((current) => (sameIds(current.before, next.before) && sameIds(current.after, next.after) ? current : next));
  }, []);

  React.useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;
    const button = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    const reveal = (): void => {
      if (button && row.clientWidth > 0) {
        const view = row.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        if (box.left < view.left + FADE) row.scrollLeft += box.left - view.left - FADE;
        else if (box.right > view.right - FADE) row.scrollLeft += box.right - view.right + FADE;
      }
      measure();
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    if (button) observer.observe(button);
    return () => observer.disconnect();
  }, [measure, picked]);

  React.useLayoutEffect(measure, [measure, projectOrder]);

  const showHidden = React.useCallback((projectId: string): void => {
    const row = rowRef.current;
    const button = [...row?.querySelectorAll<HTMLElement>('[data-switcher-project]') ?? []].find((entry) => entry.dataset.switcherProject === projectId);
    if (!row || !button) return;
    const view = row.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    button.focus({ preventScroll: true });
    row.scrollBy({
      left: (box.left + box.right - view.left - view.right) / 2,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, []);

  return { rowRef, onScroll: measure, hidden, showHidden };
};
