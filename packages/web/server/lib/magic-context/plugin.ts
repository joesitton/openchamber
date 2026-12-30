import { createOpenCodeClient } from '../openchamber-sessions/opencode-client.js';
import { waitForPluginList } from '../opencode/location-plugins.js';

const PLUGIN_ID = 'opencode-magic-context';

export interface OpenCodeConnection {
  buildOpenCodeUrl: (path: string, prefix?: string) => string;
  getOpenCodeAuthHeaders: () => Record<string, string>;
}

export const createPluginCheck = ({ buildOpenCodeUrl, getOpenCodeAuthHeaders }: OpenCodeConnection) => async (directory: string): Promise<boolean> => {
  const client = createOpenCodeClient({ baseUrl: buildOpenCodeUrl('/', '').replace(/\/$/, ''), headers: getOpenCodeAuthHeaders(), directory });
  let active = false;
  const listed = await waitForPluginList(async (signal) => {
    const { data } = await client.plugin.list(undefined, { signal });
    active = data.some(({ id, state }) => id === PLUGIN_ID && state.status === 'active');
    return data;
  });
  if (!listed) throw new Error('OpenCode did not list its plugins');
  return active;
};
