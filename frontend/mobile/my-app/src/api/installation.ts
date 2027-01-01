import { AppState, Platform } from 'react-native';
import { uuid } from 'expo-modules-core';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Updates from 'expo-updates';
import { API_BASE_URL } from './client';

const key = 'crm_installation_v1';
let busy = false;
let retryAt = 0;

async function checkIn() {
  if (busy || Date.now() < retryAt || AppState.currentState === 'background') return;
  busy = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    let installationId = await SecureStore.getItemAsync(key);
    if (!installationId) {
      installationId = uuid.v4();
      await SecureStore.setItemAsync(key, installationId);
    }
    const updateId = Updates.isEmbeddedLaunch ? null : Updates.updateId;
    if (!Updates.isEmbeddedLaunch && !updateId) return;
    const response = await fetch(API_BASE_URL + '/subscriptions/devices/check-in', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        installationId,
        runtime: Updates.runtimeVersion,
        version: Constants.expoConfig?.version,
        updateId,
      }),
    });
    retryAt = Date.now() + (response.ok ? 15 : 1) * 60000;
  } catch {
    // Offline launches must still work. Retry while the app is active.
    retryAt = Date.now() + 60000;
  } finally {
    clearTimeout(timer);
    busy = false;
  }
}

export function monitorInstallation() {
  if (__DEV__ || Platform.OS !== 'android' || Updates.channel !== 'production') return;
  void checkIn();
  const listener = AppState.addEventListener('change', state => {
    if (state === 'active') void checkIn();
  });
  const interval = setInterval(() => void checkIn(), 60000);
  return () => {
    listener.remove();
    clearInterval(interval);
  };
}
