import React from 'react';

import { CODE_FONT_OPTION_MAP, DEFAULT_MONO_FONT, type MonoFontOption } from '@/lib/fontOptions';

export const useMonoFontStack = (monoFont: MonoFontOption): string => React.useMemo(() => {
  const definition = CODE_FONT_OPTION_MAP[monoFont] ?? CODE_FONT_OPTION_MAP[DEFAULT_MONO_FONT];
  if (typeof window === 'undefined') return definition.stack;
  const cssStack = window.getComputedStyle(document.documentElement).getPropertyValue('--font-family-mono')?.trim();
  return cssStack || definition.stack;
}, [monoFont]);
