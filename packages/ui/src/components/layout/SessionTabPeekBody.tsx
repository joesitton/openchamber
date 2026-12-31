import React from 'react';
import { PetRequest } from '@/components/chat/pets/PetRequest';
import { FormCard } from '@/components/chat/FormCard';
import { SessionCardFoot, SessionCardHead, SessionCardPlanLine, SessionCardQuestion } from '@/components/session-card/SessionCard';
import { SessionCardBody } from '@/components/session-card/SessionCardBody';
import { SessionCardSkeleton } from '@/components/session-card/SessionCardSkeleton';
import { useSessionCard, useSessionCardPull } from '@/components/session-card/useSessionCard';
import { useSessionPlaceLabel } from '@/components/session-card/useSessionPlaceLabel';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { usePeekedSessionMessages } from '@/hooks/usePeekedSessionMessages';
import { useI18n } from '@/lib/i18n';
import type { FormRequest, PermissionRequest, Session } from '@/lib/opencode/model';
import { sessionCardStateOf, type SessionCardState } from '@/lib/sessionCard/state';
import { readSessionWords } from '@/lib/sessionCard/words';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { useSessionTurnActivity } from '@/sync/global-session-status';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { useSessionMarkedUnread, useSessionUnread } from '@/sync/session-unread';
import { useScopedBlockingForms, useScopedBlockingPermissions } from '@/sync/sync-context';
import { pendingTabRequest, waitingPageTitle } from './sessionTabRequests';

const PeekHead: React.FC<{ session: Session; title: string }> = ({ session, title }) => (
  <SessionCardHead
    session={session}
    subtitle={useSessionPlaceLabel()(session)}
    title={<span dir="auto" className="line-clamp-4 oc-ui-start-align typography-ui-label font-medium text-foreground [overflow-wrap:anywhere]">{title}</span>}
    readsTrimPoint={false}
  />
);

function PeekConversation({ session, state, isBlocked, title, directory }: {
  session: Session;
  state: SessionCardState;
  isBlocked: boolean;
  title: string;
  directory: string;
}) {
  const { t } = useI18n();
  const { id } = session;
  const { records, isLoaded, hasFailed } = usePeekedSessionMessages(id, directory);
  const [permission] = useScopedBlockingPermissions(id, directory);
  const [form] = useScopedBlockingForms(id, directory);
  const pageTitle = useGlobalBlockingRequestsStore((store) => waitingPageTitle(store.bySession, id));
  const pull = useSessionCardPull(session);

  const isLoading = !isLoaded && !hasFailed;
  const loaded = isLoaded ? records : null;
  const requestId = isLoading ? null : permission?.id ?? form?.id ?? null;
  const [held, setHeld] = React.useState({ requestId, records: loaded });
  if (held.requestId !== requestId || (requestId === null && held.records !== loaded)) setHeld({ requestId, records: loaded });
  const words = React.useMemo(() => (held.records ? readSessionWords([...held.records].reverse()) : undefined), [held.records]);

  const { plan, steps, reply, question, awaitsPlan } = useSessionCard({ session, state, words, asked: pageTitle, showsWholeReply: true });
  const showsSkeleton = isLoading || (isBlocked && awaitsPlan);
  const shownSteps = question === null ? steps : [];
  const isEmpty = held.records?.length === 0;
  const text = isBlocked ? pageTitle : question;
  return (
    <>
      <PeekHead session={session} title={title} />
      <SessionCardPlanLine plan={plan} />
      {showsSkeleton ? <SessionCardBody plan={null}><SessionCardSkeleton /></SessionCardBody> : (
        <>
          <SessionCardBody asked={words?.asked} plan={plan} steps={shownSteps} reply={words && reply}>
            {words ? null : <span role="status" className="text-muted-foreground">{t('header.sessionTabs.peek.loadFailed')}</span>}
            {isEmpty ? <span className="text-muted-foreground">{t('chat.timeline.empty.session')}</span> : null}
          </SessionCardBody>
          {permission || form ? <PeekRequest directory={directory} permission={permission} form={form} /> : null}
          {!permission && !form && text ? <SessionCardQuestion text={text} request={state.request} /> : null}
        </>
      )}
      <SessionCardFoot session={session} state={state} pull={pull} totals={words?.totals} />
    </>
  );
}

function PeekRequest({ directory, permission, form }: {
  directory: string;
  permission: PermissionRequest | undefined;
  form: FormRequest | undefined;
}) {
  if (permission) return <div className="session-card-question" data-peek-request="permission"><PetRequest key={permission.id} permission={permission} directory={directory} /></div>;
  if (!form) return null;
  return (
    <div className="session-card-question" data-peek-request="form">
      <ScrollableOverlay outerClassName="max-h-80" className="pt-1" disableHorizontal>
        <FormCard key={form.id} form={form} keepDraft directory={directory} />
      </ScrollableOverlay>
    </div>
  );
}

export default function SessionTabPeekBody({ session, title, isActive }: {
  session: Session;
  title: string;
  isActive: boolean;
}): React.ReactNode {
  const directory = sessionReadDirectory(session.id, resolveGlobalSessionDirectory(session));
  const pending = useGlobalBlockingRequestsStore((store) => pendingTabRequest(store.bySession, session.id));
  const activity = useSessionTurnActivity(session.id);
  const isUnread = useSessionUnread(session.id);
  const isMarkedUnread = useSessionMarkedUnread(session.id);
  const state = sessionCardStateOf(session, {
    blocking: pending === 'form' ? 'question' : pending,
    activity,
    unread: isUnread && (!isActive || isMarkedUnread),
  });
  return (
    <div className="session-card session-peek" data-card-look={state.look}>
      {directory ? <PeekConversation session={session} state={state} isBlocked={pending !== null} title={title} directory={directory} /> : (
        <>
          <PeekHead session={session} title={title} />
          <SessionCardFoot session={session} state={state} pull={null} totals={null} />
        </>
      )}
    </div>
  );
}
