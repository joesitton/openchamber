import { CLIPS, type Clip, type ClipName } from '../model/clips';
import type { PetState } from '../petState';
import type { Gesture } from '../swarmMail';

export type ThrowAct = 'toss' | 'kick';
export type StagedState = PetState | Gesture['act'] | ThrowAct | 'leave' | 'rest' | 'ready';
export type Step = { clip: ClipName; backwards: boolean };

const TURNS = { read: 'turnRead', find: 'turnFind', edit: 'turnEdit', term: 'turnTerm' } as const;
type WorkClip = keyof typeof TURNS;
const isWork = (clip: ClipName | null): clip is WorkClip => clip !== null && clip in TURNS;
export const isThrow = (clip: ClipName): clip is ThrowAct => clip === 'toss' || clip === 'kick';

const CLIP_OF_STATE = {
  read: 'read', find: 'find', edit: 'edit', term: 'term',
  think: 'stand', rest: 'stand', ready: 'stand', look: 'stand', leave: 'stand',
  needs: 'needs', blocked: 'stop', queued: 'queued', idle: 'asleep', done: 'done', failed: 'failed',
  aim: 'aim', throw: 'aim', catch: 'catch', toss: 'toss', kick: 'kick',
} as const satisfies Record<Exclude<StagedState, 'kids'>, ClipName>;

const DANGLES_WHEN_LIFTED: ReadonlySet<ClipName> = new Set(['stand', 'asleep', 'queued', 'done']);

export const clipFor = (state: StagedState, helpers: number, isLifted = false): ClipName => {
  if (state === 'kids') return helpers > 1 ? 'helpers2' : 'helpers1';
  const clip = CLIP_OF_STATE[state];
  return isLifted && DANGLES_WHEN_LIFTED.has(clip) ? 'held' : clip;
};

const forwards = (clip: ClipName): Step => ({ clip, backwards: false });

export const planChange = (from: ClipName | null, to: ClipName): Step[] => {
  if (from !== null && isThrow(to)) return isWork(from) ? [forwards(to)] : [forwards('turnTerm'), forwards(to)];
  if (from === null || isWork(from) === isWork(to)) return [forwards(to)];
  if (isWork(to)) return [forwards(TURNS[to]), forwards(to)];
  return isWork(from) ? [{ clip: TURNS[from], backwards: true }, forwards(to)] : [forwards(to)];
};

const LEADS_TO = { turnRead: 'read', turnFind: 'find', turnEdit: 'edit', turnTerm: 'term', arrives: 'stand', blink: 'stand' } as const;
const leadsOn = (clip: ClipName): clip is keyof typeof LEADS_TO => clip in LEADS_TO;

export const endOf = ({ clip, backwards }: Step): ClipName => {
  if (!leadsOn(clip)) return clip;
  return backwards ? 'stand' : LEADS_TO[clip];
};

export const frameAt = ({ clip, backwards }: Step, elapsedMs: number) => {
  const { seconds, frames, loops }: Clip = CLIPS[clip];
  const passed = Math.floor((elapsedMs / 1000 / seconds) * frames);
  if (loops) return { index: passed % frames, isOver: false };
  const index = Math.min(passed, frames - 1);
  return { index: backwards ? frames - 1 - index : index, isOver: elapsedMs >= seconds * 1000 };
};
