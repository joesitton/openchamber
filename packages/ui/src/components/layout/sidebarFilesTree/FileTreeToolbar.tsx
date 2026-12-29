import React from 'react';
import { createPortal } from 'react-dom';

import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { ActionToolbar } from '@/components/ui/action-toolbar';
import { Icon } from "@/components/icon/Icon";
import { useI18n } from '@/lib/i18n';
import { setFilesViewShowGitignored } from '@/lib/filesViewShowGitignored';
import type { FileTreeDialogData, FileTreeDialogType } from './useFileTreeDialogs';

const SIDEBAR_HEADER_CLASS = 'shrink-0 [&_button]:size-7 [&_button:hover]:bg-interactive-hover/60 [&_svg]:size-4';

export const FileTreeToolbar: React.FC<{
  root: string;
  currentDirectory: string;
  canCreateFile: boolean;
  canCreateFolder: boolean;
  canUpload: boolean;
  isUploading: boolean;
  showGitignored: boolean;
  onOpenDialog: (type: FileTreeDialogType, data: FileTreeDialogData) => void;
  onPickFiles: (directory: string) => void;
  onRefresh: () => void;
  onCollapseAll: () => void;
  inSidebarHeader?: boolean;
  addSlot?: HTMLElement | null;
}> = ({
  root,
  currentDirectory,
  canCreateFile,
  canCreateFolder,
  canUpload,
  isUploading,
  showGitignored,
  onOpenDialog: handleOpenDialog,
  onPickFiles: pickFiles,
  onRefresh,
  onCollapseAll,
  inSidebarHeader = false,
  addSlot,
}) => {
  const { t } = useI18n();
  const add = (canCreateFile || canCreateFolder || canUpload) && {
    id: 'add',
    label: t('sidebarFilesTree.actions.addMenuTitle'),
    icon: isUploading ? 'loader-4' as const : 'add' as const,
    iconClassName: isUploading ? 'animate-spin' : undefined,
    menu: (
      <>
        {canCreateFile ? (
          <DropdownMenuItem onClick={() => handleOpenDialog('createFile', { path: currentDirectory, type: 'directory' })}>
            <Icon name="file-add" className="me-2 h-4 w-4" /> {t('sidebarFilesTree.menu.newFile')}
          </DropdownMenuItem>
        ) : null}
        {canCreateFolder ? (
          <DropdownMenuItem onClick={() => handleOpenDialog('createFolder', { path: currentDirectory, type: 'directory' })}>
            <Icon name="folder-add" className="me-2 h-4 w-4" /> {t('sidebarFilesTree.menu.newFolder')}
          </DropdownMenuItem>
        ) : null}
        {canUpload ? (
          <DropdownMenuItem disabled={!root || isUploading} onClick={() => pickFiles(root)}>
            <Icon name="upload-2" className="me-2 h-4 w-4" /> {t('sidebarFilesTree.menu.uploadFiles')}
          </DropdownMenuItem>
        ) : null}
      </>
    ),
  };
  return (
    <>
    {addSlot && add ? createPortal(<ActionToolbar className={SIDEBAR_HEADER_CLASS} groups={[[add]]} />, addSlot) : null}
    <ActionToolbar
      className={inSidebarHeader ? SIDEBAR_HEADER_CLASS : 'shrink-0 gap-0.5'}
      groups={inSidebarHeader ? [] : [[add]]}
      menuOnly={[
        inSidebarHeader && addSlot === undefined && add,
        {
          id: 'gitignored',
          label: t('filesView.tree.actions.showGitignored'),
          icon: 'file-forbid',
          pressed: showGitignored,
          onSelect: () => setFilesViewShowGitignored(!showGitignored),
        },
        {
          id: 'refresh',
          label: t('sidebarFilesTree.actions.refreshTitle'),
          icon: 'refresh',
          onSelect: onRefresh,
        },
        {
          id: 'collapse-all',
          label: t('sidebarFilesTree.actions.collapseAllTitle'),
          icon: 'collapse-vertical',
          onSelect: onCollapseAll,
        },
      ]}
    />
    </>
  );
};
