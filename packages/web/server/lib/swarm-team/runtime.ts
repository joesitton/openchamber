import fs from 'fs';
import path from 'path';
import { z } from 'zod';

const memberSchema = z.object({
  name: z.string(),
  agent: z.string(),
  session: z.string(),
  task: z.string().nullish().transform((task) => task ?? null),
  retired: z.boolean().nullish().transform((retired) => retired === true),
  done: z.boolean().nullish().transform((done) => done === true),
  blocked: z.boolean().nullish().transform((blocked) => blocked === true),
  waitsFor: z.array(z.string()).nullish().transform((names) => names ?? []),
});

const postSchema = z.object({ n: z.number(), from: z.string(), to: z.array(z.string()) });

const snapshotSchema = z.object({
  version: z.literal(1),
  run: z.string(),
  updated: z.number(),
  members: z.array(memberSchema),
  posts: z.array(postSchema).nullish().transform((posts) => posts ?? []),
});

const LATEST_POSTS = 20;

type Snapshot = z.infer<typeof snapshotSchema>;

export type SwarmTeam = Pick<Snapshot, 'run' | 'members' | 'posts'>;

type FileEntry = { mtimeMs: number; size: number } & (
  | { snapshot: Snapshot }
  | { unreadable: string }
);

const isMissing = (error: unknown): error is NodeJS.ErrnoException =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

const parse = (content: string): { snapshot: Snapshot } | { unreadable: string } => {
  try {
    return { snapshot: snapshotSchema.parse(JSON.parse(content)) };
  } catch {
    return { unreadable: content };
  }
};

const isInRun = (snapshot: Snapshot, sessionId: string): boolean =>
  snapshot.run === sessionId || snapshot.members.some((member) => member.session === sessionId);

export const createSwarmTeamRuntime = ({ directory }: { directory: string }) => {
  const entries = new Map<string, FileEntry>();

  const readEntry = async (name: string): Promise<FileEntry | null> => {
    const file = path.join(directory, name);
    try {
      const { mtimeMs, size } = await fs.promises.stat(file);
      const known = entries.get(name);
      if (known && known.mtimeMs === mtimeMs && known.size === size) return known;
      const entry = { mtimeMs, size, ...parse(await fs.promises.readFile(file, 'utf8')) };
      entries.set(name, entry);
      return entry;
    } catch (error) {
      if (!isMissing(error)) throw error;
      entries.delete(name);
      return null;
    }
  };

  const listFiles = async (): Promise<string[]> => {
    try {
      const names = await fs.promises.readdir(directory);
      return names.filter((name) => name.endsWith('.json'));
    } catch (error) {
      if (isMissing(error)) return [];
      throw error;
    }
  };

  return {
    read: async (sessionId: string): Promise<SwarmTeam | null> => {
      const names = await listFiles();
      for (const name of entries.keys()) if (!names.includes(name)) entries.delete(name);
      const files = await Promise.all(names.map(async (name) => ({ name, entry: await readEntry(name) })));
      let newest: Snapshot | null = null;
      for (const { name, entry } of files) {
        if (!entry) continue;
        if ('unreadable' in entry) {
          if (entry.unreadable.includes(sessionId) || name === `${sessionId}.json`) throw new Error(`${name} is not a swarm file this version can read`);
          continue;
        }
        if (isInRun(entry.snapshot, sessionId) && (!newest || entry.snapshot.updated > newest.updated)) newest = entry.snapshot;
      }
      return newest && { run: newest.run, members: newest.members, posts: newest.posts.slice(-LATEST_POSTS) };
    },
  };
};
