import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { toast } from '@/components/ui';
import { openMachineWorkDialog } from '@/components/machine-work/machineWorkDialogState';
import { useHasPairedMachines } from '@/hooks/useMachines';
import type { FileManager } from '@/lib/api/files-api';
import { copyTextToClipboard } from '@/lib/clipboard';
import { useI18n } from '@/lib/i18n';
import { machinePathOf } from '@/lib/locations/location';
import { traitsOf } from '@/lib/locations/traits';
import { getRevealLabelKey } from '@/lib/utils';

export type ProjectMenuActions = {
  onNewSession?: () => void;
  onNewLead?: () => void;
  onNewWorktreeSession?: () => void;
  onManageWorktrees?: () => void;
  onManageSpaces?: () => void;
  onOpenSourceBoard?: () => void;
  onNewFolder?: () => void;
  onOpenFolder?: () => void;
  fileManager?: FileManager;
  onRenameStart?: () => void;
  onArchiveAll?: () => void;
  onClose?: () => void;
};

type Props = ProjectMenuActions & {
  Item: React.ElementType;
  projectLabel: string;
  projectDirectory?: string;
  isRepo: boolean;
  hideDirectoryControls: boolean;
};

export const ProjectMenuItems: React.FC<Props> = ({
  Item, projectLabel, projectDirectory, isRepo, hideDirectoryControls, fileManager,
  onNewSession, onNewLead, onNewWorktreeSession, onManageWorktrees, onManageSpaces, onOpenSourceBoard, onNewFolder, onOpenFolder, onRenameStart, onArchiveAll, onClose,
}) => {
  const { t } = useI18n();
  const hasMachines = useHasPairedMachines();
  const canSendToMachine = hasMachines && !hideDirectoryControls && Boolean(projectDirectory) && !traitsOf(projectDirectory).ownServer;
  const copyPath = (): void => {
    if (!projectDirectory) return;
    void copyTextToClipboard(machinePathOf(projectDirectory))
      .then((result) => {
        if (result.ok) toast.success(t('sessions.sidebar.project.copyPath.success'));
        else toast.error(t('sessions.sidebar.project.copyPath.error'));
      })
      .catch(() => toast.error(t('sessions.sidebar.project.copyPath.error')));
  };
  return (
    <>
      {!hideDirectoryControls && onNewSession && (
        <Item onClick={onNewSession}>
          <Icon name="add" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.newSession')}
        </Item>
      )}
      {isRepo && !hideDirectoryControls && onNewWorktreeSession && (
        <Item onClick={onNewWorktreeSession}>
          <Icon name="worktree" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.newWorktreeEllipsis')}
        </Item>
      )}
      {!hideDirectoryControls && onNewLead && (
        <Item onClick={onNewLead}>
          <Icon name="lead" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.newLead')}
        </Item>
      )}
      {isRepo && !hideDirectoryControls && onManageWorktrees && (
        <Item onClick={onManageWorktrees}>
          <Icon name="git-branch" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.manageWorktrees')}
        </Item>
      )}
      {isRepo && !hideDirectoryControls && onManageSpaces && (
        <Item onClick={onManageSpaces}>
          <Icon name="instance" className="me-1.5 h-4 w-4" />
          {t('spaces.page.menuItem')}
        </Item>
      )}
      {isRepo && !hideDirectoryControls && onOpenSourceBoard && (
        <Item onClick={onOpenSourceBoard}>
          <Icon name="git-pull-request" className="me-1.5 h-4 w-4" />
          {t('sourceBoard.title')}
        </Item>
      )}
      {canSendToMachine && projectDirectory && (
        <Item onClick={() => openMachineWorkDialog({ kind: 'use-project', directory: projectDirectory, label: projectLabel })}>
          <Icon name="machine" className="me-1.5 h-4 w-4" />
          {t('machineWork.send.menu')}
        </Item>
      )}
      {!hideDirectoryControls && onNewFolder && (
        <Item onClick={onNewFolder}>
          <Icon name="folder-add" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.folders.newFolderEllipsis')}
        </Item>
      )}
      {onOpenFolder && (
        <Item onClick={onOpenFolder}>
          <Icon name="folder-received" className="me-1.5 h-4 w-4" />
          {t(fileManager === 'finder' ? 'common.revealPath.finder'
            : fileManager === 'explorer' ? 'sessions.sidebar.project.actions.showInExplorer'
            : fileManager === 'other' ? 'sessions.sidebar.project.actions.showInFileManager'
            : getRevealLabelKey())}
        </Item>
      )}
      {projectDirectory && (
        <Item onClick={copyPath}>
          <Icon name="link" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.copyPath')}
        </Item>
      )}
      {onRenameStart ? (
        <Item onClick={onRenameStart}>
          <Icon name="pencil-ai" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.edit')}
        </Item>
      ) : null}
      {onArchiveAll && (
        <Item onClick={onArchiveAll}>
          <Icon name="archive" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.archiveAll')}
        </Item>
      )}
      {onClose ? (
        <Item onClick={onClose} className="text-destructive focus:text-destructive">
          <Icon name="close" className="me-1.5 h-4 w-4" />
          {t('sessions.sidebar.project.actions.closeProject')}
        </Item>
      ) : null}
    </>
  );
};
