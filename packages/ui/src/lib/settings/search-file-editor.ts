import type { SettingsSearchItem } from './search';

export const FILE_EDITOR_SEARCH_ITEMS: readonly SettingsSearchItem[] = [
  {
    id: 'appearance.file-editor-program',
    page: 'general',
    titleKey: 'settings.neovim.field.fileEditor',
    keywords: ['editor', 'neovim', 'nvim', 'vim'],
    isAvailable: (ctx) => !ctx.isMobile && !ctx.isTablet && !ctx.isVSCode,
  },
  {
    id: 'appearance.file-editor-keymap',
    page: 'general',
    titleKey: 'settings.openchamber.visual.field.fileEditorKeymap',
    keywords: ['editor', 'vim', 'keymap'],
  },
];
