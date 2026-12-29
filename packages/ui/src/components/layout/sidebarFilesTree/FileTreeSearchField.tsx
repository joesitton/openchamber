import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Icon } from "@/components/icon/Icon";
import { SEARCH_ACTIVE_CLASS, SEARCH_BARE_INPUT_CLASS, SEARCH_FILLED_CLASS } from '@/components/ui/searchField.styles';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';

export type FileTreeSearchMode = 'names' | 'contents';

export const FileTreeSearchField: React.FC<{
  canSearchContents: boolean;
  contentSearchActive: boolean;
  searchMode: FileTreeSearchMode;
  onSearchModeChange: (mode: FileTreeSearchMode) => void;
  regexSearch: boolean;
  onToggleRegex: () => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  folderName?: string;
  filled?: boolean;
}> = ({
  folderName,
  filled = false,
  canSearchContents,
  contentSearchActive,
  searchMode,
  onSearchModeChange,
  regexSearch,
  onToggleRegex,
  searchQuery,
  onSearchQueryChange,
  inputRef: searchInputRef,
}) => {
  const { t } = useI18n();
  const [focused, setFocused] = React.useState(false);
  const atRest = !focused && searchQuery.length === 0;
  const iconClass = filled ? 'size-4' : 'size-3.5';
  return (
    <div className={cn('relative min-w-0 flex-1', filled && 'ms-[3px] flex h-8 items-center', filled && (atRest ? SEARCH_FILLED_CLASS : SEARCH_ACTIVE_CLASS))}>
      {canSearchContents ? (
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="absolute inset-s-0.5 top-1/2 inline-flex -translate-y-1/2">
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="relative size-6 p-0 text-muted-foreground hover:text-foreground"
                    aria-label={t('sidebarFilesTree.search.mode.aria')}
                  >
                    <Icon name={contentSearchActive ? 'file-search' : 'search'} className={iconClass} />
                  </Button>
                </DropdownMenuTrigger>
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>{t('sidebarFilesTree.search.mode.aria')}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="start" side="bottom">
            <DropdownMenuRadioGroup
              value={searchMode}
              onValueChange={(value) => onSearchModeChange(value === 'contents' ? 'contents' : 'names')}
            >
              <DropdownMenuRadioItem value="names" closeOnClick className="items-center">
                <Icon name="search" className="size-3.5" />
                {t('sidebarFilesTree.search.mode.names')}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="contents" closeOnClick className="items-center">
                <Icon name="file-search" className="size-3.5" />
                {t('sidebarFilesTree.search.mode.contents')}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Icon name="search" className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground', filled ? 'inset-s-1.5' : 'inset-s-2', iconClass)} />
      )}
      <Input
        ref={searchInputRef}
        inputSize="compact"
        value={searchQuery}
        onChange={(event) => onSearchQueryChange(event.target.value)}
        placeholder={t('settings.common.sidebar.searchPlaceholder')}
        aria-label={contentSearchActive
          ? t('sidebarFilesTree.search.contentsPlaceholder')
          : folderName ? t('sidebarFilesTree.search.placeholderInFolder', { name: folderName }) : t('sidebarFilesTree.search.placeholder')}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={cn(filled && SEARCH_BARE_INPUT_CLASS, 'ps-7 text-ellipsis', contentSearchActive ? 'pe-14' : searchQuery.trim().length > 0 ? 'pe-7' : 'pe-2')}
      />
      {contentSearchActive ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="chip"
              size="xs"
              aria-pressed={regexSearch}
              onClick={() => {
                onToggleRegex();
                searchInputRef.current?.focus();
              }}
              aria-label={t('sidebarFilesTree.search.regexTitle')}
              className="absolute inset-e-1 top-1/2 h-5 min-w-0 -translate-y-1/2 px-1 font-mono typography-micro"
            >
              .*
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>{t(regexSearch ? 'contextTooltips.files.searchPlainText' : 'sidebarFilesTree.search.regexTitle')}</TooltipContent>
        </Tooltip>
      ) : null}
      {searchQuery.trim().length > 0 ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={t('sidebarFilesTree.search.clearAria')}
              className={cn('absolute top-1/2 inline-flex size-4 -translate-y-1/2 items-center justify-center text-muted-foreground transition-colors hover:text-foreground', contentSearchActive ? 'inset-e-8' : 'inset-e-2')}
              onClick={() => {
                onSearchQueryChange('');
                searchInputRef.current?.focus();
              }}
            >
              <Icon name="close" className="size-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>{t('sidebarFilesTree.search.clearAria')}</TooltipContent>
        </Tooltip>
      ) : null}
    </div>
  );
};
