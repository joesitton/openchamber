import { expect, test } from 'bun:test';
import { CLIPS } from '../model/clips';
import { clipFor, frameAt, planChange } from './clipPlan';

test('a pet turns to its work before it starts', () => {
  expect(planChange('stand', 'edit')).toEqual([{ clip: 'turnEdit', backwards: false }, { clip: 'edit', backwards: false }]);
});

test('a pet turns back with what it holds before anything else', () => {
  expect(planChange('read', 'needs')).toEqual([{ clip: 'turnRead', backwards: true }, { clip: 'needs', backwards: false }]);
  expect(planChange('term', 'failed')).toEqual([{ clip: 'turnTerm', backwards: true }, { clip: 'failed', backwards: false }]);
});

test('between two kinds of work, or two poses facing forward, it does not turn', () => {
  expect(planChange('read', 'edit')).toEqual([{ clip: 'edit', backwards: false }]);
  expect(planChange('stand', 'needs')).toEqual([{ clip: 'needs', backwards: false }]);
});

test('a pet turns to its laptop before it throws it, unless it is turned already, and faces forward afterwards', () => {
  expect(planChange('stand', 'toss')).toEqual([{ clip: 'turnTerm', backwards: false }, { clip: 'toss', backwards: false }]);
  expect(planChange('term', 'kick')).toEqual([{ clip: 'kick', backwards: false }]);
  expect(planChange('kick', 'read')).toEqual([{ clip: 'turnRead', backwards: false }, { clip: 'read', backwards: false }]);
  expect(planChange('toss', 'stand')).toEqual([{ clip: 'stand', backwards: false }]);
});

test('a pet shown for the first time starts in its pose without turning', () => {
  expect(planChange(null, 'edit')).toEqual([{ clip: 'edit', backwards: false }]);
});

test('one helper or more changes the picture, and more than two still show two', () => {
  expect(clipFor('kids', 0)).toBe('helpers1');
  expect(clipFor('kids', 1)).toBe('helpers1');
  expect(clipFor('kids', 5)).toBe('helpers2');
});

test('a lifted pet dangles, unless it holds something, asks for the user or has failed', () => {
  expect((['think', 'idle', 'queued', 'done'] as const).map((state) => clipFor(state, 0, true))).toEqual(['held', 'held', 'held', 'held']);
  expect((['edit', 'needs', 'blocked', 'failed'] as const).map((state) => clipFor(state, 0, true))).toEqual(['edit', 'needs', 'stop', 'failed']);
});

test('a loop starts over and a single run stays on its last frame', () => {
  const { frames, seconds } = CLIPS.stand;
  expect(frameAt({ clip: 'stand', backwards: false }, 0)).toEqual({ index: 0, isOver: false });
  expect(frameAt({ clip: 'stand', backwards: false }, seconds * 1000 + 1)).toEqual({ index: 0, isOver: false });
  expect(frameAt({ clip: 'stand', backwards: false }, seconds * 1000 - 1).index).toBe(frames - 1);
  expect(frameAt({ clip: 'done', backwards: false }, 60_000)).toEqual({ index: CLIPS.done.frames - 1, isOver: true });
});

test('a turn back plays the same frames in reverse', () => {
  const last = CLIPS.turnRead.frames - 1;
  expect(frameAt({ clip: 'turnRead', backwards: true }, 0)).toEqual({ index: last, isOver: false });
  expect(frameAt({ clip: 'turnRead', backwards: true }, 60_000)).toEqual({ index: 0, isOver: true });
});
