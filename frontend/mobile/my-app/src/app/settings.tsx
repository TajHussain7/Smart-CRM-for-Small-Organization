import { Action } from '@/components/api-actions';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { clearSession, request } from '@/api/client';
import {
  cancelEmailChange,
  getProfile,
  requestEmailChange,
  resendEmailChangeOtp,
  updateProfile,
  verifyEmailChange,
  type Profile,
  type ProfileFields,
} from '@/api/auth';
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
      <Action
        label="View current workspace ID"
        run={async () => {
          const context = await request<{ workspaceId: string }>('/auth/me');
          setWorkspaceId(context.workspaceId);
        }}
      />
      {!!workspaceId && <Text selectable>{workspaceId}</Text>}
    </View>
  );
}

function ChangeEmailSection({
  currentEmail,
  onEmailUpdated,
}: {
  currentEmail: string;
  onEmailUpdated: (email: string) => void;
}) {
  const [step, setStep] = useState<'idle' | 'enter' | 'verify'>('idle');
  const [newEmail, setNewEmail] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleStart() {
    const normalized = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setNotice('Enter a valid new email address.');
      return;
    }
    if (normalized === currentEmail.trim().toLowerCase()) {
      setNotice('The new email address must differ from your current email.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const res = await requestEmailChange(normalized);
      setPendingEmail(res.newEmail || normalized);
      setCooldown(res.resendCooldownSeconds || 60);
      setOtp('');
      setStep('verify');
      setNotice(`A 6-digit verification code was sent to ${res.newEmail || normalized}.`);
    } catch (err: any) {
      setNotice(err?.message || 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    if (!/^\d{6}$/.test(otp.trim())) {
      setNotice('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const res = await verifyEmailChange({ newEmail: pendingEmail, otp: otp.trim() });
      onEmailUpdated(res.user.email);
      setPendingEmail('');
      setNewEmail('');
      setOtp('');
      setStep('idle');
      setNotice(`Your email address has been updated to ${res.user.email}.`);
    } catch (err: any) {
      setNotice(err?.message || 'Verification failed. Your existing email remains unchanged.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || !pendingEmail) return;
    setBusy(true);
    setNotice('');
    try {
      const res = await resendEmailChangeOtp(pendingEmail);
      setCooldown(res.resendCooldownSeconds || 60);
      setOtp('');
      setNotice('A new verification code has been sent.');
    } catch (err: any) {
      setNotice(err?.message || 'Could not resend verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    try {
      await cancelEmailChange(pendingEmail || undefined);
    } catch {
      // keep cancel resilient
    }
    setStep('idle');
    setPendingEmail('');
    setNewEmail('');
    setOtp('');
    setNotice('Email change cancelled. Your existing email remains unchanged.');
  }

  return (
    <View style={ui.card}>
      <Text style={{ fontWeight: '700', fontSize: 16 }}>Change Email Address</Text>
      {step === 'idle' && (
        <Pressable
          accessibilityRole="button"
          style={ui.button}
          onPress={() => {
            setStep('enter');
            setNotice('');
          }}
        >
          <Text style={ui.white}>Change Email</Text>
        </Pressable>
      )}
      {step === 'enter' && (
        <View style={{ gap: 10 }}>
          <Text>New Email Address</Text>
          <TextInput
            accessibilityLabel="New Email Address"
            style={ui.input}
            value={newEmail}
            onChangeText={setNewEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="new.email@example.com"
          />
          <Pressable
            accessibilityRole="button"
            style={ui.button}
            disabled={busy}
            onPress={handleStart}
          >
            <Text style={ui.white}>{busy ? 'Sending…' : 'Send Verification Code'}</Text>
          </Pressable>
          <Pressable onPress={handleCancel}>
            <Text style={{ textAlign: 'center' }}>Cancel</Text>
          </Pressable>
        </View>
      )}
      {step === 'verify' && (
        <View style={{ gap: 10 }}>
          <Text>Enter the 6-digit code sent to {pendingEmail}</Text>
          <TextInput
            accessibilityLabel="Verification OTP"
            style={ui.input}
            value={otp}
            onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="123456"
          />
          <Pressable
            accessibilityRole="button"
            style={ui.button}
            disabled={busy}
            onPress={handleVerify}
          >
            <Text style={ui.white}>{busy ? 'Verifying…' : 'Confirm Email Change'}</Text>
          </Pressable>
          <Pressable disabled={busy || cooldown > 0} onPress={handleResend}>
            <Text style={{ textAlign: 'center', opacity: cooldown > 0 ? 0.6 : 1 }}>
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </Text>
          </Pressable>
          <Pressable onPress={handleCancel}>
            <Text style={{ textAlign: 'center' }}>Cancel and keep current email</Text>
          </Pressable>
        </View>
      )}
      {!!notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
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
              <Text>
                {label}
                {key === 'name' ? ' *' : ''}
              </Text>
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
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: '#b42318' }}>
            {error}
          </Text>
        )}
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
        <>
          <ProfileForm
            key={data.id}
            profile={data}
            loading={loading}
            onSaved={replaceData}
          />
          <ChangeEmailSection
            currentEmail={data.email}
            onEmailUpdated={(email) =>
              replaceData({ ...data, email, isEmailVerified: true })
            }
          />
        </>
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
