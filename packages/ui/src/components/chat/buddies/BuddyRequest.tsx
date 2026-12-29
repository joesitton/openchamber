import React from 'react';

import { ChatTranscriptDirectoryContext } from '@/components/chat/chatColumnSession';
import { PermissionActions } from '@/components/chat/PermissionCard';
import { isShellAction, permissionSummaryMetadataSchema, safetyKindLabelKey, summarizePermission } from '@/components/chat/permissionSummary';
import { usePermissionResponse } from '@/components/chat/usePermissionResponse';
import { useSourceShellCommand } from '@/components/chat/useSourceShellCommand';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useI18n } from '@/lib/i18n';
import type { PermissionRequest } from '@/lib/opencode/model';
import { safetyHoldOf } from '@/lib/permissionSafetyHold';
import { formatPathForDisplay } from '@/lib/utils';
import { useDirectoryStore } from '@/stores/useDirectoryStore';

const COMMAND_SLOT = '\u0000';

const Code: React.FC<{ children: string }> = ({ children }) => (
  <code dir="ltr" className="font-mono text-[0.92em] whitespace-pre-wrap [overflow-wrap:anywhere]">{children}</code>
);

const Question: React.FC<{ permission: PermissionRequest }> = ({ permission }) => {
  const { t } = useI18n();
  const homeDirectory = useDirectoryStore((state) => state.homeDirectory);
  const sourceCommand = useSourceShellCommand(permission);
  if (isShellAction(permission.action)) {
    const [before, after] = t('chat.buddies.runQuestion', { command: COMMAND_SLOT }).split(COMMAND_SLOT);
    return <>{before}<Code>{sourceCommand ?? permission.resources.join('\n')}</Code>{after}</>;
  }
  const summary = summarizePermission(permission.action, permission.resources, permissionSummaryMetadataSchema.parse(permission.metadata), false);
  return (
    <>
      {summary.tool ? t(summary.titleKey, { tool: summary.tool }) : t(summary.titleKey)}
      {summary.targets.map((target) => (
        <span key={target.value} className="block">
          {target.labelKey ? t(target.labelKey) : <Code>{target.isPath ? formatPathForDisplay(target.value, homeDirectory) : target.value}</Code>}
        </span>
      ))}
    </>
  );
};

const RequestBody: React.FC<{ permission: PermissionRequest }> = ({ permission }) => {
  const { t } = useI18n();
  const { isResponding, responding, hasResponded, respond, actionsRef } = usePermissionResponse(permission, undefined, { shortcuts: false });
  const held = safetyHoldOf(permission.message);
  if (hasResponded) return null;
  return (
    <>
      <ScrollableOverlay
        outerClassName="mb-3.5 mt-3 max-h-48 rounded-[9px] bg-foreground/[0.06]"
        className="px-3 py-2.5 typography-meta font-medium text-foreground"
        disableHorizontal
      >
        <Question permission={permission} />
        {held ? (
          <p className="mt-1 font-normal text-[var(--status-warning)]">
            {t('chat.permissionCard.heldBySafetyNet')}{held.kind ? ` · ${t(safetyKindLabelKey(held.kind))}` : ''}
          </p>
        ) : permission.message ? <p dir="auto" className="mt-1 font-normal text-muted-foreground">{permission.message}</p> : null}
      </ScrollableOverlay>
      <PermissionActions permission={permission} isResponding={isResponding} responding={responding} onRespond={respond} actionsRef={actionsRef} variant="bubble" />
    </>
  );
};

export const BuddyRequest: React.FC<{ permission: PermissionRequest; directory: string | null }> = ({ permission, directory }) => (
  <ChatTranscriptDirectoryContext.Provider value={directory}>
    <RequestBody permission={permission} />
  </ChatTranscriptDirectoryContext.Provider>
);
