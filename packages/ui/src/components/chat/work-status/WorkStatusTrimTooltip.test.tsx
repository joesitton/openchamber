import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '@/lib/i18n';
import type { MagicContextTrim } from '@/lib/magicContext';
import type { ContextRequest } from '@/lib/opencode/session-context-report';
import { WorkStatusTrimTooltip } from './WorkStatusTrimTooltip';

const NOON = new Date(2026, 11, 30, 12).getTime();
const HOUR = 3_600_000;
const idAt = (hoursAgo: number): string => (
  `msg_${((BigInt(NOON - hoursAgo * HOUR) * BigInt(0x1000)) % (BigInt(1) << BigInt(48))).toString(16).padStart(12, '0')}abc`
);
const request = (hoursAgo: number, promptTokens: number): ContextRequest => (
  { id: idAt(hoursAgo), promptTokens, addedTokens: 0, cacheReadTokens: 0, category: 'chat' }
);
const trim = (hoursAgo: number): MagicContextTrim => ({ messageId: idAt(hoursAgo), summaries: [] });
const textOf = (props: Partial<React.ComponentProps<typeof WorkStatusTrimTooltip>>) => renderToStaticMarkup(
  <I18nProvider><WorkStatusTrimTooltip limit={100_000} used={40_000} trims={[]} report={null} {...props} /></I18nProvider>,
);

let clock: ReturnType<typeof spyOn<typeof Date, 'now'>>;
beforeEach(() => { clock = spyOn(Date, 'now').mockReturnValue(NOON); });
afterEach(() => { clock.mockRestore(); });

test('names the trim point and what is left, or only the trim point once a trim is due', () => {
  expect(textOf({})).toContain('Magic Context trims at 100K · 60K to go<');
  expect(textOf({ used: 120_000 })).toContain('Magic Context trims at 100K<');
  expect(textOf({})).not.toContain('Last trim');
});

test("counts the trims the Context panel's chart shows, not one the chat outgrew at once", () => {
  const text = textOf({
    trims: [trim(4), trim(1)],
    report: { allRequests: true, requests: [request(5, 300), request(4, 100), request(2, 200), request(1, 210)] },
  });
  expect(text).toContain('Last trim: 8:00');
  expect(text).toContain(' · Today: 1<');
});

test('leaves out the count when the start of the day is missing or the last trim was earlier', () => {
  const partial = textOf({ trims: [trim(1)], report: { allRequests: false, requests: [request(2, 300), request(1, 100)] } });
  expect(partial).toContain('Last trim: 11:00');
  expect(partial).not.toContain('Today');
  const earlier = textOf({ trims: [trim(29)], report: { allRequests: true, requests: [request(30, 300), request(29, 100)] } });
  expect(earlier).toContain('Last trim: Dec 29');
  expect(earlier).not.toContain('Today');
});
