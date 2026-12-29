import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { act } from 'react';
import type { ToolPart } from '@/lib/opencode/model';
import { afterDelay } from '@/lib/timing/afterDelay';
import { installDom } from '../testing/dom';

const dom = installDom();
const { ParityHarness } = await import('../testing/parity');
const { createExpandableToolRow } = await import('./index');
const { readExpandedToolsCache } = await import('../../../message/expandedToolsCache');
afterAll(() => dom.restore());

type Row = ReturnType<typeof createExpandableToolRow>;

let count = 0;
let messageID = '';
let harness: InstanceType<typeof ParityHarness>;
let rows: Row[] = [];

beforeEach(async () => {
    messageID = `open-edit-${count += 1}`;
    harness = new ParityHarness();
    await harness.render();
});
afterEach(async () => {
    await harness.commit(() => { for (const row of rows) row.dispose(); });
    rows = [];
    await harness.dispose();
});

const patch = ['--- src/a.ts', '+++ src/a.ts', '@@ -0,0 +1,30 @@', ...Array.from({ length: 30 }, (_, index) => `+line ${index}`)].join('\n');
const base = { type: 'tool' as const, id: 'call', callID: 'call', sessionID: 'parity-session' };
const running = (): ToolPart => ({ ...base, messageID, tool: 'edit', state: { status: 'running', input: { path: 'src/a.ts' }, time: { start: 1 } } });
const completed = (tool = 'edit'): ToolPart => ({
    ...base, messageID, tool,
    state: { status: 'completed', input: { path: 'src/a.ts' }, output: 'Done', metadata: { files: [{ file: 'src/a.ts', patch, additions: 30, deletions: 0 }] }, time: { start: 1, end: 2 } },
});

const settle = () => act(async () => { await new Promise<void>((resolve) => { afterDelay(60, resolve); }); });
const create = async (part: ToolPart, openEdits: boolean) => {
    const row = createExpandableToolRow({ part, animateTailText: false, openEdits }, harness.context());
    rows.push(row);
    await harness.commit(() => harness.native.replaceChildren(row.element));
    await settle();
    return row;
};
const update = async (row: Row, part: ToolPart, openEdits: boolean) => {
    await harness.commit(() => row.update({ part, animateTailText: false, openEdits }, harness.context()));
    await settle();
};
const isOpen = (row: Row) => row.element.lastElementChild?.getAttribute('aria-hidden') === 'false';
const press = async (row: Row) => {
    await act(async () => row.element.querySelector<HTMLElement>('[role="button"]')!.click());
    await settle();
};
const showAll = (row: Row) => [...row.element.querySelectorAll('button')].find((button) => button.textContent === 'Show all 30 lines');

test('an edit opens once it finishes, and only where edits open by themselves', async () => {
    const watched = await create(running(), true);
    expect(isOpen(watched)).toBe(false);
    await update(watched, completed(), true);
    expect(isOpen(watched)).toBe(true);
    expect(showAll(watched)).toBeDefined();

    expect(isOpen(await create(completed(), false))).toBe(false);
    expect(isOpen(await create(completed('shell'), true))).toBe(false);
});

test('an edit the reader closed stays closed when its row is built again', async () => {
    const row = await create(completed(), true);
    await press(row);
    expect(isOpen(row)).toBe(false);
    await update(row, completed(), true);
    expect(isOpen(row)).toBe(false);

    const rebuilt = await create(completed(), true);
    expect(isOpen(rebuilt)).toBe(false);
    await press(rebuilt);
    expect(isOpen(rebuilt)).toBe(true);
    expect(showAll(rebuilt)).toBeUndefined();
});

test('an edit closed while it still ran stays closed when it finishes', async () => {
    const row = await create(running(), true);
    await press(row);
    expect(isOpen(row)).toBe(true);
    await press(row);
    await update(row, completed(), true);
    expect(isOpen(row)).toBe(false);
});

test('an edit opened while it still ran shows whole when it finishes', async () => {
    const row = await create(running(), true);
    await press(row);
    await update(row, completed(), true);
    expect(isOpen(row)).toBe(true);
    expect(showAll(row)).toBeUndefined();
});

test('errors of a file past the limit show while the patch is cut', async () => {
    const deleted = ['--- src/old.ts', '+++ /dev/null', '@@ -1,30 +0,0 @@', ...Array.from({ length: 30 }, (_, index) => `-line ${index}`)].join('\n');
    const changed = ['--- src/b.ts', '+++ src/b.ts', '@@ -1,1 +1,1 @@', '-a', '+b'].join('\n');
    const row = await create({
        ...base, messageID, tool: 'patch',
        state: {
            status: 'completed', input: {}, output: 'Done', time: { start: 1, end: 2 },
            metadata: {
                files: [{ file: 'src/old.ts', patch: deleted, status: 'deleted' }, { file: 'src/b.ts', patch: changed }],
                diagnostics: { 'src/b.ts': [{ message: 'Type mismatch in b', severity: 1, range: { start: { line: 0, character: 0 } } }] },
            },
        },
    }, true);
    expect(isOpen(row)).toBe(true);
    expect(row.element.textContent).toContain('Show all 32 lines');
    expect(row.element.textContent).toContain('Type mismatch in b');
});

test('Show all lifts the limit, also when the row is built again', async () => {
    const row = await create(completed(), true);
    await act(async () => showAll(row)!.click());
    await settle();
    expect(isOpen(row)).toBe(true);
    expect(showAll(row)).toBeUndefined();
    expect(showAll(await create(completed(), true))).toBeUndefined();
});

test('an edit opened by hand shows whole and is remembered as before', async () => {
    const row = await create(completed(), false);
    await press(row);
    expect(isOpen(row)).toBe(true);
    expect(showAll(row)).toBeUndefined();
    expect(readExpandedToolsCache(messageID).has('call')).toBe(true);
});

test('turning the switch off closes what it opened', async () => {
    const row = await create(completed(), true);
    await update(row, completed(), false);
    expect(isOpen(row)).toBe(false);
    expect(readExpandedToolsCache(messageID).has('call')).toBe(false);
});
