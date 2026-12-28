import type { HeldFileTextResult } from '@/lib/fileDrafts';
import type { I18nKey } from '@/lib/i18n';

export const neovimResultMessage = (result: Exclude<HeldFileTextResult, 'done'>): I18nKey => {
  switch (result) {
    case 'conflict': return 'filesView.neovim.saveConflict';
    case 'busy': return 'filesView.neovim.busy';
    case 'failed': return 'filesView.neovim.commandFailed';
  }
};
