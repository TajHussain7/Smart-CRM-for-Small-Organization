import { Action } from '@/components/api-actions';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { clearSession, request } from '@/api/client';
import { getProfile, updateProfile, type Profile, type ProfileFields } from '@/api/auth';
import { saveAccount } from '@/components/account-store';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { WorkspacePage, ui } from '@/components/workspace-ui';

const fields = [
  { key: 'name', label: 'Full Name', limit: 80 },
  { key: 'phone', label: 'Phone', limit: 20 },
  { key: 'address', label: 'Address', limit: 200 },
  { key: 'bio', label: 'Personal Details', limit: 300 },
] as const;

function WorkspaceInfo() {
  const [workspaceId, setWorkspaceId] = useState('');
  return (
    <View>
      <Action label="View current workspace ID" run={async () => {
        const context = await request<{ workspaceId: string }>('/auth/me');
        setWorkspaceId(context.workspaceId);
      }} />
      {!!workspaceId && <Text selectable>{workspaceId}</Text>}
    </View>
  );
}

function ProfileForm({
  profile,
  onSaved,
  loading,
}: {
  profile: Profile;
  onSaved: (profile: Profile) => void;
  loading: boolean;
}) {
  const [changes, setChanges] = useState<Partial<ProfileFields>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const draft = { ...profile, ...changes };
  const dirty = fields.some(({ key }) => draft[key] !== profile[key]);
  const disabled = saving || loading || !dirty;

  async function save() {
    if (disabled) return;
    Keyboard.dismiss();
    setSaving(true);
    setError('');
    try {
      const updated = await updateProfile(draft);
      onSaved(updated);
      setChanges({});
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <View style={ui.card}>
        <Text style={ui.title}>{profile.name}</Text>
        <Text selectable>{profile.email}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons
            name={profile.isEmailVerified ? 'checkmark-circle' : 'alert-circle-outline'}
            size={18}
            color={profile.isEmailVerified ? '#12634a' : '#925400'}
          />
          <Text style={ui.note}>
            {profile.isEmailVerified ? 'Email verified' : 'Email not verified'}
          </Text>
        </View>
      </View>
      <View style={ui.card}>
        {fields.map(({ key, label, limit }) => {
          const multiline = key === 'address' || key === 'bio';
          return (
            <View key={key} style={{ gap: 6 }}>
              <Text>{label}{key === 'name' ? ' *' : ''}</Text>
              <TextInput
                accessibilityLabel={label}
                value={draft[key]}
                editable={!saving}
                maxLength={limit}
                keyboardType={key === 'phone' ? 'phone-pad' : 'default'}
                autoCapitalize={key === 'name' ? 'words' : 'sentences'}
                multiline={multiline}
                style={[ui.input, multiline && { minHeight: 84 }]}
                onChangeText={(value) => {
                  setChanges((current) => ({ ...current, [key]: value }));
                  setError('');
                  setSaved(false);
                }}
              />
            </View>
          );
        })}
        {!!error && <Text accessibilityRole="alert" style={{ color: '#b42318' }}>{error}</Text>}
        {saved && (
          <Text accessibilityLiveRegion="polite" style={{ color: '#12634a' }}>
            Profile saved successfully.
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          style={[ui.button, disabled && { opacity: 0.55 }]}
          onPress={save}
        >
          <Text style={ui.white}>{saving ? 'Saving…' : 'Save Changes'}</Text>
        </Pressable>
      </View>
    </>
  );
}

export default function SettingsPage() {
  const { data, feedback, loading, control, refresh, replaceData } = useLive(getProfile);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (data) saveAccount(data);
  }, [data]);

  async function logout() {
    try {
      await clearSession();
      if (router.canDismiss()) {
        router.dismissAll();
      }
      router.replace('/');
    } catch {
      setNotice('Unable to clear saved login. Please try again.');
    }
  }

  return (
    <WorkspacePage title="Profile & Settings" control={control}>
      {feedback}
      {!data && loading && <ActivityIndicator accessibilityLabel="Loading profile" />}
      {!data && !loading && (
        <Pressable accessibilityRole="button" style={ui.button} onPress={refresh}>
          <Text style={ui.white}>Retry</Text>
        </Pressable>
      )}
      {data && (
        <ProfileForm
          key={data.id}
          profile={data}
          loading={loading}
          onSaved={replaceData}
        />
      )}
      {data && <WorkspaceInfo key={data.id} />}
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
