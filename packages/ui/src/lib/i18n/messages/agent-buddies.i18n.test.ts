import { describe, expect, test } from 'bun:test';

import { agentBuddiesI18n } from './agent-buddies.i18n';

const locales = ['en', 'de', 'fr', 'nl', 'es', 'ja', 'pt-BR', 'uk', 'ko', 'pl', 'zh-CN', 'zh-TW', 'tr', 'ar', 'he', 'it', 'gl'] as const;
// Dutch uses the English word for tokens, and Spanish spells color the same.
const SHARED_WITH_ENGLISH = new Set(['nl chat.buddies.tokens', 'es chat.buddies.color', 'es chat.buddies.colorNumber']);

describe('agent buddy translations', () => {
  test('every locale has every key, translated and with its placeholders', () => {
    const english = Object.entries(agentBuddiesI18n.en);
    for (const locale of locales) {
      const dictionary = new Map<string, string>(Object.entries(agentBuddiesI18n[locale]));
      expect([...dictionary.keys()].sort()).toEqual(english.map(([key]) => key).sort());
      for (const [key, englishText] of english) {
        const text = dictionary.get(key) ?? '';
        expect(text.trim()).toBeTruthy();
        if (locale !== 'en' && !SHARED_WITH_ENGLISH.has(`${locale} ${key}`)) {
          expect(`${locale} ${key}: ${text}`).not.toBe(`${locale} ${key}: ${englishText}`);
        }
        for (const placeholder of englishText.match(/\{\w+\}/g) ?? []) expect(`${locale} ${key}: ${text}`).toContain(placeholder);
      }
    }
  });
});
