import React from 'react';
import { useMobileAppActions } from '@/apps/mobileAppContext';
import { Icon } from '@/components/icon/Icon';
import { canReplayTour, REPLAY_TOUR } from '@/components/onboarding/tour';
import { InstanceServiceUrls } from '@/components/sections/openchamber/InstanceServiceUrls';
import { SETTINGS_SECTION_TITLE_CLASS, SettingsSection } from '@/components/sections/shared/SettingsSection';
import { AboutLogo } from '@/components/ui/AboutLogo';
import { ReleaseNotesBody } from '@/components/update/ReleaseNotesBody';
import { useForkSyncProblem, useReleaseNotes } from '@/hooks/useForkAbout';
import { isContextWindow } from '@/lib/contextWindow/role';
import { isVSCodeRuntime } from '@/lib/desktop';
import { useDeviceInfo } from '@/lib/device';
import type { ForkBuild, ForkChange } from '@/lib/fork/forkBuild';
import { useForkText } from '@/lib/fork/forkText';
import { formatForkDate } from '@/lib/fork/formatForkDate';
import { useI18n } from '@/lib/i18n';
import { isCapacitorApp } from '@/lib/platform';
import { cn } from '@/lib/utils';
import { useEnterprisePolicyStore } from '@/stores/useEnterprisePolicyStore';
import { useUIStore } from '@/stores/useUIStore';
import { ForkFacts, ForkLink, ForkName, OriginalProjectLink } from './ForkIdentity';
import { FORK_LINK_CLASS } from './forkLink.styles';

const TourButton: React.FC = () => {
  const { t } = useI18n();
  const known = useEnterprisePolicyStore((state) => state.status === 'known');
  const mobile = useMobileAppActions();
  const available = canReplayTour({
    known, native: isCapacitorApp(), hostedMobile: Boolean(mobile), vscode: isVSCodeRuntime(), detached: isContextWindow(),
  });
  if (!available) return null;
  return (
    <button type="button" className={cn('oc-control-focus rounded-md outline-none', FORK_LINK_CLASS)} data-settings-item="about.tour" onClick={() => {
      useUIStore.getState().setSettingsDialogOpen(false);
      window.dispatchEvent(new Event(REPLAY_TOUR));
    }}>
      {t('tour.replay')}
    </button>
  );
};

const SyncNotice: React.FC<{ centered: boolean }> = ({ centered }) => {
  const text = useForkText();
  const problem = useForkSyncProblem();
  if (!problem) return null;
  return (
    <p role="status" className={cn('flex flex-wrap items-center gap-x-2 typography-ui-label text-foreground', centered && 'justify-center')}>
      <Icon name="alert" className="size-4 shrink-0 text-[var(--status-warning)]" />
      <span>{text(problem.kind === 'failed' ? 'syncFailed' : 'syncStale', { date: formatForkDate(problem.at) })}</span>
      <ForkLink href={problem.url} className="underline">{text('viewRun')}</ForkLink>
    </p>
  );
};

const ChangeRow: React.FC<{ change: ForkChange }> = ({ change }) => (
  <li>
    <p dir="auto" className="oc-ui-start-align typography-ui-label font-medium text-foreground">{change.name}</p>
    <p dir="auto" className="oc-ui-start-align typography-meta text-muted-foreground">{change.description}</p>
    <p className="flex flex-wrap items-center typography-micro text-muted-foreground">
      {change.where.map((step, index) => (
        <React.Fragment key={step}>
          {index > 0 && <Icon name="arrow-right-s" className="size-3.5 shrink-0" />}
          <span dir="auto">{step}</span>
        </React.Fragment>
      ))}
    </p>
  </li>
);

const Changes: React.FC<{ changes: ForkChange[] }> = ({ changes }) => {
  const { t } = useI18n();
  const text = useForkText();
  const groups = [
    { label: text('features'), rows: changes.filter((change) => change.type === 'feat') },
    { label: t('releaseNotes.group.fixes'), rows: changes.filter((change) => change.type === 'fix') },
  ].filter((group) => group.rows.length > 0);
  return (
    <SettingsSection
      title={(
        <h2 className={SETTINGS_SECTION_TITLE_CLASS}>
          {text('changes')} <span className="font-normal text-muted-foreground">{changes.length}</span>
        </h2>
      )}
      contentClassName="space-y-6"
    >
      {groups.map((group) => (
        <div key={group.label}>
          <h3 className="mb-3 typography-meta font-medium text-muted-foreground">{group.label}</h3>
          <ul className="space-y-4">{group.rows.map((change) => <ChangeRow key={change.name} change={change} />)}</ul>
        </div>
      ))}
    </SettingsSection>
  );
};

const UpstreamReleaseNotes: React.FC<{ build: ForkBuild }> = ({ build }) => {
  const { t } = useI18n();
  const text = useForkText();
  const release = useReleaseNotes(build.upstreamVersion);
  if (!release) return null;
  return (
    <SettingsSection title={text('releaseNotes', { version: release.version })} contentClassName="space-y-3">
      <div className="oc-tile rounded-[var(--oc-radius-tile)] p-4">
        <ReleaseNotesBody notes={release} folded={false} />
      </div>
      <ForkLink href={`https://github.com/${build.upstreamRepository}/releases`}>
        {t('settings.openchamber.about.releaseNotes.allReleases')}
        <Icon name="external-link" className="size-3.5" />
      </ForkLink>
    </SettingsSection>
  );
};

export const ForkAbout: React.FC<{ build: ForkBuild }> = ({ build }) => {
  const { isMobile } = useDeviceInfo();
  return (
    <>
      <SettingsSection contentClassName="space-y-6">
        <div className={cn('flex items-center gap-4', isMobile && 'flex-col gap-3 text-center')}>
          <AboutLogo size={isMobile ? 72 : 48} />
          <div className="min-w-0 space-y-1">
            <ForkName build={build} />
            <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1', isMobile && 'justify-center')}>
              <OriginalProjectLink build={build} />
              <TourButton />
            </div>
          </div>
        </div>
        <SyncNotice centered={isMobile} />
        <div className={cn('space-y-1 typography-meta text-muted-foreground', isMobile && 'flex flex-col items-center text-center')}>
          <ForkFacts build={build} showMerged />
          <InstanceServiceUrls />
        </div>
      </SettingsSection>
      <Changes changes={build.changes} />
      <UpstreamReleaseNotes build={build} />
    </>
  );
};
