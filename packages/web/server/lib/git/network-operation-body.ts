import { hasExactKeys, isPlainObject } from '../shared/guards.js';
import type { Request } from '../shared/http-contracts.js';
import type { CancelOptions } from './network-operation-registry.js';

export const hasEmptyBody = (req: Request) => req.body === undefined
  || Boolean(req.body && Object.getPrototypeOf(req.body) === Object.prototype && Object.keys(req.body).length === 0);

const isPlannedOnly = (body: unknown): body is { onlyIfPlanned: true } => isPlainObject(body)
  && hasExactKeys(body, ['onlyIfPlanned']) && 'onlyIfPlanned' in body && body.onlyIfPlanned === true;

export const readCancelOptions = (req: Request): CancelOptions | null => {
  if (hasEmptyBody(req)) return { onlyIfPlanned: false };
  return isPlannedOnly(req.body) ? { onlyIfPlanned: true } : null;
};
