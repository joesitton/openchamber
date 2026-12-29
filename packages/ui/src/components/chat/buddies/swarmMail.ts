import type { BuddyState } from './buddyState';

type SwarmPost = { n: number; from: string; to: readonly string[] };
export type Mail = { from: string; to: readonly string[]; toLead: boolean };
export type MailPhase = 'aim' | 'fly' | 'land';
export type Toward = 'before' | 'after';
export type Gesture = { act: 'look' | 'aim' | 'throw' | 'catch'; toward: Toward | null };

type Addressee = { id: string; state: BuddyState | null };

const LEAD = 'coordinator';
const WAITING_AFTER_CURRENT = 2;

export const addressMail = (posts: readonly SwarmPost[], idsByName: ReadonlyMap<string, string>): Mail[] => posts.flatMap((post) => {
  const from = idsByName.get(post.from);
  if (!from) return [];
  const to = post.to.flatMap((name) => idsByName.get(name) ?? []);
  return [{ from, to, toLead: post.to.includes(LEAD) }];
});

export const canGesture = (state: BuddyState | null): boolean => (
  state !== null && state !== 'needs' && state !== 'failed' && state !== 'done' && state !== 'queued'
);

export const deliverable = (mail: Mail, shown: readonly Addressee[]): Mail | null => {
  const stateOf = new Map(shown.map(({ id, state }) => [id, state]));
  if (!canGesture(stateOf.get(mail.from) ?? null)) return null;
  const to = mail.to.filter((id) => {
    const state = stateOf.get(id) ?? null;
    return canGesture(state) || state === 'queued';
  });
  return to.length > 0 || mail.toLead ? { ...mail, to } : null;
};

export const enqueueMail = (queue: readonly Mail[], arrived: readonly Mail[]): readonly Mail[] => {
  if (arrived.length === 0) return queue;
  const [current, ...waiting] = [...queue, ...arrived];
  return [current, ...waiting.slice(-WAITING_AFTER_CURRENT)];
};

export const towardOf = (order: readonly string[], id: string, targets: readonly string[]): Toward | null => {
  const target = targets.find((candidate) => candidate !== id && order.includes(candidate));
  if (!target) return null;
  return order.indexOf(target) < order.indexOf(id) ? 'before' : 'after';
};

const RECEIVER_ACTS = { aim: 'look', fly: 'aim', land: 'catch' } as const;

export const gestureOf = (mail: Mail | null, phase: MailPhase, id: string, order: readonly string[]): Gesture | null => {
  if (!mail) return null;
  if (mail.from === id) return phase === 'land' ? null : { act: phase === 'aim' ? 'aim' : 'throw', toward: towardOf(order, id, mail.to) };
  return mail.to.includes(id) ? { act: RECEIVER_ACTS[phase], toward: towardOf(order, id, [mail.from]) } : null;
};
