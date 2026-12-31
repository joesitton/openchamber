import { describe, expect, test } from 'bun:test';
import type { ProjectEntry } from '@/lib/api/types';
import { createSidebarProjectsReader } from './sidebarProjects';

const entries: ProjectEntry[] = [
  { id: 'a', path: '/work/a', label: 'a', color: 'keyword', iconImage: { mime: 'image/png', updatedAt: 1, source: 'custom' } },
  { id: 'b', path: '/work/b/', label: 'b' },
];

describe('createSidebarProjectsReader', () => {
  test('folding a project keeps the list, so no section is rebuilt', () => {
    const read = createSidebarProjectsReader();
    const open = read(entries);
    const folded = entries.map((project) => (project.id === 'a' ? { ...project, sidebarCollapsed: true } : project));
    expect(read(folded)).toBe(open);
    expect(read(entries)).toBe(open);
  });

  test('a changed project is replaced and the others keep their record', () => {
    const read = createSidebarProjectsReader();
    const before = read(entries);
    const after = read([{ ...entries[0], label: 'renamed' }, entries[1]]);
    expect(after).not.toBe(before);
    expect(after[0].label).toBe('renamed');
    expect(after[1]).toBe(before[1]);
  });

  test('a new order, an added and a removed project give a new list', () => {
    const read = createSidebarProjectsReader();
    const before = read(entries);
    const swapped = read([entries[1], entries[0]]);
    expect(swapped.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(swapped).not.toBe(before);
    expect(read([entries[0]]).map(({ id }) => id)).toEqual(['a']);
    expect(read(entries).map(({ normalizedPath }) => normalizedPath)).toEqual(['/work/a', '/work/b']);
  });

  test('a project without a usable path is left out', () => {
    expect(createSidebarProjectsReader()([{ id: 'x', path: '' }])).toEqual([]);
  });
});
