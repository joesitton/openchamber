import React from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '@/components/icon/Icon';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { isIMECompositionEvent } from '@/lib/ime';
import { useMobileChatInsets } from '@/lib/mobileChatInsets';
import { playSurfaceExit } from '@/lib/motion/surfaceExit';
import { MOBILE_HEADER_BUTTON_CLASS, MOBILE_HEADER_CLASS, MOBILE_HEADER_TITLE_CLASS } from '@/components/ui/mobileHeader';

const SURFACE_ROOT_ID = 'mobile-surface-root';
const ENTER_DELAY_MS = 16;
const ENTER_DURATION_MS = 200;

const ensureSurfaceRoot = (): HTMLElement | null => {
  if (typeof document === 'undefined') return null;
  let root = document.getElementById(SURFACE_ROOT_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = SURFACE_ROOT_ID;
    document.body.appendChild(root);
  }
  return root;
};

const slideOutOnRemoval = (surface: HTMLElement) => () => {
  const towards = getComputedStyle(surface).direction === 'rtl' ? '-100%' : '100%';
  playSurfaceExit(surface, [{ element: surface, property: 'transform', to: `translateX(${towards})` }]);
};

const fadeOutOnRemoval = (backdrop: HTMLElement | null) => {
  if (!backdrop) return;
  return () => playSurfaceExit(backdrop, [{ element: backdrop, property: 'opacity', to: '0' }]);
};

type MobileFullscreenSurfaceProps = {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  disableEscapeDismiss?: boolean;
  headerless?: boolean;
  noHeaderBorder?: boolean;
  ariaLabel?: string;
  variant?: 'fullscreen' | 'dialog';
  dialogAlign?: 'chat' | 'app';
  children: React.ReactNode;
};

