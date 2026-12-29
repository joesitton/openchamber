import { asNonEmptyString } from '../shared/guards.js';
import type { ModelSelection } from './catalog-models.js';
import type { SessionClient } from './opencode-client-contract.js';
import type { SessionMoveWorktree } from './worktree-move.js';

export interface SessionCreatedEvent {
  sessionID: string;
  directory: string;
  projectID?: string;
  sourceSessionID?: string;
  startedBySessionID?: string;
  startedByDirectory?: string;
  title?: string;
  worktree?: SessionMoveWorktree;
  model?: ModelSelection;
  agent?: string;
  variant?: string;
  promptDispatched: boolean;
  dispatchedAsCommand: boolean;
  goalEnabled?: boolean;
  goalTokenBudget?: number;
  createdAt: number;
}

interface SessionCreatedProperties {
  sessionId: string;
  directory: string;
  createdAt: number;
  promptDispatched: boolean;
  dispatchedAsCommand: boolean;
  startedBySessionId?: string;
  startedByDirectory?: string;
  projectId?: string;
  title?: string;
}

export const readStarter = async (client: SessionClient, startedBySessionID: string | null): Promise<Pick<SessionCreatedEvent, 'startedBySessionID' | 'startedByDirectory'>> => {
  if (!startedBySessionID) return {};
  try {
    const startedByDirectory = asNonEmptyString((await client.session.get({ sessionID: startedBySessionID }))?.location?.directory);
    return startedByDirectory ? { startedBySessionID, startedByDirectory } : { startedBySessionID };
  } catch {
    return { startedBySessionID };
  }
};

export const sessionCreatedUiEvent = (event: SessionCreatedEvent) => {
  const properties: SessionCreatedProperties = {
    sessionId: event.sessionID,
    directory: event.directory,
    createdAt: event.createdAt,
    promptDispatched: event.promptDispatched === true,
    dispatchedAsCommand: event.dispatchedAsCommand === true,
  };
  if (event.startedBySessionID) properties.startedBySessionId = event.startedBySessionID;
  if (event.startedByDirectory) properties.startedByDirectory = event.startedByDirectory;
  if (event.projectID) properties.projectId = event.projectID;
  if (event.title) properties.title = event.title;
  return { type: 'openchamber:session-created', properties };
};
