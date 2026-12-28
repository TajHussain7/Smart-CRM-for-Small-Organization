import { useSyncExternalStore } from 'react';
import { onSessionChange } from '@/api/client';

type Account = { name: string; email: string };
let account: Account | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getAccount() {
  return account;
}

export function useAccount() {
  return useSyncExternalStore(subscribe, getAccount, getAccount);
}

export function saveAccount(user: Account) {
  account = { name: user.name, email: user.email };
  listeners.forEach((listener) => listener());
}

onSessionChange(() => {
  account = null;
  listeners.forEach((listener) => listener());
});
