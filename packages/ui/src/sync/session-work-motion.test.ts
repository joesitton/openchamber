import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';

import { applyGlobalSessionStatusEvents, applyGlobalSessionStatusSnapshot, replaceGlobalSessionStatusById, useGlobalSessionStatusStore } from './global-session-status';
import { sessionWorkMotion, WORK_MOTIONS } from './session-work-motion';

const DIRECTORY = '/repo';
let random: ReturnType<typeof spyOn<Math, 'random'>>;

const next = (index: number) => random.mockReturnValue((index + 0.5) / WORK_MOTIONS.length);
const status = (sessionID: string, type: 'busy' | 'retry' | 'idle') => ({
  type: 'session.status' as const,
  properties: { sessionID, status: type === 'retry' ? { type, attempt: 1, message: 'again', next: 0 } : { type } },
});
const apply = (...events: ReturnType<typeof status>[]) => applyGlobalSessionStatusEvents(DIRECTORY, events);
const motion = (sessionId: string) => sessionWorkMotion(useGlobalSessionStatusStore.getState().activeSessionIds, sessionId);

beforeEach(() => {
  random = spyOn(Math, 'random');
  replaceGlobalSessionStatusById(new Map());
});

afterEach(() => {
  random.mockRestore();
  replaceGlobalSessionStatusById(new Map());
});

test('a session keeps the motion it started with until it stops, whatever else starts or arrives', () => {
  next(3);
  apply(status('a', 'busy'));
  expect(motion('a')).toBe(WORK_MOTIONS[3]);
  next(1);
  apply(status('b', 'busy'));
  apply(status('a', 'retry'));
  apply(status('a', 'busy'));
  applyGlobalSessionStatusSnapshot(DIRECTORY, { a: { type: 'busy' }, b: { type: 'busy' } }, ['a', 'b']);
  expect(motion('a')).toBe(WORK_MOTIONS[3]);
  expect(motion('b')).toBe(WORK_MOTIONS[1]);
});

test('the next run picks again', () => {
  next(3);
  apply(status('a', 'busy'));
  apply(status('a', 'idle'));
  next(4);
  apply(status('a', 'busy'));
  expect(motion('a')).toBe(WORK_MOTIONS[4]);
});

test('every motion can be picked', () => {
  const seen = WORK_MOTIONS.map((_, index) => {
    next(index);
    apply(status(`s${index}`, 'busy'));
    return motion(`s${index}`);
  });
  expect(seen).toEqual([...WORK_MOTIONS]);
});

test('a session no live channel reports as running has no pick of its own', () => {
  next(4);
  apply(status('a', 'busy'));
  expect(motion('unknown')).toBe('sweep');
  apply(status('a', 'idle'));
  expect(motion('a')).toBe('sweep');
});
