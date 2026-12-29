import React from 'react';

import { getRuntimeKey, subscribeRuntimeEndpointChanged } from '@/lib/runtime-switch';
import { canLoadGuestFrameUrl, FRAME_LOAD_TIMEOUT_MS, resolveGuestFrameUrl, type GuestFrameUrl } from './frame-url';
import { useGuestOauthStore } from './oauth-store';

export type SharedGuestFrameSource = { get: () => GuestFrameUrl | null; keep: (source: GuestFrameUrl) => void };

export const shareGuestFrameSource = (initial: GuestFrameUrl | null): SharedGuestFrameSource => {
  let shared = initial;
  return { get: () => shared, keep: (source) => { shared = source; } };
};

type GuestFrameOptions = {
  reuseDocument?: boolean;
  requiresSettings?: boolean;
  sharedSource?: SharedGuestFrameSource;
  guestId: string;
  entry: string | null;
  instanceKey: string;
  enabled: boolean;
  origins: readonly string[];
};


type FrameState =
  | { key: string; status: 'loading' | 'error' }
  | { key: string; status: 'ready'; source: GuestFrameUrl };

export const useGuestFrameUrl = ({ guestId, entry, instanceKey, enabled, origins, reuseDocument = false, requiresSettings = false, sharedSource }: GuestFrameOptions) => {
  const originsRef = React.useRef(origins);
  originsRef.current = origins;
  const requiresSettingsRef = React.useRef(requiresSettings);
  requiresSettingsRef.current = requiresSettings;
  const [reloadGeneration, setReloadGeneration] = React.useState(0);
  const recoveryAttempted = React.useRef(false);
  const [runtimeKey, setRuntimeKey] = React.useState(getRuntimeKey);
  const key = JSON.stringify([runtimeKey, guestId, entry, instanceKey, enabled]);
  const sharedSourceRef = React.useRef(sharedSource);
  sharedSourceRef.current = sharedSource;
  const [state, setState] = React.useState<FrameState | null>(() => {
    const source = sharedSource?.get();
    return entry && enabled && source && canLoadGuestFrameUrl(source) ? { key, status: 'ready', source } : null;
  });
  const [openerKey] = React.useState(() => (state ? key : null));

  React.useEffect(() => subscribeRuntimeEndpointChanged((detail) => {
    setRuntimeKey(detail.runtimeKey);
  }), []);

  React.useEffect(() => {
    recoveryAttempted.current = false;
  }, [key]);

  React.useEffect(() => {
    if (key === openerKey && reloadGeneration === 0) return;
    setState({ key, status: 'loading' });
    if (!entry || !enabled) return;
    let cancelled = false;
    const abort = new AbortController();
    const deadline = setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      abort.abort();
      setState({ key, status: 'error' });
    }, FRAME_LOAD_TIMEOUT_MS);
    void Promise.all([
      resolveGuestFrameUrl(guestId, entry, abort.signal, originsRef.current, reuseDocument ? key : undefined),
      requiresSettingsRef.current ? useGuestOauthStore.getState().refresh(guestId) : true,
    ])
      .then(([source, settings]) => {
        if (cancelled) return;
        sharedSourceRef.current?.keep(source);
        setState(settings ? { key, status: 'ready', source } : { key, status: 'error' });
      })
      .catch(() => {
        if (!cancelled) setState({ key, status: 'error' });
      })
      .finally(() => clearTimeout(deadline));
    return () => { cancelled = true; clearTimeout(deadline); abort.abort(); };
  }, [enabled, entry, guestId, key, openerKey, reloadGeneration, reuseDocument]);

  const current = state?.key === key && state.status === 'ready' ? state.source : null;
  const recoverExpiredNavigation = (): boolean => {
    if (!current) return true;
    if (current.kind === 'document') return false;
    if (Date.now() < current.expiresAt) return false;
    if (!recoveryAttempted.current) {
      setState({ key, status: 'loading' });
      recoveryAttempted.current = true;
      setReloadGeneration((generation) => generation + 1);
    } else {
      setState({ key, status: 'error' });
    }
    return true;
  };

  const acknowledgeHandshake = React.useCallback(() => {
    recoveryAttempted.current = false;
  }, []);

  const retry = React.useCallback(() => setReloadGeneration((generation) => generation + 1), []);

  return {
    retry,
    source: current,
    src: current?.kind === 'url' ? current.url : '',
    srcDoc: current?.kind === 'document' ? current.html : undefined,
    status: state?.key === key ? state.status : 'loading',
    recoverExpiredNavigation,
    acknowledgeHandshake,
  };
};
