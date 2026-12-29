import { afterAll, expect, test } from 'bun:test';
import React, { act } from 'react';
import { Window } from 'happy-dom';

const browser = new Window({ url: 'http://localhost' });
const descriptors = new Map<string, PropertyDescriptor | undefined>();
for (const [key, value] of Object.entries({ window: browser, document: browser.document, IS_REACT_ACT_ENVIRONMENT: true })) {
  descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, key, { value, configurable: true });
}
const { createRoot } = await import('react-dom/client');
const { useShownCounts } = await import('./useShownCounts');

afterAll(async () => {
  await browser.happyDOM.close();
  for (const [key, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test('Show more in a selected project leaves All projects as it was, and is still there on the way back', async () => {
  let counts: ReturnType<typeof useShownCounts> | undefined;
  const Harness = ({ onProject }: { onProject: boolean }) => {
    counts = useShownCounts(onProject);
    return null;
  };
  const root = createRoot(document.createElement('div'));
  const show = (onProject: boolean) => act(async () => root.render(<Harness onProject={onProject} />));
  await show(true);
  await act(async () => counts?.[1](new Map([['p:main', 60]])));
  await show(false);
  expect(counts?.[0].get('p:main')).toBeUndefined();
  await show(true);
  expect(counts?.[0].get('p:main')).toBe(60);
  await act(async () => root.unmount());
});
