import { useSyncExternalStore } from 'react';
import { onSessionChange } from '@/api/client';

let workspace = { name: '' };
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getWorkspace = () => workspace;

export function useWorkspace() {
  return useSyncExternalStore(subscribe, getWorkspace, getWorkspace);
}

export function saveWorkspace(name: string) {
  workspace = { name: name.trim() };
  listeners.forEach((listener) => listener());
}

onSessionChange(() => saveWorkspace(''));
