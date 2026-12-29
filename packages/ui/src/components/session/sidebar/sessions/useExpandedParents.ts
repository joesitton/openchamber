import React from 'react';
import { z } from 'zod';
import { toggleExpandedParentKey } from '../utils';

export const SESSION_EXPANDED_STORAGE_KEY = 'oc.sessions.expandedParents.v3';

const expandedParentsSchema = z.array(z.string());

const readExpandedParents = (): Set<string> => {
  try {
    const raw = globalThis.localStorage.getItem(SESSION_EXPANDED_STORAGE_KEY);
    if (raw === null) return new Set();
    const parsed = expandedParentsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? new Set(parsed.data) : new Set();
  } catch {
    return new Set();
  }
};

export const useExpandedParents = () => {
  const [expandedParents, setExpandedParents] = React.useState(readExpandedParents);
  const expandedParentsRef = React.useRef(expandedParents);
  expandedParentsRef.current = expandedParents;

  const save = React.useCallback((next: Set<string>) => {
    expandedParentsRef.current = next;
    setExpandedParents(next);
    try {
      globalThis.localStorage.setItem(SESSION_EXPANDED_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // The mounted list keeps the user's change; a remount rereads durable storage.
    }
  }, []);

  const toggleParent = React.useCallback((key: string) => save(toggleExpandedParentKey(expandedParentsRef.current, key)), [save]);
  const expandParents = React.useCallback((keys: readonly string[]) => {
    if (keys.some((key) => !expandedParentsRef.current.has(key))) save(new Set([...expandedParentsRef.current, ...keys]));
  }, [save]);

  const collapseParents = React.useCallback(() => save(new Set()), [save]);

  return { expandedParents, toggleParent, expandParents, collapseParents };
};
