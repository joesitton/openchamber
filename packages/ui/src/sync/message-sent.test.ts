import { expect, spyOn, test } from 'bun:test';

import { announceMessageSent, onMessageSent } from './message-sent';

test('a failing listener stops neither the send nor the other listeners', () => {
  const logged = spyOn(console, 'error').mockImplementation(() => {});
  const heard: string[] = [];
  const stopFailing = onMessageSent(() => { throw new Error('no picture'); });
  const stopHearing = onMessageSent((sessionId) => { heard.push(sessionId); });
  announceMessageSent('one');
  stopHearing();
  announceMessageSent('two');
  stopFailing();
  expect(heard).toEqual(['one']);
  expect(logged).toHaveBeenCalledTimes(2);
  logged.mockRestore();
});
