export type ForkChange = {
  name: string;
  description: string;
  type: 'feat' | 'fix';
  where: string[];
  added: string;
};

export type ForkBuild = {
  owner: string;
  repository: string;
  upstreamRepository: string;
  commit: string | null;
  builtAt: string | null;
  upstreamVersion: string;
  syncedAt: string | null;
  changes: ForkChange[];
};

declare const __OPENCHAMBER_FORK__: ForkBuild | undefined;

export const forkBuild: ForkBuild | null = typeof __OPENCHAMBER_FORK__ === 'undefined' ? null : __OPENCHAMBER_FORK__;
