import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/** Distance from the right edge and from the bottom navigation or footer. */
export type AssistantPosition = { right: number; bottom: number };

const KEY = 'crm_assistant_position';
const initial: AssistantPosition = { right: 16, bottom: 12 };
let position = initial;
let loaded = false;
const listeners = new Set<() => void>();

async function load() {
  try {
    const saved =
      Platform.OS === 'web'
        ? localStorage.getItem(KEY)
        : await SecureStore.getItemAsync(KEY);
    const value = saved ? JSON.parse(saved) : null;
    // The user may have moved the button while the saved place was being read.
    if (
      position === initial &&
      Number.isFinite(value?.right) &&
      Number.isFinite(value?.bottom)
    )
      moveAssistant({ right: value.right, bottom: value.bottom });
  } catch {
    // Without a saved place the button stays in its corner.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) {
    loaded = true;
    void load();
  }
  return () => {
    listeners.delete(listener);
  };
}

/** The place is shared, so the button stays put when the screen changes. */
export function useAssistantPosition() {
  return useSyncExternalStore(
    subscribe,
    () => position,
    () => initial,
  );
}

export function moveAssistant(next: AssistantPosition) {
  position = next;
  listeners.forEach((listener) => listener());
}

/** Keeps the current place for the next time the app opens. */
export async function saveAssistantPosition() {
  try {
    const value = JSON.stringify(position);
    if (Platform.OS === 'web') localStorage.setItem(KEY, value);
    else await SecureStore.setItemAsync(KEY, value);
  } catch {
    // The button still works; it only returns to its corner next time.
  }
}
