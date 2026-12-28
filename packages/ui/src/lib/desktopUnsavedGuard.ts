import { hasDesktopInvoke, invokeDesktop } from '@/lib/desktop';

type GuardOwner = 'guest-page' | 'neovim';

const titles = new Map<GuardOwner, string>();
let lastTitle: string | null = null;

export const setDesktopUnsavedGuard = (owner: GuardOwner, title: string | null): void => {
  if (title === null) titles.delete(owner);
  else titles.set(owner, title);
  const combined = titles.size > 0 ? [...titles.values()].join(', ') : null;
  if (combined === lastTitle) return;
  lastTitle = combined;
  if (!hasDesktopInvoke()) return;
  void invokeDesktop('desktop_set_unsaved_page_guard', combined === null ? { dirty: false } : { dirty: true, title: combined }).catch(() => undefined);
};
