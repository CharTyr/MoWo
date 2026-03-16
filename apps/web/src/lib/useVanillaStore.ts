import { useSyncExternalStore } from 'react';

interface VanillaStore<S> {
  subscribe: (listener: () => void) => () => void;
  getState: () => S;
}

export function useVanillaStore<S, T>(
  store: VanillaStore<S>,
  selector: (state: S) => T,
): T {
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  return selector(state);
}
