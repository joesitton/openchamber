import { z } from 'zod';

import { runtimeFetch } from '@/lib/runtime-fetch';

const availabilitySchema = z.object({
  status: z.enum(['available', 'outdated', 'missing']),
  version: z.string().nullable(),
});

export const neovimStateSchema = z.object({
  revision: z.number(),
  running: z.boolean(),
  unsaved: z.array(z.object({ path: z.string(), conflict: z.boolean() })),
  entered: z.number(),
  path: z.string().nullable(),
  failedOpen: z.object({ id: z.number(), error: z.string() }).nullable(),
});

const openedSchema = z.object({ sessionId: z.string().min(1), openId: z.number(), state: neovimStateSchema });
const stateReplySchema = z.object({ state: neovimStateSchema });
const commandReplySchema = z.object({ success: z.literal(true) });
const errorSchema = z.object({ error: z.string().optional(), code: z.string().optional() });

export type NeovimAvailability = z.infer<typeof availabilitySchema>;
export type NeovimState = z.infer<typeof neovimStateSchema>;

export type NeovimCommand =
  | { t: 'save'; path: string; overwrite?: boolean }
  | { t: 'reload'; path: string }
  | { t: 'compare'; path: string }
  | { t: 'close'; path: string; discard?: boolean }
  | { t: 'move'; path: string; to: string };

export type NeovimOpenRequest = {
  sessionId: string;
  cwd: string;
  path: string;
  line?: number;
  column?: number;
  cols?: number;
  rows?: number;
  themeMode?: 'light' | 'dark';
  terminalBackground?: string;
  terminalForeground?: string;
};

export class NeovimRequestError extends Error {
  readonly code: string | null;

  constructor(message: string, code: string | null) {
    super(message);
    this.name = 'NeovimRequestError';
    this.code = code;
  }
}

const request = async <Reply>(path: string, reply: z.ZodType<Reply>, body?: NeovimOpenRequest | NeovimCommand): Promise<Reply> => {
  const response = await runtimeFetch(path, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) return reply.parse(payload);
  const failure = errorSchema.safeParse(payload).data;
  throw new NeovimRequestError(failure?.error ?? response.statusText, failure?.code ?? null);
};

export const readNeovimAvailability = (): Promise<NeovimAvailability> => request('/api/neovim', availabilitySchema);

export const openNeovim = (options: NeovimOpenRequest) => request('/api/neovim/open', openedSchema, options);

export const readNeovimState = async (sessionId: string): Promise<NeovimState> => (
  (await request(`/api/neovim/${encodeURIComponent(sessionId)}`, stateReplySchema)).state
);

export const sendNeovimCommand = async (sessionId: string, command: NeovimCommand): Promise<void> => {
  await request(`/api/neovim/${encodeURIComponent(sessionId)}/command`, commandReplySchema, command);
};
