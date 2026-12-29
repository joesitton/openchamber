import type { Metadata } from '@/lib/opencode/model';
import { readDiffLines } from './diffLines';
import { getPatchText, getToolFallbackDiff, isRecord, type DiffPatchEntry } from './toolDiffUtils';

export const OPEN_EDIT_MAX_LINES = 20;

const LEADING_CONTEXT_LINES = 3;
const HUNK_START = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/;

type Budget = { left: number; total: number };
type Hunk = { header: string; lines: string[] };

const cutHunk = ({ header, lines }: Hunk, budget: Budget): string[] => {
    const firstChange = lines.findIndex((line) => line.startsWith('+') || line.startsWith('-'));
    const skipped = lines.length > budget.left ? Math.max(0, firstChange - LEADING_CONTEXT_LINES) : 0;
    const kept = lines.slice(skipped, skipped + budget.left);
    budget.left -= kept.length;
    const start = HUNK_START.exec(header);
    if (!start) return [header, ...kept];
    const count = (other: string) => kept.filter((line) => !line.startsWith(other) && !line.startsWith('\\')).length;
    return [`@@ -${Number(start[1]) + skipped},${count('+')} +${Number(start[2]) + skipped},${count('-')} @@${start[3]}`, ...kept];
};

const cutPatch = (patch: string, budget: Budget): string => {
    const kept: string[] = [];
    let fileHeader: string[] = [];
    let hunk: Hunk | null = null;
    const closeHunk = () => {
        if (!hunk) return;
        budget.total += hunk.lines.length;
        if (budget.left > 0) kept.push(...fileHeader, ...cutHunk(hunk, budget));
        fileHeader = [];
        hunk = null;
    };
    for (const { kind, line } of readDiffLines(patch.replace(/\r\n?/g, '\n').trimEnd())) {
        if (kind === 'hunk') {
            closeHunk();
            hunk = { header: line, lines: [] };
        } else if (kind === 'file' || !hunk) {
            closeHunk();
            fileHeader.push(line);
        } else {
            hunk.lines.push(line);
        }
    }
    closeHunk();
    if (fileHeader.length > 0 && kept.length === 0 && budget.left > 0) {
        budget.total += fileHeader.length;
        kept.push(...fileHeader.slice(0, budget.left));
        budget.left -= kept.length;
    }
    return kept.join('\n');
};

export const capEditMetadata = (metadata: Metadata | undefined, maxLines: number): { metadata: Metadata; totalLines: number } | null => {
    if (!metadata) return null;
    const budget: Budget = { left: maxLines, total: 0 };
    const files = (Array.isArray(metadata.files) ? metadata.files : []).flatMap((file) => {
        if (!isRecord(file)) return [];
        const patch = getPatchText(file.patch) ?? getPatchText(file.diff);
        const cut = patch ? cutPatch(patch, budget) : '';
        return cut ? [{ ...file, patch: cut }] : [];
    });
    if (files.length > 0) return budget.total > maxLines ? { metadata: { ...metadata, files }, totalLines: budget.total } : null;
    const fallback = getToolFallbackDiff(metadata);
    if (!fallback) return null;
    const patch = cutPatch(fallback, budget);
    return budget.total > maxLines ? { metadata: { ...metadata, patch }, totalLines: budget.total } : null;
};

export const wholeEntryOf = (cut: DiffPatchEntry, whole: readonly DiffPatchEntry[]): DiffPatchEntry => {
    const ofFile = whole.filter((entry) => entry.filePath === cut.filePath);
    return ofFile.find((entry) => entry.title === cut.title) ?? (ofFile.length === 1 ? ofFile[0] : cut);
};

export const capText = (text: string, maxLines: number): { text: string; totalLines: number } | null => {
    const lines = text.split('\n');
    return lines.length > maxLines ? { text: lines.slice(0, maxLines).join('\n'), totalLines: lines.length } : null;
};
