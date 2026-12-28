import { isString } from '../shared/object-guards.js';

export type TerminalPurpose = { type: 'terminal' } | { type: 'project-action'; actionId: string; executionId: string; agentSessionId?: string };

export const TERMINAL_PURPOSE = Object.freeze({ type: 'terminal' });
const MAX_PURPOSE_ID_CHARS = 128;
const OBJECT_TAG = '[object Object]';

const isObjectRecord = (value: unknown): value is { type?: unknown; actionId?: unknown; executionId?: unknown } => value != null && !Array.isArray(value) && Object.prototype.toString.call(value) === OBJECT_TAG;

const normalizePurposeId = (value: string, errorMessage: string) => {
  if (!value.trim()) throw new Error(errorMessage);
  const normalized = value.trim();
  if (normalized.length > MAX_PURPOSE_ID_CHARS) throw new Error(errorMessage);
  return normalized;
};

export const normalizeTerminalPurpose = ({ purpose: value }: { purpose?: unknown }, agentSessionId?: string): TerminalPurpose => {
  if (value == null) return TERMINAL_PURPOSE;
  if (!isObjectRecord(value)) throw new Error('Invalid terminal purpose');
  if (value.type === 'terminal') return TERMINAL_PURPOSE;
  if (value.type !== 'project-action') throw new Error('Invalid terminal purpose');
  const actionIdError = 'Terminal project action id is required';
  const executionIdError = 'Terminal execution id is required';
  const rawActionId = value.actionId;
  if (!isString(rawActionId)) throw new Error(actionIdError);
  const actionId = normalizePurposeId(rawActionId, actionIdError);
  const rawExecutionId = value.executionId;
  if (!isString(rawExecutionId)) throw new Error(executionIdError);
  const executionId = normalizePurposeId(rawExecutionId, executionIdError);
  return agentSessionId ? { type: 'project-action', actionId, executionId, agentSessionId } : { type: 'project-action', actionId, executionId };
};

export const isPurposeActionMatch = (left: TerminalPurpose, right: TerminalPurpose) => {
  if (left.type !== right.type) return false;
  return left.type !== 'project-action' || (right.type === 'project-action' && left.actionId === right.actionId);
};
