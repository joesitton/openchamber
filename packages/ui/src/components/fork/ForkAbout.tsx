import React from 'react';
import { useMobileAppActions } from '@/apps/mobileAppContext';
import { Icon } from '@/components/icon/Icon';
import { canReplayTour, REPLAY_TOUR } from '@/components/onboarding/tour';
import { InstanceServiceUrls } from '@/components/sections/openchamber/InstanceServiceUrls';
import { SettingsSection } from '@/components/sections/shared/SettingsSection';
import { AboutLogo } from '@/components/ui/AboutLogo';
import { Button } from '@/components/ui/button';
import { ReleaseNotesBody } from '@/components/update/ReleaseNotesBody';
import { useForkSyncProblem, useOpenCodeVersion, useReleaseNotes } from '@/hooks/useForkAbout';
import { isContextWindow } from '@/lib/contextWindow/role';
import { isVSCodeRuntime } from '@/lib/desktop';
import type { ForkBuild } from '@/lib/fork/forkBuild';
import { useForkText } from '@/lib/fork/forkText';
import { formatForkDate } from '@/lib/fork/formatForkDate';
import { useI18n } from '@/lib/i18n';
import { isCapacitorApp } from '@/lib/platform';
import { useEnterprisePolicyStore } from '@/stores/useEnterprisePolicyStore';
import { useUIStore } from '@/stores/useUIStore';
import { ForkChanges } from './ForkChanges';
import { ForkLink, ForkName } from './ForkIdentity';

const TourButton: React.FC = () => {
  const { t } = useI18n();
  const known = useEnterprisePolicyStore((state) => state.status === 'known');
  const mobile = useMobileAppActions();
  const available = canReplayTour({
    known, native: isCapacitorApp(), hostedMobile: Boolean(mobile), vscode: isVSCodeRuntime(), detached: isContextWindow(),
  });
  if (!available) return null;
  return (
    <Button variant="secondary" size="sm" data-settings-item="about.tour" onClick={() => {
      useUIStore.getState().setSettingsDialogOpen(false);
      window.dispatchEvent(new Event(REPLAY_TOUR));
    }}>
      {t('tour.replay')}
    </Button>
  );
};

const SyncNotice: React.FC = () => {
  const text = useForkText();
  const problem = useForkSyncProblem();
  if (!problem) return null;
  return (
    <p role="status" className="flex flex-wrap items-center gap-x-2 typography-ui-label text-foreground">
      <Icon name="alert" className="size-4 shrink-0 text-[var(--status-warning)]" />
      <span>{text(problem.kind === 'failed' ? 'syncFailed' : 'syncStale', { date: formatForkDate(problem.at) })}</span>
      <ForkLink href={problem.url} className="underline">{text('viewRun')}</ForkLink>
    </p>
  );
};

const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <span className="oc-tile inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 typography-meta text-foreground">
    <span className="text-muted-foreground">{label}</span>
    <span dir="auto">{children}</span>
  </span>
);

const BuildFacts: React.FC<{ build: ForkBuild }> = ({ build }) => {
  const text = useForkText();
  const openCodeVersion = useOpenCodeVersion();
  const commit = build.commit?.slice(0, 7);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {commit && <Fact label={text('buildLabel')}>{build.builtAt ? `${commit} (${formatForkDate(build.builtAt)})` : text('localValue', { commit })}</Fact>}
      {openCodeVersion && <Fact label="OpenCode">{openCodeVersion}</Fact>}
      <Fact label={text('basedOnLabel')}>OpenChamber {build.upstreamVersion}</Fact>
      {build.syncedAt && <Fact label={text('mergedLabel')}>{formatForkDate(build.syncedAt)}</Fact>}
      <div className="[&_button]:bg-[color-mix(in_srgb,var(--foreground)_var(--oc-tile-tone),transparent)] [&_button]:rounded-md [&_button]:px-2 [&_button]:py-0.5 [&_button]:text-foreground [&>div]:gap-1.5">
        <InstanceServiceUrls />
      </div>
    </div>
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
  const text = useForkText();
  return (
    <>
      <SettingsSection contentClassName="space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <AboutLogo size={56} />
          <div className="min-w-36 flex-1">
            <ForkName build={build} large />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <a href={`https://github.com/${build.upstreamRepository}`} target="_blank" rel="noopener noreferrer">
                <Icon name="github-fill" className="size-4" />
                {text('original')}
              </a>
            </Button>
            <TourButton />
          </div>
        </div>
        <BuildFacts build={build} />
        <SyncNotice />
      </SettingsSection>
      <ForkChanges changes={build.changes} />
      <UpstreamReleaseNotes build={build} />
    </>
  );
};