export const MobileFullscreenSurface: React.FC<MobileFullscreenSurfaceProps> = ({
  open,
  onClose,
  title,
  subtitle,
  trailing,
  disableEscapeDismiss = false,
  headerless = false,
  noHeaderBorder = false,
  ariaLabel,
  variant = 'fullscreen',
  dialogAlign = 'chat',
  children,
}) => {
  const { t, direction } = useI18n();
  const chatInsets = useMobileChatInsets();
  const rootRef = React.useRef<HTMLElement | null>(null);
  const [entered, setEntered] = React.useState(false);
  const [contentReady, setContentReady] = React.useState(false);
  const surfaceRef = React.useRef<HTMLElement | null>(null);
  const isDialog = variant === 'dialog';
  const attachSurface = React.useCallback((surface: HTMLElement) => {
    surfaceRef.current = surface;
    const leave = isDialog ? null : slideOutOnRemoval(surface);
    return () => {
      surfaceRef.current = null;
      leave?.();
    };
  }, [isDialog]);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  if (typeof document !== 'undefined' && !rootRef.current) {
    rootRef.current = ensureSurfaceRoot();
  }

  React.useEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    const id = window.setTimeout(() => setEntered(true), ENTER_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [open]);

  React.useEffect(() => {
    if (!open) {
      setContentReady(false);
      return;
    }
    const slides = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const id = window.setTimeout(() => setContentReady(true), slides ? ENTER_DELAY_MS + ENTER_DURATION_MS + 80 : ENTER_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    const focusFirstElement = () => {
      const surface = surfaceRef.current;
      if (!surface) return;
      const focusable = surface.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      (focusable ?? surface).focus({ preventScroll: true });
    };
    const focusTimer = window.setTimeout(focusFirstElement, ENTER_DELAY_MS);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disableEscapeDismiss) {
        if (isIMECompositionEvent(event) || event.defaultPrevented) return;
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const surface = surfaceRef.current;
      if (!surface) return;
      const focusable = Array.from(surface.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hasAttribute('disabled') && element.getAttribute('aria-hidden') !== 'true');
      if (focusable.length === 0) {
        event.preventDefault();
        surface.focus({ preventScroll: true });
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.({ preventScroll: true });
      previousFocusRef.current = null;
    };
  }, [disableEscapeDismiss, open]);

  if (!open || !rootRef.current) return null;

  const surface = (
    <section
      ref={attachSurface}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      tabIndex={-1}
      className={cn(
        'flex flex-col bg-background text-foreground motion-reduce:transition-none!',
        isDialog
          ? 'h-[min(88dvh,860px)] w-full max-w-[720px] overflow-hidden oc-modal-shadow oc-window-corners forced-colors:border'
          : 'oc-keyboard-inset-surface oc-bottom-safe-surface oc-side-safe-area oc-window-top fixed inset-0 z-50',
      )}
      style={isDialog ? {
        opacity: entered ? 1 : 0,
        transform: entered ? 'none' : 'scale(0.97)',
        transition: `opacity ${ENTER_DURATION_MS}ms ease-out, transform ${ENTER_DURATION_MS}ms var(--oc-ease-drawer)`,
      } : {
        paddingTop: 'var(--oc-safe-area-top, 0px)',
        transform: entered ? 'none' : direction === 'rtl' ? 'translateX(-100%)' : 'translateX(100%)',
        transition: `transform ${ENTER_DURATION_MS}ms var(--oc-ease-drawer)`,
      }}
      onTransitionEnd={(event) => {
        if (entered && event.target === event.currentTarget && event.propertyName === 'transform') {
          setContentReady(true);
        }
      }}
    >
      {!headerless ? (
        <header
          className={cn(
            MOBILE_HEADER_CLASS,
            !noHeaderBorder && 'border-b border-edge',
          )}
        >
          <button
            type="button"
            className={MOBILE_HEADER_BUTTON_CLASS}
            aria-label={t('mobile.surface.closeAria')}
            onClick={onClose}
            style={{ touchAction: 'manipulation' }}
          >
            <Icon name="close" className="size-5" />
          </button>
          <div className="min-w-0 flex-1 px-1">
            {title ? (
              typeof title === 'string' ? (
                <h2 className={cn('truncate', MOBILE_HEADER_TITLE_CLASS)}>{title}</h2>
              ) : (
                title
              )
            ) : null}
            {subtitle ? (
              typeof subtitle === 'string' ? (
                <p className="truncate typography-micro text-muted-foreground">{subtitle}</p>
              ) : (
                subtitle
              )
            ) : null}
          </div>
          {trailing ? <div className="flex shrink-0 items-center gap-1.5">{trailing}</div> : null}
        </header>
      ) : null}
      <div className={cn('min-h-0 flex-1 overflow-hidden', !headerless && 'oc-below-window-top')}>
        {contentReady ? (
          <div className="h-full" style={{ animation: 'oc-surface-content-in 200ms ease-out' }}>
            {children}
          </div>
        ) : null}
      </div>
      <style>{'@keyframes oc-surface-content-in { from { opacity: 0 } to { opacity: 1 } }'}</style>
    </section>
  );

  if (!isDialog) return createPortal(surface, rootRef.current);

  return createPortal(
    <div
      ref={fadeOutOnRemoval}
      className="oc-keyboard-inset-surface oc-bottom-safe-surface oc-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-surface-overlay/60 p-4 transition-opacity duration-200 ease-out motion-reduce:transition-none"
      style={{
        opacity: entered ? 1 : 0,
        paddingLeft: `calc(${dialogAlign === 'chat' ? `max(1rem, ${chatInsets.left}px)` : '1rem'} + var(--oc-safe-area-left, 0px))`,
        paddingRight: `calc(${dialogAlign === 'chat' ? `max(1rem, ${chatInsets.right}px)` : '1rem'} + var(--oc-safe-area-right, 0px))`,
        paddingTop: 'max(1rem, var(--oc-safe-area-top, 0px))',
      }}
      onClick={onClose}
    >
      <div data-keyboard-rider="0.5" className="flex w-full max-w-[720px] justify-center" onClick={(event) => event.stopPropagation()}>
        {surface}
      </div>
    </div>,
    rootRef.current,
  );
};
