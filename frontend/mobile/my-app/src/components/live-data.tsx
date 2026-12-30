import { useCallback, useRef, useState } from 'react';
import { AppState, RefreshControl, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { onSessionChange } from '@/api/client';
import { Text } from './responsive-text';

export function useLive<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const version = useRef(0);
  const locked = useRef(false);
  const refresh = useCallback(async () => {
    const current = ++version.current;
    setLoading(true);
    setError('');
    try {
      const result = await load();
      if (current === version.current) setData(result);
    } catch (e) {
      if (current === version.current)
        setError(e instanceof Error ? e.message : 'Could not refresh.');
    } finally {
      if (current === version.current) setLoading(false);
    }
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void refresh();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refresh();
      });
      const stop = onSessionChange(() => {
        version.current++;
        setData(undefined);
        setNotice('');
        setError('Session changed. Please sign in again.');
        setLoading(false);
      });
      return () => {
        version.current++;
        setData(undefined);
        stop();
        sub.remove();
      };
    }, [refresh]),
  );
  async function submit(action: () => Promise<unknown>, message: string) {
    if (locked.current || loading) return false;
    locked.current = true;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      await action();
      setNotice(message);
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.');
      return false;
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }
  // A successful write can return the whole record. Ignore older refreshes.
  function replaceData(record: T) {
    version.current++;
    setData(record);
    setLoading(false);
    setError('');
  }

  const control = <RefreshControl refreshing={loading} onRefresh={refresh} />;
  const feedback =
    notice || error || saving ? (
      <View>
        {saving && <Text accessibilityLiveRegion="polite">Saving…</Text>}
        {!!notice && (
          <Text accessibilityLiveRegion="polite" style={{ color: '#12634a' }}>
            {notice}
          </Text>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: '#b42318' }}>
            {error}
          </Text>
        )}
      </View>
    ) : null;
  return { data, control, feedback, refresh, replaceData, submit, saving, loading, error };
}
