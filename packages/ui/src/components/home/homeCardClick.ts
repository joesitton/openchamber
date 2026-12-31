import type React from 'react';

const CONTROL = 'a, button, input, textarea, select, summary, iframe, [role="button"], [role^="menuitem"], [contenteditable="true"]';

export const isClickBesideControls = ({ target, currentTarget }: React.MouseEvent<HTMLElement>): boolean => (
  target instanceof Element && currentTarget.contains(target) && !target.closest(CONTROL)
);
