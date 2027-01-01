import {
  forgotPassword,
  login,
  registerStart,
  resendResetOtp,
  resendVerificationOtp,
  resetPassword,
  verifyEmailOtp,
  verifyResetOtp,
} from '@/api/auth';
import { ApiError } from '@/api/client';
import { saveAccount } from './account-store';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/responsive-text';
import { saveWorkspace } from './workspace-store';
import { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

const blue = '#064bcb';
const placeholderColor = '#94a3b8';
const selectionColor = Platform.OS === 'android' ? '#b8d6ff' : blue;
const passwordRules = [
  {
    id: 'length',
    shortLabel: '8+ characters',
    label: 'At least 8 characters',
    test: (v: string) => v.length >= 8,
  },
  {
    id: 'upper',
    shortLabel: 'Uppercase',
    label: 'At least one uppercase letter (A-Z)',
    test: (v: string) => /[A-Z]/.test(v),
  },
  {
    id: 'lower',
    shortLabel: 'Lowercase',
    label: 'At least one lowercase letter (a-z)',
    test: (v: string) => /[a-z]/.test(v),
  },
  {
    id: 'number',
    shortLabel: 'Number',
    label: 'At least one number (0-9)',
    test: (v: string) => /[0-9]/.test(v),
  },
  {
    id: 'special',
    shortLabel: 'Symbol',
    label: 'At least one special character (!@#$%^&*)',
    test: (v: string) => /[^A-Za-z0-9]/.test(v),
  },
];
type AuthStep =
  | 'main'
  | 'verify-email'
  | 'forgot-password'
  | 'verify-reset-otp'
  | 'reset-password'
  | 'reset-done';

function formatCountdown(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

type FieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  password?: boolean;
  newPassword?: boolean;
  trackPassword?: boolean;
  email?: boolean;
  action?: React.ReactNode;
};

function PasswordTracker({ value }: { value: string }) {
  const checks = passwordRules.map((rule) => ({
    ...rule,
    met: rule.test(value),
  }));
  const count = checks.filter((rule) => rule.met).length;

  return (
    <View style={s.passwordRules}>
      <Text style={s.progressLabel} accessibilityLiveRegion="polite">
        Password requirements · {count}/{checks.length}
      </Text>
      <View style={s.checks}>
        {checks.map(({ id, met, label, shortLabel }) => (
          <View
            key={id}
            accessible
            accessibilityLabel={label + (met ? ', met' : ', not met')}
            style={s.passwordRuleRow}
          >
            <Ionicons
              name={met ? 'checkmark-circle' : 'ellipse-outline'}
              size={15}
              color={met ? '#15803d' : '#8792a7'}
            />
            <Text style={[s.passwordRuleText, met && s.passwordRuleMet]}>
              {shortLabel}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Field({
  label,
  placeholder,
  value,
  onChange,
  password,
  newPassword = false,
  trackPassword = false,
  email,
  action,
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View style={s.field}>
      <View style={s.labelRow}>
        <Text style={s.label}>{label}</Text>
        {action}
      </View>
      <View style={[s.inputWrap, focused && s.focused]}>
        <TextInput
          accessibilityLabel={label}
          style={s.input}
          placeholder={placeholder}
          placeholderTextColor={placeholderColor}
          selectionColor={selectionColor}
          cursorColor={blue}
          underlineColorAndroid="transparent"
          value={value}
          onChangeText={onChange}
          secureTextEntry={password && !visible}
          keyboardType={email ? 'email-address' : 'default'}
          autoCapitalize={email || password ? 'none' : 'words'}
          autoCorrect={false}
          autoComplete={
            password
              ? newPassword
                ? 'new-password'
                : 'current-password'
              : email
                ? 'email'
                : label === 'Owner Name'
                  ? 'name'
                  : 'off'
          }
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            onPress={() => setVisible(!visible)}
            style={s.passwordToggle}
          >
            <Ionicons
              name={visible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color="#64748b"
            />
          </Pressable>
        )}
      </View>
      {trackPassword && (focused || !!value) && (
        <PasswordTracker value={value} />
      )}
    </View>
  );
}

export default function AuthScreen({
  workspace = false,
}: {
  workspace?: boolean;
}) {
  const [step, setStep] = useState<AuthStep>('main');
  const [business, setBusiness] = useState('');
  const [owner, setOwner] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpFocused, setOtpFocused] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [expiryLeft, setExpiryLeft] = useState(0);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'info' | 'error' | 'success'>(
    'info',
  );
  const [loading, setLoading] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');

  const countdownActive = expiryLeft > 0 || cooldownLeft > 0;
  useEffect(() => {
    if (!countdownActive) return undefined;
    const id = setInterval(() => {
      setExpiryLeft((p) => (p > 0 ? p - 1 : 0));
      setCooldownLeft((p) => (p > 0 ? p - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [countdownActive]);

  function setStatus(
    message: string,
    tone: 'info' | 'error' | 'success' = 'info',
  ) {
    setNotice(message);
    setNoticeTone(tone);
  }

  async function submitMain() {
    if (loading) return;
    setUnverifiedEmail('');
    if (workspace && (business.trim().length < 2 || owner.trim().length < 2)) {
      setStatus(
        'Business name and owner name must each have at least 2 characters.',
        'error',
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus('Please enter a valid email address.', 'error');
      return;
    }
    if (!password) {
      setStatus('Please enter your password.', 'error');
      return;
    }
    if (workspace) {
      const unmetRule = passwordRules.find((rule) => !rule.test(password));
      if (unmetRule) {
        setStatus(`Password requirement not met: ${unmetRule.label}.`, 'error');
        return;
      }
    }

    setLoading(true);
    setNotice('');
    try {
      const trimmedEmail = email.trim().toLowerCase();
      if (workspace) {
        const res = await registerStart({
          email: trimmedEmail,
          password,
          name: owner.trim(),
          businessName: business.trim(),
        });
        setEmail(res.email || trimmedEmail);
        setOtp('');
        setExpiryLeft(res.expiresInSeconds || 600);
        setCooldownLeft(res.resendCooldownSeconds || 60);
        setStep('verify-email');
        setStatus('We sent a 6-digit verification code to your email.', 'info');
      } else {
        const data = await login({ email: trimmedEmail, password }, remember);
        saveWorkspace(data.workspace.name);
        saveAccount(data.user);
        router.replace('/school-dashboard');
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(
          String(error.data?.email || email.trim().toLowerCase()),
        );
      }
      setStatus(
        error instanceof Error ? error.message : 'Unable to sign in.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }

  async function submitVerifyEmail() {
    if (loading) return;
    if (expiryLeft <= 0) {
      setStatus(
        'This verification code has expired. Please resend a new code.',
        'error',
      );
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setStatus('Please enter the 6-digit verification code.', 'error');
      return;
    }
    setLoading(true);
    setNotice('');
    try {
      const data = await verifyEmailOtp(
        { email: email.trim().toLowerCase(), otp: otp.trim() },
        true,
      );
      saveWorkspace(data.workspace.name);
      saveAccount(data.user);
      router.replace('/school-dashboard');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'OTP_EXPIRED')
        setExpiryLeft(0);
      setStatus(
        error instanceof Error ? error.message : 'Verification failed.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification(targetEmail = email) {
    if (loading || cooldownLeft > 0) return;
    setLoading(true);
    setNotice('');
    try {
      const res = await resendVerificationOtp(targetEmail.trim().toLowerCase());
      setEmail(targetEmail.trim().toLowerCase());
      setOtp('');
      setExpiryLeft(res.expiresInSeconds || 600);
      setCooldownLeft(res.resendCooldownSeconds || 60);
      setStep('verify-email');
      setStatus('A new 6-digit verification code has been sent.', 'success');
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'OTP_COOLDOWN' &&
        error.data?.retryAfterSeconds
      ) {
        setCooldownLeft(Number(error.data.retryAfterSeconds));
      }
      setStatus(
        error instanceof Error ? error.message : 'Could not resend code.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }

  async function submitForgotPassword() {
    if (loading) return;
    const trimmed = resetEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus('Please enter a valid email address.', 'error');
      return;
    }
    setLoading(true);
    setNotice('');
    try {
      const res = await forgotPassword(trimmed);
      setResetEmail(res.email || trimmed);
      setOtp('');
      setExpiryLeft(res.expiresInSeconds || 600);
      setCooldownLeft(res.resendCooldownSeconds || 60);
      setStep('verify-reset-otp');
      setStatus(
        'If an account exists, a 6-digit reset code has been sent.',
        'info',
      );
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : 'Unable to send reset code.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendReset() {
    if (loading || cooldownLeft > 0) return;
    setLoading(true);
    setNotice('');
    try {
      const res = await resendResetOtp(resetEmail.trim().toLowerCase());
      setOtp('');
      setExpiryLeft(res.expiresInSeconds || 600);
      setCooldownLeft(res.resendCooldownSeconds || 60);
      setStatus('A new password reset code has been sent.', 'success');
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'OTP_COOLDOWN' &&
        error.data?.retryAfterSeconds
      ) {
        setCooldownLeft(Number(error.data.retryAfterSeconds));
      }
      setStatus(
        error instanceof Error ? error.message : 'Could not resend code.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }

  async function submitVerifyResetOtp() {
    if (loading) return;
    if (expiryLeft <= 0) {
      setStatus(
        'This reset code has expired. Please request a new code.',
        'error',
      );
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setStatus('Please enter the 6-digit verification code.', 'error');
      return;
    }
    setLoading(true);
    setNotice('');
    try {
      const res = await verifyResetOtp({
        email: resetEmail.trim().toLowerCase(),
        otp: otp.trim(),
      });
      setResetToken(res.resetToken);
      setNewPassword('');
      setConfirmPassword('');
      setStep('reset-password');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'OTP_EXPIRED')
        setExpiryLeft(0);
      setStatus(
        error instanceof Error ? error.message : 'Invalid reset code.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }

  async function submitResetPassword() {
    if (loading) return;
    const unmetRule = passwordRules.find((rule) => !rule.test(newPassword));
    if (unmetRule) {
      setStatus(`Password requirement not met: ${unmetRule.label}.`, 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus('Passwords do not match.', 'error');
      return;
    }
    setLoading(true);
    setNotice('');
    try {
      await resetPassword({
        email: resetEmail.trim().toLowerCase(),
        resetToken,
        newPassword,
      });
      setResetToken('');
      setStep('reset-done');
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : 'Unable to reset password.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }

  const noticeStyle =
    noticeTone === 'error'
      ? [s.notice, s.noticeError]
      : noticeTone === 'success'
        ? [s.notice, s.noticeSuccess]
        : s.notice;

  if (step === 'verify-email' || step === 'verify-reset-otp') {
    const isReset = step === 'verify-reset-otp';
    const target = isReset ? resetEmail : email;
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          style={s.safe}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={s.page}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable
              accessibilityRole="button"
              style={s.back}
              onPress={() => {
                setNotice('');
                setStep(isReset ? 'forgot-password' : 'main');
              }}
            >
              <Ionicons name="arrow-back" size={22} color={blue} />
              <Text style={s.backText}>
                {isReset ? 'Change Email' : 'Back'}
              </Text>
            </Pressable>
            <View style={[s.content, s.middle]}>
              <Text accessibilityRole="header" style={[s.title, s.centered]}>
                {isReset ? 'Verify Reset Code' : 'Verify Your Email'}
              </Text>
              <Text style={[s.subtitle, s.centered]}>
                Enter the 6-digit code sent to {target}
              </Text>
              <View style={s.expiryPill}>
                <Text
                  style={[
                    s.expiryText,
                    expiryLeft <= 0 && { color: '#b91c1c' },
                  ]}
                >
                  {expiryLeft <= 0
                    ? 'Code expired'
                    : `Expires in ${formatCountdown(expiryLeft)}`}
                </Text>
              </View>
              <View style={s.form}>
                <View style={s.field}>
                  <Text style={[s.label, s.labelRow]}>6-digit code</Text>
                  <View style={[s.inputWrap, otpFocused && s.focused]}>
                    <TextInput
                      accessibilityLabel="Verification code"
                      style={[s.input, s.otpInput]}
                      placeholder="000000"
                      placeholderTextColor={placeholderColor}
                      selectionColor={selectionColor}
                      cursorColor={blue}
                      underlineColorAndroid="transparent"
                      value={otp}
                      onChangeText={(val) =>
                        setOtp(val.replace(/\D/g, '').slice(0, 6))
                      }
                      keyboardType="number-pad"
                      maxLength={6}
                      autoComplete="one-time-code"
                      onFocus={() => setOtpFocused(true)}
                      onBlur={() => setOtpFocused(false)}
                    />
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  style={[
                    s.primary,
                    (loading || expiryLeft <= 0 || otp.length !== 6) && {
                      opacity: 0.65,
                    },
                  ]}
                  disabled={loading || expiryLeft <= 0 || otp.length !== 6}
                  onPress={isReset ? submitVerifyResetOtp : submitVerifyEmail}
                >
                  <Text style={s.primaryText}>
                    {loading
                      ? 'Verifying...'
                      : isReset
                        ? 'Verify Code'
                        : 'Verify & Activate'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  style={s.resendBtn}
                  disabled={loading || cooldownLeft > 0}
                  onPress={
                    isReset
                      ? handleResendReset
                      : () => handleResendVerification(email)
                  }
                >
                  <Text
                    style={[s.link, cooldownLeft > 0 && { color: '#94a3b8' }]}
                  >
                    {cooldownLeft > 0
                      ? `Resend code in ${cooldownLeft}s`
                      : 'Resend code'}
                  </Text>
                </Pressable>
              </View>
              {!!notice && (
                <View style={noticeStyle}>
                  <Text accessibilityRole="alert" style={s.noticeText}>
                    {notice}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (step === 'forgot-password') {
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          style={s.safe}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={s.page}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable
              accessibilityRole="button"
              style={s.back}
              onPress={() => {
                setNotice('');
                setStep('main');
              }}
            >
              <Ionicons name="arrow-back" size={22} color={blue} />
              <Text style={s.backText}>Back to Login</Text>
            </Pressable>
            <View style={[s.content, s.middle]}>
              <Text accessibilityRole="header" style={[s.title, s.centered]}>
                Forgot Password
              </Text>
              <Text style={[s.subtitle, s.centered]}>
                Enter your email and we&apos;ll send a 6-digit password reset
                code.
              </Text>
              <View style={s.form}>
                <Field
                  label="Email"
                  placeholder="name@school.edu"
                  value={resetEmail}
                  onChange={setResetEmail}
                  email
                />
                <Pressable
                  accessibilityRole="button"
                  style={[s.primary, loading && { opacity: 0.7 }]}
                  disabled={loading}
                  onPress={submitForgotPassword}
                >
                  <Text style={s.primaryText}>
                    {loading ? 'Sending...' : 'Send Reset Code'}
                  </Text>
                </Pressable>
              </View>
              {!!notice && (
                <View style={noticeStyle}>
                  <Text accessibilityRole="alert" style={s.noticeText}>
                    {notice}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (step === 'reset-password') {
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          style={s.safe}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={[s.page, s.centeredPage]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={s.content}>
              <Text accessibilityRole="header" style={[s.title, s.centered]}>
                New Password
              </Text>
              <Text style={[s.subtitle, s.centered]}>
                Choose a strong new password for {resetEmail}.
              </Text>
              <View style={s.form}>
                <Field
                  newPassword
                  label="New Password"
                  placeholder="Create a strong password"
                  value={newPassword}
                  onChange={setNewPassword}
                  trackPassword
                  password
                />
                <Field
                  newPassword
                  label="Confirm Password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  password
                />
                <Pressable
                  accessibilityRole="button"
                  style={[s.primary, loading && { opacity: 0.7 }]}
                  disabled={loading}
                  onPress={submitResetPassword}
                >
                  <Text style={s.primaryText}>
                    {loading ? 'Updating...' : 'Update Password'}
                  </Text>
                </Pressable>
              </View>
              {!!notice && (
                <View style={noticeStyle}>
                  <Text accessibilityRole="alert" style={s.noticeText}>
                    {notice}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (step === 'reset-done') {
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView contentContainerStyle={[s.page, s.centeredPage]}>
          <View style={s.content}>
            <Text accessibilityRole="header" style={[s.title, s.centered]}>
              Password Updated
            </Text>
            <Text style={[s.subtitle, s.centered]}>
              Your password has been reset successfully. You can now sign in
              with your new password.
            </Text>
            <View style={s.form}>
              <Pressable
                accessibilityRole="button"
                style={s.primary}
                onPress={() => {
                  setNotice('');
                  setPassword('');
                  setStep('main');
                }}
              >
                <Text style={s.primaryText}>
                  Continue to Login
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={s.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[s.page, !workspace && s.centeredPage]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {workspace && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to login"
              style={s.back}
              onPress={() => router.replace('/')}
            >
              <Ionicons name="arrow-back" size={22} color={blue} />
              <Text style={s.backText}>Create Workspace</Text>
            </Pressable>
          )}
          <View style={s.content}>
            {!workspace && (
              <Image
                source={require('../../assets/images/logo.png')}
                style={s.brand}
                contentFit="contain"
                accessibilityLabel="Smart CRM"
              />
            )}
            <Text
              accessibilityRole="header"
              style={[s.title, !workspace && s.centered]}
            >
              {workspace ? 'Workspace Setup' : 'Welcome Back'}
            </Text>
            <Text style={[s.subtitle, !workspace && s.centered]}>
              {workspace
                ? 'Set up your school with Gym and Barber services included.'
                : 'Sign in to manage your school, team and services.'}
            </Text>
            <View style={s.form}>
              {workspace && (
                <>
                  <Field
                    label="School Name"
                    placeholder="Sunrise School"
                    value={business}
                    onChange={setBusiness}
                  />
                  <Field
                    label="Owner Name"
                    placeholder="Your full name"
                    value={owner}
                    onChange={setOwner}
                  />
                </>
              )}
              <Field
                label="Email"
                placeholder={
                  workspace ? 'name@business.com' : 'name@school.edu'
                }
                value={email}
                onChange={setEmail}
                email
              />
              <Field
                newPassword={workspace}
                label="Password"
                placeholder={
                  workspace ? 'Create a strong password' : 'Enter your password'
                }
                value={password}
                onChange={setPassword}
                trackPassword={workspace}
                password
                action={
                  !workspace && (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={8}
                      onPress={() => {
                        setResetEmail(email.trim());
                        setNotice('');
                        setStep('forgot-password');
                      }}
                    >
                      <Text style={s.link}>Forgot password?</Text>
                    </Pressable>
                  )
                }
              />
              {workspace && (
                <View style={s.moduleSection}>
                  <Text style={s.label}>Included services</Text>
                  {[
                    {
                      name: 'School',
                      icon: 'school-outline' as const,
                      detail: 'Students, admission, fees and timetable',
                    },
                    {
                      name: 'Gym',
                      icon: 'barbell-outline' as const,
                      detail: 'Training sessions for students',
                    },
                    {
                      name: 'Barber',
                      icon: 'cut-outline' as const,
                      detail: 'Clients, appointments and services',
                    },
                  ].map((item) => (
                    <View key={item.name} style={s.included}>
                      <Ionicons name={item.icon} size={24} color={blue} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={s.moduleTitle}>{item.name}</Text>
                        <Text style={s.moduleDescription}>{item.detail}</Text>
                      </View>
                      <Text style={s.includedBadge}>Included</Text>
                    </View>
                  ))}
                  <Text style={s.moduleDescription}>
                    One overview, alerts and reports page for all services.
                  </Text>
                </View>
              )}
              {!workspace && (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: remember }}
                  onPress={() => setRemember(!remember)}
                  style={s.remember}
                >
                  <View
                    style={[
                      s.checkbox,
                      remember && { backgroundColor: blue, borderColor: blue },
                    ]}
                  >
                    {remember && (
                      <Ionicons name="checkmark" size={14} color="white" />
                    )}
                  </View>
                  <Text style={s.rememberText}>Remember me</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  s.primary,
                  pressed && { opacity: 0.8 },
                ]}
                disabled={loading}
                onPress={submitMain}
              >
                <Text style={s.primaryText}>
                  {loading
                    ? 'Please wait...'
                    : workspace
                      ? 'Continue & Verify Email'
                      : 'Login'}
                </Text>
              </Pressable>
            </View>
            {!!notice && (
              <View style={noticeStyle}>
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={s.noticeText}
                >
                  {notice}
                </Text>
                {!!unverifiedEmail && (
                  <Pressable
                    onPress={() => handleResendVerification(unverifiedEmail)}
                    style={{ marginTop: 8 }}
                  >
                    <Text style={s.link}>Verify {unverifiedEmail} now</Text>
                  </Pressable>
                )}
              </View>
            )}
            {!workspace && (
              <View style={s.footer}>
                <Text style={s.footerText}>Don’t have a workspace? </Text>
                <Pressable
                  accessibilityRole="link"
                  hitSlop={8}
                  onPress={() => router.push('./create-workspace')}
                >
                  <Text style={s.link}>Create one</Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  passwordToggle: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passwordRules: { marginTop: 10, gap: 8 },
  progressLabel: { fontSize: 13, color: '#52647d' },
  checks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  passwordRuleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  passwordRuleText: { fontSize: 13, color: '#52647d' },
  passwordRuleMet: { color: '#15803d', fontWeight: '600' },
  moduleSection: { gap: 12, marginBottom: 22 },
  included: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#edf4ff',
    flexWrap: 'wrap',
  },
  includedBadge: { fontSize: 12, fontWeight: '600', color: blue },
  moduleTitle: { fontSize: 16, fontWeight: '600', color: '#22324b' },
  moduleDescription: { fontSize: 12, lineHeight: 18, color: '#66758c' },
  safe: { flex: 1, backgroundColor: '#ffffff' },
  page: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
  },
  centeredPage: { justifyContent: 'center', paddingTop: 32 },
  content: { width: '100%', maxWidth: 430 },
  // Bottom padding balances the back button so the form sits mid-screen.
  middle: { flexGrow: 1, justifyContent: 'center', paddingBottom: 40 },
  centered: { textAlign: 'center' },
  brand: { alignSelf: 'center', width: 88, height: 88, marginBottom: 20 },
  title: {
    fontSize: 27,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  subtitle: { fontSize: 16, lineHeight: 23, color: '#52606d' },
  form: { marginTop: 28 },
  field: { marginBottom: 18 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 8,
    marginBottom: 6,
  },
  label: { fontSize: 15, fontWeight: '500', color: '#1e293b' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  focused: { borderColor: blue },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: '#0f172a',
    textAlignVertical: 'center',
    // Hides the browser's own outline; the wrapper border shows focus.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  otpInput: {
    textAlign: 'center',
    letterSpacing: 8,
    fontSize: 22,
    fontWeight: '600',
  },
  expiryPill: {
    alignSelf: 'center',
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f0f5ff',
    borderWidth: 1,
    borderColor: '#d0e0ff',
  },
  expiryText: { fontSize: 12, fontWeight: '600', color: blue },
  resendBtn: { marginTop: 16, alignSelf: 'center', paddingVertical: 8 },
  link: { color: blue, fontSize: 15, fontWeight: '600' },
  remember: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    marginTop: -8,
    marginBottom: 14,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: '#94a3b8',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: { fontSize: 15, flex: 1, color: '#1e293b' },
  primary: {
    backgroundColor: blue,
    minHeight: 50,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryText: { color: 'white', fontSize: 17, fontWeight: '600' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 24,
  },
  footerText: { fontSize: 15, color: '#52606d' },
  back: {
    width: '100%',
    maxWidth: 430,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  backText: { color: blue, fontSize: 17, fontWeight: '600' },
  notice: {
    marginTop: 16,
    backgroundColor: '#eff5ff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  noticeError: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  noticeSuccess: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  noticeText: { color: '#1f2937', fontSize: 14, lineHeight: 20 },
});
