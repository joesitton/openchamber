import React from 'react';
import { PreviewCard } from '@base-ui/react/preview-card';
import { GlassRedrawGuard } from '@/components/ui/glass-redraw-guard';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCloseWhenScrolledAway } from '@/hooks/useCloseWhenScrolledAway';
import { closeOnceTypingEnds, isTypingIn, type SessionTabPeekControl } from '@/hooks/useSessionTabPeek';
import { lazyWithChunkRecovery } from '@/lib/chunkLoadRecovery';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { afterDelay } from '@/lib/timing/afterDelay';
import { SessionTabPeekSkeleton } from './SessionTabPeekSkeleton';

const SessionTabPeekBody = lazyWithChunkRecovery(() => import('./SessionTabPeekBody'));

const OPEN_DELAY_MS = 500;
const CLOSE_DELAY_MS = 220;
const CONTROL_REST_MS = 300;

const isOnNestedControl = (tab: Element, target: EventTarget): boolean => {
  const control = target instanceof Element ? target.closest('[data-slot=tooltip-trigger]') : null;
  return control !== null && control !== tab && tab.contains(control);
};

export type SessionTabHoverSide = 'bottom' | 'left' | 'right';

export function SessionTabHover({ peek, sessionId, title, shortcut, side, children }: {
  side: SessionTabHoverSide;
  peek: SessionTabPeekControl | null;
  sessionId: string;
  title: string;
  shortcut: string | undefined;
  children: React.ReactElement;
}): React.ReactNode {
  const payload = React.useMemo(() => ({ sessionId, shortcut }), [sessionId, shortcut]);
  if (peek) {
    const dismiss = () => {
      peek.dismissedRef.current = true;
      peek.handle.close();
    };
    const followPointer = (event: React.PointerEvent<Element>) => {
      const tab = event.currentTarget;
      if (event.buttons !== 0) return;
      if (!(event.target instanceof Node) || !tab.contains(event.target) || (event.movementX === 0 && event.movementY === 0)) return;
      if (isOnNestedControl(tab, event.target)) {
        peek.pointedTabRef.current = null;
        peek.cancelControlRestRef.current ??= afterDelay(CONTROL_REST_MS, () => {
          peek.cancelControlRestRef.current = null;
          const popup = peek.popupRef.current;
          if (!popup?.matches(':hover') && !isTypingIn(popup)) peek.handle.close();
        });
      } else if (peek.pointedTabRef.current !== tab) {
        peek.cancelControlRestRef.current?.();
        peek.cancelControlRestRef.current = null;
        peek.pointedTabRef.current = tab;
        tab.dispatchEvent(new MouseEvent('mouseenter', { clientX: event.clientX, clientY: event.clientY }));
      }
    };
    return (
      <PreviewCard.Trigger
        handle={peek.handle}
        payload={payload}
        delay={OPEN_DELAY_MS}
        closeDelay={CLOSE_DELAY_MS}
        onPointerDown={dismiss}
        onKeyDown={dismiss}
        onPointerEnter={(event) => { if (event.buttons === 0) peek.dismissedRef.current = false; }}
        onPointerMove={followPointer}
        onPointerLeave={() => { peek.pointedTabRef.current = null; }}
        onBlur={() => { peek.dismissedRef.current = false; }}
        render={children}
      />
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={6} className="max-w-xs text-wrap">
        <span className="flex items-start gap-2">
          <span dir="auto" className="line-clamp-4 min-w-0 wrap-anywhere">{title}</span>
          {shortcut ? <span className="shrink-0 whitespace-nowrap text-muted-foreground">{shortcut}</span> : null}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

export function SessionTabPeek({ peek, sessions, currentSessionId, side }: {
  side: SessionTabHoverSide;
  peek: SessionTabPeekControl;
  sessions: readonly Session[];
  currentSessionId: string | null;
}): React.ReactNode {
  const { t } = useI18n();
  const [hoveredTab, setHoveredTab] = React.useState<Element | null>(null);
  useCloseWhenScrolledAway(hoveredTab, () => peek.handle.close());

  const handleOpenChange = (open: boolean, event: PreviewCard.Root.ChangeEventDetails) => {
    const isHover = event.reason === 'trigger-hover';
    if (open && (peek.dismissedRef.current || (isHover && (!event.trigger || peek.pointedTabRef.current !== event.trigger)))) {
      event.cancel();
      return;
    }
    const popup = peek.popupRef.current;
    if (isHover && popup && isTypingIn(popup)) {
      event.cancel();
      if (!open) closeOnceTypingEnds(popup, hoveredTab, () => peek.handle.close());
      return;
    }
    setHoveredTab(open && isHover ? event.trigger ?? null : null);
  };

  return (
    <PreviewCard.Root handle={peek.handle} onOpenChange={handleOpenChange}>
      {({ payload }) => {
        const session = sessions.find(({ id }) => id === payload?.sessionId);
        if (!session) return null;
        const title = session.title?.trim() || t('sessions.sidebar.session.untitled');
        return (
          <PreviewCard.Portal>
            <PreviewCard.Positioner side={side} align="start" sideOffset={6} collisionPadding={8} className="app-region-no-drag z-50 data-[anchor-hidden]:invisible">
              <PreviewCard.Popup
                ref={peek.popupRef}
                aria-label={title}
                data-session-tab-peek={session.id}
                className="oc-glass-popover oc-glass-floating oc-popup-motion w-85 max-w-[calc(100vw-1rem)] origin-[var(--transform-origin)] rounded-xl p-3 typography-meta text-foreground outline-none data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0"
              >
                <React.Suspense fallback={<SessionTabPeekSkeleton />}>
                  <SessionTabPeekBody key={session.id} session={session} title={title} shortcut={payload?.shortcut} isActive={session.id === currentSessionId} />
                </React.Suspense>
                <GlassRedrawGuard />
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        );
      }}
    </PreviewCard.Root>
  );
}
