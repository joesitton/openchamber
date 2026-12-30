import { expect, test } from 'bun:test';
import { HOME_CHAT_VIEW, useHomeViewStore } from './useHomeViewStore';

const load = (saved: string) => {
  const merge = useHomeViewStore.persist.getOptions().merge;
  if (!merge) throw new Error('The store loads saved choices without checking them');
  return merge(JSON.parse(saved), useHomeViewStore.getInitialState());
};

test('damaged choices fall back one by one, and the sound ones stay', () => {
  const damaged = { ...HOME_CHAT_VIEW, expandAllSteps: true, openEditsWhileWorking: 'sometimes' };
  const { level, recentHours, chatViews } = load(JSON.stringify({ level: 'cards', recentHours: 5, chatViews: { ses_a: damaged, ses_b: null } }));
  expect(level).toBe('cards');
  expect(recentHours).toBe(2);
  expect(chatViews).toEqual({ ses_a: { ...HOME_CHAT_VIEW, expandAllSteps: true }, ses_b: HOME_CHAT_VIEW });
});

test('an option missing from an older save takes its default', () => {
  expect(load('{"level":"overview","recentHours":8,"chatViews":{"ses_a":{"expandAllSteps":true}}}').chatViews)
    .toEqual({ ses_a: { ...HOME_CHAT_VIEW, expandAllSteps: true } });
});

test('nothing usable saved gives the defaults', () => {
  for (const saved of ['null', '"broken"', '{"chatViews":null}']) {
    const { level, recentHours, chatViews } = load(saved);
    expect({ level, recentHours, chatViews }).toEqual({ level: 'overview', recentHours: 2, chatViews: {} });
  }
});
