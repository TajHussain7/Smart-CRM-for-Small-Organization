import { clearSession } from '@/api/client';
import {
  cancelEmailChange,
  requestEmailChange,
  resendEmailChangeOtp,
  verifyEmailChange,
} from '@/api/auth';
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Text, TextInput } from '@/components/responsive-text';
import { useAccount, saveAccount, clearAccount } from '@/components/account-store';
import { WorkspacePage, ui } from '@/components/workspace-ui';

export default function SettingsPage() {
  const account = useAccount();
  const [draft, setDraft] = useState(account);
  const [notice, setNotice] = useState('');

  const [step, setStep] = useState<'idle' | 'enter' | 'verify'>('idle');
  const [newEmail, setNewEmail] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailNotice, setEmailNotice] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function photo() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled) setDraft({ ...draft, photo: result.assets[0].uri });
    } catch {
      setNotice('Unable to open photos. Please try again.');
    }
  }

  async function handleStartEmailChange() {
    const normalized = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setEmailNotice('Enter a valid new email address.');
      return;
    }
    if (normalized === account.email.trim().toLowerCase()) {
      setEmailNotice('The new email address must differ from your current email.');
      return;
    }
    setBusy(true);
    setEmailNotice('');
    try {
      const res = await requestEmailChange(normalized);
      setPendingEmail(res.newEmail || normalized);
      setCooldown(res.resendCooldownSeconds || 60);
      setOtp('');
      setStep('verify');
      setEmailNotice(`A 6-digit verification code was sent to ${res.newEmail || normalized}.`);
    } catch (err: any) {
      setEmailNotice(err?.message || 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyEmail() {
    if (!/^\d{6}$/.test(otp.trim())) {
      setEmailNotice('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    setEmailNotice('');
    try {
      const res = await verifyEmailChange({ newEmail: pendingEmail, otp: otp.trim() });
      const updated = { ...draft, email: res.user.email };
      saveAccount(updated);
      setDraft(updated);
      setPendingEmail('');
      setNewEmail('');
      setOtp('');
      setStep('idle');
      setNotice(`Your email address has been updated to ${res.user.email}.`);
    } catch (err: any) {
      setEmailNotice(err?.message || 'Verification failed. Your existing email remains unchanged.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || !pendingEmail) return;
    setBusy(true);
    setEmailNotice('');
    try {
      const res = await resendEmailChangeOtp(pendingEmail);
      setCooldown(res.resendCooldownSeconds || 60);
      setOtp('');
      setEmailNotice('A new verification code has been sent.');
    } catch (err: any) {
      setEmailNotice(err?.message || 'Could not resend verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    try {
      await cancelEmailChange(pendingEmail || undefined);
    } catch {
      // Keep local cancel safe
    }
    setStep('idle');
    setPendingEmail('');
    setNewEmail('');
    setOtp('');
    setEmailNotice('Email change cancelled. Your existing email remains unchanged.');
  }

  return (
    <WorkspacePage title="Profile & Settings">
      <Text style={ui.note}>
        Edit your administrator profile. Your registered email can only be changed after OTP verification.
      </Text>
      <View style={ui.card}>
        {draft.photo ? (
          <Image
            accessibilityLabel="Profile photo"
            source={{ uri: draft.photo }}
            style={{ width: 90, height: 90, borderRadius: 45, alignSelf: 'center' }}
          />
        ) : (
          <Text style={{ textAlign: 'center', fontSize: 30 }}>
            {draft.name.slice(0, 1).toUpperCase()}
          </Text>
        )}
        <Pressable style={ui.button} onPress={photo}>
          <Text style={ui.white}>Change Profile Photo</Text>
        </Pressable>
        {!!draft.photo && (
          <Pressable onPress={() => setDraft({ ...draft, photo: '' })}>
            <Text>Remove photo</Text>
          </Pressable>
        )}
        {(
          [
            ['name', 'Full Name'],
            ['phone', 'Phone'],
            ['address', 'Address'],
            ['bio', 'Personal Details'],
          ] as const
        ).map(([key, label]) => (
          <View key={key} style={{ gap: 8 }}>
            <Text>{label}</Text>
            <TextInput
              accessibilityLabel={label}
              style={ui.input}
              value={draft[key]}
              onChangeText={(value) => setDraft({ ...draft, [key]: value })}
              keyboardType={key === 'phone' ? 'phone-pad' : 'default'}
              multiline={key === 'bio' || key === 'address'}
            />
          </View>
        ))}
        <View style={{ gap: 8 }}>
          <Text>Registered Email Address</Text>
          <TextInput
            accessibilityLabel="Registered Email Address"
            style={[ui.input, { opacity: 0.7 }]}
            value={account.email || draft.email}
            editable={false}
          />
        </View>
      </View>

      <Pressable
        style={ui.button}
        onPress={() =>
          setNotice(saveAccount({ ...draft, email: account.email || draft.email }) || 'Profile saved.')
        }
      >
        <Text style={ui.white}>Save Changes</Text>
      </Pressable>
      {!!notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}

      <View style={ui.card}>
        <Text style={{ fontWeight: '700', fontSize: 16 }}>Change Email Address</Text>
        {step === 'idle' && (
          <Pressable
            style={ui.button}
            onPress={() => {
              setStep('enter');
              setEmailNotice('');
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
            <Pressable style={ui.button} disabled={busy} onPress={handleStartEmailChange}>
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
            <Pressable style={ui.button} disabled={busy} onPress={handleVerifyEmail}>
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
        {!!emailNotice && <Text accessibilityLiveRegion="polite">{emailNotice}</Text>}
      </View>

      <Pressable
        style={[ui.button, { backgroundColor: '#bc3346' }]}
        onPress={async () => {
          try {
            await clearSession();
            clearAccount();
            router.dismissAll();
            router.replace('/');
          } catch {
            setNotice('Unable to clear saved login. Please try again.');
          }
        }}
      >
        <Text style={ui.white}>Log Out</Text>
      </Pressable>
    </WorkspacePage>
  );
}
