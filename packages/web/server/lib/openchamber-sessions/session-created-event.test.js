import { describe, expect, it } from 'vitest';

import { sessionCreatedUiEvent } from './session-created-event.js';

describe('sessionCreatedUiEvent', () => {
  const event = { sessionID: 'ses_new', directory: '/repo/app', createdAt: 5, promptDispatched: true, dispatchedAsCommand: false };

  it('tells the app which session started the new one and where that session works', () => {
    expect(sessionCreatedUiEvent({ ...event, startedBySessionID: 'ses_origin', startedByDirectory: '/repo/origin', title: 'Side task' })).toEqual({
      type: 'openchamber:session-created',
      properties: {
        sessionId: 'ses_new', directory: '/repo/app', createdAt: 5, promptDispatched: true, dispatchedAsCommand: false,
        startedBySessionId: 'ses_origin', startedByDirectory: '/repo/origin', title: 'Side task',
      },
    });
  });

  it('leaves the starter out when no session started it', () => {
    expect(sessionCreatedUiEvent(event).properties).toEqual({
      sessionId: 'ses_new', directory: '/repo/app', createdAt: 5, promptDispatched: true, dispatchedAsCommand: false,
    });
  });
});
