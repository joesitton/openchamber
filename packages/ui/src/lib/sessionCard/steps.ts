import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { liveToolOfPart, type LiveTool, type SessionCalls } from '@/sync/session-live-work';

const STEPS_SHOWN = 2;

export const stepsOfTurn = (turn: readonly ChatMessageEntry[]): LiveTool[] => (
  turn.flatMap(({ parts }) => parts.flatMap((part) => (part.type === 'tool' ? [liveToolOfPart(part)] : []))).slice(-STEPS_SHOWN)
);

export const lastStepsOf = (read: readonly LiveTool[], calls: SessionCalls | undefined): LiveTool[] => {
  const live = calls ? [...calls.ended, ...calls.running] : [];
  const liveIds = new Set(live.map(({ partID }) => partID));
  return [...read.filter(({ partID }) => !liveIds.has(partID)), ...live].slice(-STEPS_SHOWN);
};
