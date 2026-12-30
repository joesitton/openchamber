import React from 'react';
import { CHAT_INPUT_EDITOR_SELECTOR } from '@/components/chat/composer/editor/dom';
import { Icon } from '@/components/icon/Icon';
import { SessionProjectIcon } from '@/components/layout/SessionProjectIcon';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ChatView } from '@/components/views/ChatView';
import { useMarkChatViewed } from '@/hooks/useMarkChatViewed';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { normalizeContextPanelDirectoryKey, useUIStore } from '@/stores/useUIStore';
import { useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { HomeSessionTime } from './HomeSessionTime';

const PANEL_FOLLOWS_CLICK_MS = 2000;

/** The app's own chat, pinned to one session, on a card. Mount it with the session id as its key. */
export const HomeChat: React.FC<{ session: Session; place: string; onOpenFull: (session: Session) => void }> = ({ session, place, onOpenFull }) => {
  const { t } = useI18n();
  const rawDirectory = resolveGlobalSessionDirectory(session) ?? session.directory;
  const directory = normalizeContextPanelDirectoryKey(rawDirectory);
  const running = useGlobalSessionStatusStore((state) => state.activeSessionIds.has(session.id));
  const pinnedSession = React.useMemo(() => ({ sessionId: session.id, directory }), [directory, session.id]);
  const sectionRef = React.useRef<HTMLElement>(null);
  useMarkChatViewed(session.id, directory);

  React.useEffect(() => {
    const frame = requestAnimationFrame(() => sectionRef.current?.querySelector<HTMLElement>(CHAT_INPUT_EDITOR_SELECTOR)?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, []);

  // A file, diff or terminal link opens in the side panel, which Home covers. Only a click counts: agents open panels too.
  const clickedAtRef = React.useRef(-Infinity);
  const openFullRef = React.useRef(() => {});
  React.useEffect(() => { openFullRef.current = () => onOpenFull(session); }, [onOpenFull, session]);
  React.useEffect(() => useUIStore.subscribe((state, previous) => {
    if (state.contextPanelByDirectory === previous.contextPanelByDirectory) return;
    if (performance.now() - clickedAtRef.current > PANEL_FOLLOWS_CLICK_MS) return;
    clickedAtRef.current = -Infinity;
    openFullRef.current();
  }), []);

  const title = session.title || t('sessions.sidebar.session.untitled');
  return (
    <section
      ref={sectionRef}
      data-home-chat
      aria-label={title}
      onClickCapture={() => { clickedAtRef.current = performance.now(); }}
      className="home-chat select-text"
    >
      <header className="home-card-head select-none">
        <SessionProjectIcon directory={rawDirectory} projectID={session.projectID} className="size-4 shrink-0" />
        <span dir="auto" className="min-w-0 truncate oc-ui-start-align typography-ui-label font-medium text-foreground">{title}</span>
        <bdi className="min-w-0 flex-1 truncate typography-micro text-muted-foreground">{place}</bdi>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon" variant="ghost" className="app-region-no-drag" aria-label={t('contextPanel.tab.menu.openInMainChat')} onClick={() => onOpenFull(session)}>
              <Icon name="external-link" className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('contextPanel.tab.menu.openInMainChat')}</TooltipContent>
        </Tooltip>
        <span className="shrink-0 typography-micro tabular-nums text-muted-foreground"><HomeSessionTime session={session} running={running} /></span>
      </header>
      <div className="min-h-0 flex-1"><ChatView pinnedSession={pinnedSession} /></div>
    </section>
  );
};
