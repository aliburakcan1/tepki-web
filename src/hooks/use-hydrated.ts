'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// false during SSR and hydration, true once React has hydrated on the client
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
