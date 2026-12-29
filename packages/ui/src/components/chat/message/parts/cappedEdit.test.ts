import { expect, test } from 'bun:test';

import type { Metadata } from '@/lib/opencode/model';
import { capEditMetadata, capText, wholeEntryOf } from './cappedEdit';
import { getDiffPatchEntries, getToolFallbackDiff } from './toolDiffUtils';

const patchOf = (file: string, before: string[], added: number, start = 1) => [
    `--- ${file}`, `+++ ${file}`,
    `@@ -${start},${before.length} +${start},${before.length + added} @@`,
    ...before.map((line) => ` ${line}`),
    ...Array.from({ length: added }, (_, index) => `+added ${index}`),
].join('\n');

const entriesOf = (metadata: Record<string, unknown>) => getDiffPatchEntries(metadata, getToolFallbackDiff(metadata), (path) => path);
const bodyLines = (patch: string) => patch.split('\n').filter((line) => /^[ +-](?!-- |\+\+ )/.test(line));

test('an edit within the limit is left alone', () => {
    expect(capEditMetadata({ files: [{ file: 'a.ts', patch: patchOf('a.ts', ['one', 'two'], 18) }] }, 20)).toBeNull();
    expect(capEditMetadata({ files: [{ file: 'a.ts', additions: 3 }] }, 20)).toBeNull();
    expect(capEditMetadata(undefined, 20)).toBeNull();
});

test('a long edit keeps its first lines as a patch that still renders as a diff', () => {
    const capped = capEditMetadata({ files: [{ file: 'a.ts', patch: patchOf('a.ts', ['one', 'two'], 1800, 40) }] }, 20)!;
    expect(capped.totalLines).toBe(1802);
    const [entry] = entriesOf(capped.metadata);
    expect(entry.renderMode).toBe('diff');
    expect(entry.patch).toContain('@@ -40,2 +40,20 @@');
    expect(bodyLines(entry.patch)).toHaveLength(20);
});

test('an edit too long for the rich preview is still drawn as a diff once capped', () => {
    const metadata = { diff: patchOf('a.ts', [], 5000) };
    expect(entriesOf(metadata)[0].renderMode).toBe('text');
    expect(entriesOf(capEditMetadata(metadata, 20)!.metadata)[0].renderMode).toBe('diff');
});

test('the first change shows even after a long run of unchanged lines', () => {
    const before = Array.from({ length: 50 }, (_, index) => `line ${index}`);
    const capped = capEditMetadata({ files: [{ file: 'a.ts', patch: patchOf('a.ts', before, 5) }] }, 20)!;
    const [entry] = entriesOf(capped.metadata);
    expect(entry.patch).toContain('@@ -48,3 +48,8 @@');
    expect(entry.patch).toContain('+added 4');
});

test('one call that changes many files shares one limit', () => {
    const files = Array.from({ length: 50 }, (_, index) => ({ file: `f${index}.ts`, patch: patchOf(`f${index}.ts`, [], 8) }));
    const capped = capEditMetadata({ files }, 20)!;
    expect(capped.totalLines).toBe(400);
    const entries = entriesOf(capped.metadata);
    expect(entries.map(({ filePath }) => filePath)).toEqual(['f0.ts', 'f1.ts', 'f2.ts']);
    expect(entries.map(({ patch }) => bodyLines(patch).length)).toEqual([8, 8, 4]);
});

test('a cut entry finds its whole patch, also when the whole is too long to parse', () => {
    const long = patchOf('src/a.ts', [], 2500);
    const other = patchOf('src/b.ts', [], 2500);
    const reported: Metadata[] = [{ files: [{ file: 'src/a.ts', patch: long }] }, { diff: long }];
    for (const metadata of reported) {
        const [cut] = entriesOf(capEditMetadata(metadata, 20)!.metadata);
        expect(wholeEntryOf(cut, entriesOf(metadata)).patch).toBe(long);
    }
    const two = { files: [{ file: 'src/b.ts', patch: other }, { file: 'src/a.ts', patch: long }] };
    const [cut] = entriesOf(capEditMetadata(two, 20)!.metadata);
    expect(wholeEntryOf(cut, entriesOf(two)).patch).toBe(other);
});

test('a cut entry of a diff over several files finds the one with its name', () => {
    const metadata = { diff: `${patchOf('src/a.ts', [], 5)}\n${patchOf('src/b.ts', [], 40)}` };
    const cut = entriesOf(capEditMetadata(metadata, 20)!.metadata);
    expect(cut).toHaveLength(2);
    expect(bodyLines(wholeEntryOf(cut[1], entriesOf(metadata)).patch)).toHaveLength(40);
});

test('text keeps its first lines and says how many there were', () => {
    expect(capText('a\nb', 2)).toBeNull();
    expect(capText('a\nb\nc', 2)).toEqual({ text: 'a\nb', totalLines: 3 });
});
