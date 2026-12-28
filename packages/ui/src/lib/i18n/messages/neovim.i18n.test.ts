import { describe, expect, test } from 'bun:test';

import { neovimI18n } from './neovim.i18n';

const locales = ['en', 'de', 'fr', 'nl', 'es', 'ja', 'pt-BR', 'uk', 'ko', 'pl', 'zh-CN', 'zh-TW', 'tr', 'ar', 'he', 'it', 'gl'] as const;
const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

describe('Neovim translations', () => {
  test('provides every key in every supported locale, translated, with its placeholders', () => {
    const english: Record<string, string> = neovimI18n.en;
    const keys = Object.keys(english);
    for (const locale of locales) {
      const dictionary: Record<string, string> = neovimI18n[locale];
      expect(Object.keys(dictionary).sort()).toEqual([...keys].sort());
      for (const key of keys) {
        expect(dictionary[key]).toBeTruthy();
        expect(placeholders(dictionary[key])).toEqual(placeholders(english[key]));
        if (locale !== 'en') expect(dictionary[key]).not.toBe(english[key]);
      }
    }
  });
});
