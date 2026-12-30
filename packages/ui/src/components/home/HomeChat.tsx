import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { SessionProjectIcon } from '@/components/layout/SessionProjectIcon';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useFocusComposerOnMount } from '@/hooks/useFocusComposerOnMount';
import { useHomeChatPanels } from '@/hooks/useHomeChatPanels';
import { useMarkChatViewed } from '@/hooks/useMarkChatViewed';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { normalizeContextPanelDirectoryKey } from '@/stores/useUIStore';
import { useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { HomeSessionTime } from './HomeSessionTime';

export type PinnedChat = React.ComponentType<{ pinnedSession: { sessionId: string; directory: string | null } }>;

export const HomeChat: React.FC<{
  session: Session;
  place: string;
  onOpenFull: (session: Session) => void;
  Chat: PinnedChat;
}> = ({ session, place, onOpenFull, Chat }) => {
  const { t } = useI18n();
  const rawDirectory = resolveGlobalSessionDirectory(session) ?? session.directory;
  const directory = normalizeContextPanelDirectoryKey(rawDirectory);
  const running = useGlobalSessionStatusStore((state) => state.activeSessionIds.has(session.id));
  const pinnedSession = React.useMemo(() => ({ sessionId: session.id, directory }), [directory, session.id]);
  const sectionRef = React.useRef<HTMLElement>(null);
  const openFull = React.useCallback(() => onOpenFull(session), [onOpenFull, session]);
  const followPanelsOfClick = useHomeChatPanels(session.id, openFull);
  useMarkChatViewed(session.id, directory);
  useFocusComposerOnMount(sectionRef);

  const title = session.title || t('sessions.sidebar.session.untitled');
  return (
    <section ref={sectionRef} data-home-chat aria-label={title} onClickCapture={followPanelsOfClick} className="home-chat select-text">
      <header className="home-card-head select-none">
        <SessionProjectIcon directory={rawDirectory} projectID={session.projectID} className="size-4 shrink-0" />
        <span dir="auto" className="min-w-0 truncate oc-ui-start-align typography-ui-label font-medium text-foreground">{title}</span>
        <bdi className="min-w-0 flex-1 truncate typography-micro text-muted-foreground">{place}</bdi>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon" variant="ghost" className="app-region-no-drag" aria-label={t('contextPanel.tab.menu.openInMainChat')} onClick={openFull}>
              <Icon name="external-link" className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('contextPanel.tab.menu.openInMainChat')}</TooltipContent>
        </Tooltip>
        <span className="shrink-0 typography-micro tabular-nums text-muted-foreground"><HomeSessionTime session={session} running={running} /></span>
      </header>
      <div className="min-h-0 flex-1"><Chat pinnedSession={pinnedSession} /></div>
    </section>
  );
};
