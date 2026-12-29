import { describe, expect, test } from 'bun:test';
import { addressMail, deliverable, enqueueMail, gestureOf, towardOf, type Mail } from './swarmMail';

const ids = new Map([['coordinator', 's0'], ['api', 's1'], ['ui', 's2'], ['verifier', 's3']]);
const mail = (from: string, to: string[] = ['s0']): Mail => ({ from, to });

describe('swarm mail', () => {
  test('keeps what the lead and members post, and drops posts by the plugin', () => {
    expect(addressMail([
      { n: 1, from: 'coordinator', to: ['api'] },
      { n: 2, from: 'swarm', to: ['coordinator'] },
      { n: 3, from: 'api', to: ['verifier', 'coordinator'] },
      { n: 4, from: 'ui', to: ['coordinator'] },
    ], ids)).toEqual([mail('s0', ['s1']), mail('s1', ['s3', 's0']), mail('s2', ['s0'])]);
  });

  test('throws only between buddies on stage, and never interrupts one that needs the user', () => {
    const shown = [{ id: 's0', state: 'rest' as const }, { id: 's1', state: 'think' as const }, { id: 's2', state: 'needs' as const }, { id: 's3', state: 'queued' as const }];
    expect(deliverable(mail('s1', ['s2', 's3', 'hidden']), shown)).toEqual(mail('s1', ['s3']));
    expect(deliverable(mail('s1', ['s2', 'hidden']), shown)).toBeNull();
    expect(deliverable(mail('s2', ['s1', 's0']), shown)).toBeNull();
    expect(deliverable(mail('hidden', ['s1']), shown)).toBeNull();
    expect(deliverable(mail('s1'), shown)).toEqual(mail('s1'));
    expect(deliverable(mail('s0', ['s1']), shown)).toEqual(mail('s0', ['s1']));
    expect(deliverable(mail('s1'), [{ id: 's0', state: 'needs' }, { id: 's1', state: 'think' }])).toBeNull();
  });

  test('a burst keeps the mail in the air and the two newest', () => {
    const [first, ...rest] = ['a', 'b', 'c', 'd', 'e'].map((id) => mail(id));
    expect(enqueueMail([first], rest).map(({ from }) => from)).toEqual(['a', 'd', 'e']);
    const queue = [first];
    expect(enqueueMail(queue, [])).toBe(queue);
  });

  test('both sides face each other and act in turn', () => {
    const order = ['s1', 's2', 's3'];
    const sent = mail('s3', ['s1']);
    const acts = (id: string) => (['aim', 'fly', 'land'] as const).map((phase) => gestureOf(sent, phase, id, order)?.act ?? null);
    expect(acts('s3')).toEqual(['aim', 'throw', null]);
    expect(acts('s1')).toEqual(['look', 'aim', 'catch']);
    expect(acts('s2')).toEqual([null, null, null]);
    expect(gestureOf(sent, 'aim', 's3', order)?.toward).toBe('before');
    expect(gestureOf(sent, 'aim', 's1', order)?.toward).toBe('after');
  });

  test('a waiting buddy faces the first one on stage it waits for', () => {
    expect(towardOf(['s1', 's2', 's3'], 's2', ['hidden', 's3', 's1'])).toBe('after');
    expect(towardOf(['s1', 's2'], 's2', ['hidden'])).toBeNull();
  });
});
