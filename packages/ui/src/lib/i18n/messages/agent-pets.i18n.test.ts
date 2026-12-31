import { describe, expect, test } from 'bun:test';

import { agentPetsI18n } from './agent-pets.i18n';

const locales = ['en', 'de', 'fr', 'nl', 'es', 'ja', 'pt-BR', 'uk', 'ko', 'pl', 'zh-CN', 'zh-TW', 'tr', 'ar', 'he', 'it', 'gl'] as const;
// Dutch uses the English word for tokens, and Spanish spells color the same. Some animals and plants have one name across languages.
const SHARED_WITH_ENGLISH = new Set([
  'nl chat.pets.tokens', 'es chat.pets.color', 'es chat.pets.colorNumber',
  ...['de', 'fr', 'nl'].flatMap((locale) => ['axolotl', 'alligator', 'monstera'].map((kind) => `${locale} chat.pets.kind.${kind}`)),
  ...['pl', 'it'].map((locale) => `${locale} chat.pets.kind.monstera`),
  ...['fr', 'nl', 'it'].map((locale) => `${locale} chat.pets.kind.cactus`),
  ...['de', 'nl', 'pt-BR', 'pl', 'tr', 'it', 'gl'].map((locale) => `${locale} chat.pets.kind.bonsai`),
]);

describe('agent pet translations', () => {
  test('every locale has every key, translated and with its placeholders', () => {
    const english = Object.entries(agentPetsI18n.en);
    for (const locale of locales) {
      const dictionary = new Map<string, string>(Object.entries(agentPetsI18n[locale]));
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
