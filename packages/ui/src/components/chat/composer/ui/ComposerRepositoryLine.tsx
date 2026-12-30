import React from 'react';

import { useChatSurfaceMode } from '@/components/chat/useChatSurfaceMode';
import { PrChecksValue } from '@/components/chat/work-status/PrChecksValue';
import { prChecksTooltip } from '@/components/chat/work-status/prChecks';
import { useRepositoryStatus } from '@/components/chat/work-status/useRepositoryStatus';
import { Icon } from '@/components/icon/Icon';
import { DiffCount } from '@/components/ui/diff-count';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { isChatDirectoryPath } from '@/lib/chatDirectories';
import { useI18n } from '@/lib/i18n';
import { changeRequestCopy } from '@/lib/source-control/changeRequestCopy';
import { formatChangeRequestReference } from '@/lib/source-control/providers/terminology';
import { cn } from '@/lib/utils';

type Props = { sessionId: string; directory: string | null };

const ITEM_CLASS = 'inline-flex h-[1.375rem] items-center gap-1 rounded-md px-1.5 whitespace-nowrap tabular-nums';
const ICON_CLASS = 'size-[0.8125rem] shrink-0';

const LineItem: React.FC<{
    description: string;
    action?: string;
    tooltip: React.ReactNode;
    onClick?: () => void;
    className?: string;
    children: React.ReactNode;
}> = ({ description, action, tooltip, onClick, className, children }) => (
    <Tooltip>
        <TooltipTrigger asChild>
            {onClick ? (
                <button
                    type="button"
                    aria-label={[action, description].filter(Boolean).join(' · ')}
                    onClick={onClick}
                    className={cn(ITEM_CLASS, 'oc-control-focus hover:bg-interactive-hover hover:text-foreground', className)}
                >
                    {children}
                </button>
            ) : (
                <span className={cn(ITEM_CLASS, 'relative', className)}>
                    <span className="sr-only">{description}</span>
                    <span aria-hidden="true" className="contents">{children}</span>
                </span>
            )}
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={6} className="max-w-72 break-words">{tooltip}</TooltipContent>
    </Tooltip>
);

const RepositoryLine: React.FC<Props> = ({ sessionId, directory }) => {
    const { t } = useI18n();
    const {
        pending, hasContent, attentionLabel, spaceName, machine, branch, ahead, behind, nestedRepoLabel,
        changed, pr, prChecks, prDescriptor, openGit, openChanges, openPr,
    } = useRepositoryStatus(sessionId, directory);
    if (!hasContent && !pending) return null;

    const distance = [ahead > 0 ? `↑${ahead}` : null, behind > 0 ? `↓${behind}` : null].filter(Boolean).join(' ');
    const prTerm = prDescriptor.terminology.changeRequest;
    const changedLabel = changed
        ? t(changed.files === 1 ? 'chat.workStatus.git.changedFileSingle' : 'chat.workStatus.git.changedFilePlural', { count: changed.files })
        : '';
    const prReference = pr ? formatChangeRequestReference(prDescriptor, pr.number) : '';
    const prTitle = pr ? pr.title ?? t(changeRequestCopy('chat.workStatus.pr.untitled', prTerm)) : '';

    return (
        <div data-composer-repository="" data-composer-persistent-rows="" className="@container mt-1 -mb-2 px-1.5 text-xs text-muted-foreground">
            <div className="flex h-[1.375rem] min-w-0 items-center">
                {spaceName ? (
                    <LineItem description={spaceName} tooltip={t('sessions.sidebar.group.space')} className="min-w-0">
                        <Icon name="instance" className={ICON_CLASS} />
                        <span dir="auto" className="truncate">{spaceName}</span>
                    </LineItem>
                ) : null}
                {machine ? (
                    <LineItem description={machine.name} tooltip={t('sessions.sidebar.group.machine')} className="min-w-0">
                        <Icon name={machine.icon} className={ICON_CLASS} />
                        <span dir="auto" className="truncate">{machine.name}</span>
                    </LineItem>
                ) : null}
                {branch || attentionLabel ? (
                    <LineItem
                        action={t('chat.workStatus.action.openGit')}
                        description={[attentionLabel, branch, distance].filter(Boolean).join(' · ')}
                        tooltip={(
                            <>
                                {branch ? <span dir="ltr" className="block">{branch}</span> : null}
                                {nestedRepoLabel ? <span dir="ltr" className="block text-muted-foreground">{nestedRepoLabel}</span> : null}
                                {attentionLabel ? <span className="block">{attentionLabel}</span> : null}
                            </>
                        )}
                        onClick={openGit}
                        className={cn('min-w-12', attentionLabel && 'text-status-warning hover:text-status-warning')}
                    >
                        <Icon name={attentionLabel ? 'alert' : 'git-branch'} className={ICON_CLASS} />
                        {branch ? <span dir="ltr" className="truncate">{branch}</span> : null}
                        {distance ? <span className="shrink-0">{distance}</span> : null}
                        {attentionLabel ? <span className="truncate ps-1 @max-[26rem]:hidden">{attentionLabel}</span> : null}
                    </LineItem>
                ) : null}
                <span className="flex-1" />
                {changed ? (
                    <LineItem
                        action={t('chat.workStatus.action.openChanges')}
                        description={changedLabel}
                        tooltip={changedLabel}
                        onClick={openChanges}
                        className="shrink-0"
                    >
                        <Icon name="file-edit" className={ICON_CLASS} />
                        <span>{changed.files}</span>
                        {changed.additions > 0 || changed.deletions > 0
                            ? <DiffCount added={changed.additions} removed={changed.deletions} className="@max-[20rem]:hidden" />
                            : null}
                    </LineItem>
                ) : null}
                {pr ? (
                    <LineItem
                        action={t(changeRequestCopy('chat.workStatus.action.openPr', prTerm))}
                        description={[prReference, prChecks ? prChecksTooltip(prChecks, t) : null].filter(Boolean).join(' · ')}
                        tooltip={(
                            <>
                                <span dir="auto" className="block">{prTitle}</span>
                                {pr.draft ? <span className="block text-muted-foreground">{t('chat.workStatus.pr.draft')}</span> : null}
                                {prChecks ? <span className="block text-muted-foreground">{prChecksTooltip(prChecks, t)}</span> : null}
                            </>
                        )}
                        onClick={openPr}
                        className="shrink-0"
                    >
                        <Icon name="git-pull-request" className={ICON_CLASS} style={{ color: `var(--pr-${pr.visualState})` }} />
                        <span>{prReference}</span>
                        {prChecks ? <PrChecksValue checks={prChecks} /> : null}
                    </LineItem>
                ) : null}
            </div>
        </div>
    );
};

export const ComposerRepositoryLine: React.FC<Props> = ({ sessionId, directory }) => {
    const surface = useChatSurfaceMode();
    if (surface !== 'default' || isChatDirectoryPath(directory)) return null;
    return <RepositoryLine sessionId={sessionId} directory={directory} />;
};
