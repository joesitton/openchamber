import { expect, test } from 'bun:test';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import type { AssistantFinish, Metadata, Part, ToolInput } from '@/lib/opencode/model';
import { buildHomeActivity, countEditedFiles, readHomeHistory } from './homeActivity';
import type { HomeEntry } from './homeSections';

const MIN = 60_000;
const user = (at: number, value: string, metadata?: Metadata): ChatMessageEntry => ({
  // SAFETY: Home reads only the role, the time and the metadata of a user's message.
  info: { id: `msg_${at}`, sessionID: 'ses', role: 'user', time: { created: at }, metadata, agent: 'build', model: { providerID: 'fake', modelID: 'demo' } } as ChatMessageEntry['info'],
  parts: [{ id: `text_${at}`, sessionID: 'ses', messageID: `msg_${at}`, type: 'text', text: value }],
});
const agent = (at: number, finish: AssistantFinish, parts: Part[], completed: number | undefined = at + 1): ChatMessageEntry => ({
  info: { id: `msg_${at}`, sessionID: 'ses', role: 'assistant', time: { created: at, completed }, finish, agent: 'build', providerID: 'fake', modelID: 'demo' },
  parts,
});
const text = (at: number, value: string): Part => ({ id: `text_${at}`, sessionID: 'ses', messageID: `msg_${at}`, type: 'text', text: value });
const call = (at: number, tool: string, input: ToolInput, metadata: Metadata = {}): Part => ({
  id: `part_${at}`, callID: `call_${at}`, sessionID: 'ses', messageID: `msg_${at}`, type: 'tool', tool,
  state: { status: 'completed', input, output: '', time: { start: at, end: at + 1 }, metadata },
});
const edit = (at: number, path: string) => call(at, 'edit', { path }, { files: [{ file: path, additions: 1, deletions: 0 }] });
type HomeLook = HomeEntry['state']['look'];
const entryOf = (look: HomeLook): HomeEntry => ({
  session: { id: 'ses', title: 'Login', projectID: 'p', directory: '/repo', cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, time: { created: 1, updated: 9 * MIN } },
  state: { look, request: null, activity: null, unread: false }, pull: null,
});
const kinds = (look: HomeLook, history: ReturnType<typeof readHomeHistory>) => (
  buildHomeActivity([entryOf(look)], new Map([['ses', history]]), () => 'Which one?').map(({ kind, text: shown }) => `${kind}: ${shown}`)
);

const twoTurns = readHomeHistory([
  agent(6 * MIN, 'stop', [text(6 * MIN, 'It is fixed.')]),
  user(5 * MIN, 'Fix it then'),
  agent(3 * MIN, 'stop', [text(3 * MIN, 'I found the loop.')]),
  user(MIN, 'Find the login loop'),
], true);

test('each turn tells what was asked and how it finished, newest first', () => {
  expect(kinds('stopped', twoTurns)).toEqual(['finished: It is fixed.', 'you: Fix it then', 'finished: I found the loop.', 'you: Find the login loop']);
  expect(twoTurns.events.find(({ kind }) => kind === 'finished')?.took).toBe(2 * MIN + 1);
});

test('a turn that still runs has not finished, and one that broke has failed', () => {
  expect(kinds('running', twoTurns)[0]).toBe('you: Fix it then');
  expect(kinds('failed', twoTurns)[0]).toBe('failed: It is fixed.');
});

test('a message sent while the agent works does not finish the turn before it', () => {
  const history = readHomeHistory([agent(4, 'stop', [text(4, 'Done.')]), user(3, 'Also the docs'), agent(2, 'tool-calls', [edit(2, '/repo/a.ts')]), user(1, 'Fix the page')], true);
  expect(kinds('stopped', history)).toEqual(['finished: Done.', 'you: Also the docs', 'you: Fix the page']);
});

test('questions, commits and messages of another session have their own lines, and a commit shows no command', () => {
  const history = readHomeHistory([
    agent(4, 'tool-calls', [call(4, 'shell', { command: 'git add . && git commit -m "secret"', description: 'Save the fix' })]),
    agent(3, 'tool-calls', [call(3, 'question', { questions: [{ question: 'Which database?' }] })]),
    user(2, 'Do the next part', { openchamber: { promptedBy: { sessionID: 'ses_lead' } } }),
  ], true);
  expect(kinds('asks', history)).toEqual(['asks: Which one?', 'committed: Save the fix', 'asked: Which database?', 'agent: Do the next part']);
});

test('the file count covers the last hour once per file, and says when there may be more', () => {
  const now = 200 * MIN;
  const entries = [agent(190 * MIN, 'tool-calls', [edit(190 * MIN, '/repo/a.ts')]), agent(180 * MIN, 'tool-calls', [edit(180 * MIN, '/repo/a.ts'), edit(181 * MIN, '/repo/b.ts')])];
  const older = agent(100 * MIN, 'tool-calls', [edit(100 * MIN, '/repo/old.ts')]);
  expect(countEditedFiles([readHomeHistory([...entries, older], false)], now)).toEqual({ count: 2, atLeast: false });
  expect(countEditedFiles([readHomeHistory(entries, false)], now)).toEqual({ count: 2, atLeast: true });
  expect(countEditedFiles([readHomeHistory(entries, true)], now)).toEqual({ count: 2, atLeast: false });
});
