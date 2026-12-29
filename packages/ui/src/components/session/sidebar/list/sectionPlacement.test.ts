import { expect, test } from 'bun:test';
import { CHATS_PLACE } from '@/lib/sidebarSections';
import type { ProjectSection } from '../projects/sessionProjectRender';
import type { SessionGroup } from '../types';
import { remoteSessionsInPlace } from './sectionPlacement';

const group = (directory: string, overrides: Partial<SessionGroup> = {}): SessionGroup => ({
  id: directory, label: directory, branch: null, description: null, isMain: true, worktree: null, directory, folderScopeKey: directory, sessions: [], ...overrides,
});
const section = (id: string, groups: SessionGroup[]): ProjectSection => ({ project: { id, normalizedPath: `/${id}` }, groups });
const pins = (id: string) => new Map([[id, { id, title: id, machineName: 'Laptop', serverId: 'server-laptop', pin: { at: 1, list: null } }]]);

test('a picked place keeps only its own sessions from other computers', () => {
  const remote = new Map([['/app', pins('in-app')], ['/app-checkout', pins('in-checkout')], ['/site', pins('in-site')]]);
  const sections = [
    section('app', [group('/app', { folderScopes: [{ scopeKey: '/app', directory: '/app' }, { scopeKey: '/app-checkout', directory: '/app-checkout' }] })]),
    section('site', [group('/site')]),
  ];
  const scopes = (place: string | null) => [...(remoteSessionsInPlace(remote, place, sections)?.keys() ?? [])];
  expect(scopes('app')).toEqual(['/app', '/app-checkout']);
  expect(scopes('site')).toEqual(['/site']);
  expect(scopes(CHATS_PLACE)).toEqual([]);
  expect(scopes(null)).toEqual(['/app', '/app-checkout', '/site']);
});
