import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { I18nProvider } from '@/lib/i18n';
import { SessionLeadToggle, SessionTreeChevron } from './SessionRowChevrons';

let browser: Window;
let root: Root;
const descriptors = new Map<string, PropertyDescriptor | undefined>();
beforeEach(() => {
  browser = new Window({ url: 'http://localhost' });
  for (const [key, value] of Object.entries({ window: browser, document: browser.document, navigator: browser.navigator, HTMLElement: browser.HTMLElement, Element: browser.Element, MouseEvent: browser.MouseEvent, IS_REACT_ACT_ENVIRONMENT: true })) {
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true });
  }
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  await browser.happyDOM.close();
  for (const [key, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

for (const [name, Toggle] of [['after the title', SessionTreeChevron], ['on the second line', SessionLeadToggle]] as const) {
  test(`two quick clicks on the toggle ${name} do not rename the row`, async () => {
    let toggles = 0;
    let renames = 0;
    await act(async () => root.render(
      <I18nProvider><div onDoubleClick={() => { renames += 1; }}><Toggle expanded={false} onToggle={() => { toggles += 1; }} /></div></I18nProvider>,
    ));
    const toggle = document.querySelector('[role="button"]');
    if (!toggle) throw new Error('Missing toggle');
    await act(async () => {
      for (const type of ['click', 'click', 'dblclick']) toggle.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    });
    expect([toggles, renames]).toEqual([2, 0]);
  });
}
