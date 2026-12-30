import React from 'react';
import { HOME_FLOW_KEY as KEY } from './homeFlowKey';

const EASE = 'cubic-bezier(.23,1,.32,1)';
const MOVE_MS = 260;
const ENTER_MS = 220;
const ENTER_DELAY_MS = 60;
const LEAVE_MS = 160;
const MOST_GHOSTS = 8;

type Leaving = { ghost: HTMLElement; rect: DOMRect };
type Before = { rects: Map<string, DOMRect>; leaving: Leaving[] };
type HomeFlowProps = { order: readonly string[]; root: () => HTMLElement | null; children: React.ReactNode };
type NoState = Record<never, never>;

const keyed = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(`[${KEY}]`)];

const ghostOf = (element: HTMLElement): HTMLElement => {
  // SAFETY: cloning an HTMLElement gives an HTMLElement; the DOM types cloneNode as Node.
  const ghost = element.cloneNode(true) as HTMLElement;
  for (const part of [ghost, ...ghost.querySelectorAll<HTMLElement>('[data-home-id], [data-home-item]')]) {
    part.removeAttribute(KEY);
    part.removeAttribute('data-home-id');
    part.removeAttribute('data-home-item');
  }
  for (const frame of ghost.querySelectorAll('iframe')) frame.remove();
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  return ghost;
};

export class HomeFlow extends React.Component<HomeFlowProps, NoState, Before | null> {
  getSnapshotBeforeUpdate(previous: HomeFlowProps): Before | null {
    const root = this.props.root();
    const { order } = this.props;
    if (!root || !('animate' in root) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    if (previous.order.length === order.length && previous.order.every((key, index) => key === order[index])) return null;
    const stays = new Set(order);
    const rects = new Map<string, DOMRect>();
    const leaving: Leaving[] = [];
    for (const element of keyed(root)) {
      const key = element.getAttribute(KEY) ?? '';
      const rect = element.getBoundingClientRect();
      if (stays.has(key)) rects.set(key, rect);
      else if (leaving.length < MOST_GHOSTS) leaving.push({ ghost: ghostOf(element), rect });
    }
    return { rects, leaving };
  }

  componentDidUpdate(_props: HomeFlowProps, _state: NoState, before: Before | null): void {
    const root = this.props.root();
    if (!before || !root) return;
    const frame = root.getBoundingClientRect();
    for (const { ghost, rect } of before.leaving) {
      Object.assign(ghost.style, {
        position: 'absolute',
        left: `${rect.left - frame.left - root.clientLeft + root.scrollLeft}px`,
        top: `${rect.top - frame.top - root.clientTop + root.scrollTop}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        margin: '0',
        pointerEvents: 'none',
      });
      root.append(ghost);
      const fade = ghost.animate({ opacity: [1, 0], scale: [1, 0.96] }, { duration: LEAVE_MS, easing: 'ease-out', fill: 'forwards' });
      const drop = () => ghost.remove();
      fade.finished.then(drop, drop);
    }
    for (const element of keyed(root)) {
      const from = before.rects.get(element.getAttribute(KEY) ?? '');
      if (!from) {
        element.animate({ opacity: [0, 1], scale: [0.96, 1] }, { duration: ENTER_MS, delay: ENTER_DELAY_MS, easing: EASE, fill: 'backwards' });
        continue;
      }
      const to = element.getBoundingClientRect();
      const x = from.left - to.left;
      const y = from.top - to.top;
      const isAcross = Math.abs(x) >= 0.5;
      const isDown = Math.abs(y) >= 0.5;
      if (isAcross === isDown) continue;
      element.animate({ translate: [`${x}px ${y}px`, '0 0'] }, { duration: MOVE_MS, easing: EASE });
    }
  }

  render(): React.ReactNode {
    return this.props.children;
  }
}
