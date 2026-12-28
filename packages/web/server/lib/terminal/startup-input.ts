import { PRIMARY_DEVICE_ATTRIBUTE_RESPONSE } from './theme-response.js';

const NO_QUERY_LIMIT_MS = 1000;

export const createStartupInput = (write: (data: string) => void) => {
  const held: string[] = [];
  let open = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const release = () => {
    if (open) return;
    open = true;
    if (timer) clearTimeout(timer);
    try { for (const data of held.splice(0)) write(data); } catch (error) { console.warn('[terminal] startup input was not delivered:', error instanceof Error ? error.message : error); }
  };

  return {
    hold: (data: string) => {
      if (!open) held.push(data);
      return !open;
    },
    onOutput: (responses: string[]) => {
      if (open) return;
      if (responses.includes(PRIMARY_DEVICE_ATTRIBUTE_RESPONSE)) release();
      else timer ??= setTimeout(release, NO_QUERY_LIMIT_MS).unref();
    },
  };
};
