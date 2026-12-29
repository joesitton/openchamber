import { expect, test } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '@/lib/i18n';
import { buildLinkedIssue, withLinkedIssue } from '@/lib/linkedIssues';
import type { Session } from '@/lib/opencode/model';
import { SessionRowPrBadge } from './SessionRowPrBadge';
import { useSessionRefLines } from './useSessionRefLines';

const link = (kind: 'pull' | 'issue', number: number) => buildLinkedIssue({
  url: `https://github.com/acme/app/${kind === 'pull' ? 'pull' : 'issues'}/${number}`, number, title: `Item ${number}`, kind, linkedAt: number,
});

const sessionWith = (links: ReadonlyArray<ReturnType<typeof link>>): Session => ({
  id: 'session', projectID: 'project', directory: '/work/app', title: 'Work', cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: 1, updated: 1 },
  metadata: links.reduce((metadata, entry) => withLinkedIssue(metadata, entry, true), {}),
});

const Badge: React.FC<{ session: Session; oneLine: boolean }> = ({ session, oneLine }) => {
  const lines = useSessionRefLines(session, null, false);
  return lines[0] ? <SessionRowPrBadge primaryRef={lines[0]} refLines={lines} isOneLineTimelineRow={oneLine} trackerDirectory={null} /> : null;
};

const render = (links: ReadonlyArray<ReturnType<typeof link>>, oneLine = false) => {
  const markup = renderToStaticMarkup(<I18nProvider><Badge session={sessionWith(links)} oneLine={oneLine} /></I18nProvider>);
  return { text: markup.replace(/<[^>]*>/g, ''), label: /aria-label="([^"]*)"/.exec(markup)?.[1] };
};

test('a detailed row counts the linked items it does not print, issues beside a PR included', () => {
  expect(render([link('issue', 7), link('pull', 12), link('pull', 13)])).toEqual({ text: '#12+2', label: '#12, #13, #7' });
  expect(render([link('pull', 12)]).text).toBe('#12');
  expect(render([link('issue', 7), link('issue', 8)]).text).toBe('#7+1');
  expect(render([link('pull', 12), link('pull', 13)], true).text).toBe('');
});
