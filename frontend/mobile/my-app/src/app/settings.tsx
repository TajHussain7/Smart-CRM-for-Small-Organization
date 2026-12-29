import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { clearSession } from '@/api/client';
import { useAccount } from '@/components/account-store';
import { Text } from '@/components/responsive-text';
import { WorkspacePage, ui } from '@/components/workspace-ui';

export default function SettingsPage() {
  const account = useAccount();
  const [notice, setNotice] = useState('');

  async function logout() {
    try {
      await clearSession();
      router.dismissAll();
      router.replace('/');
    } catch {
      setNotice('Unable to clear saved login. Please try again.');
    }
  }

  return (
    <WorkspacePage title="Account">
      {account && (
        <View style={ui.card}>
          <Text style={ui.title}>{account.name}</Text>
          <Text style={ui.note}>{account.email}</Text>
        </View>
      )}
      {!!notice && <Text accessibilityRole="alert">{notice}</Text>}
      <Pressable
        accessibilityRole="button"
        style={[ui.button, { backgroundColor: '#bc3346' }]}
        onPress={logout}
      >
        <Text style={ui.white}>Log Out</Text>
      </Pressable>
    </WorkspacePage>
  );
}
