import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { request } from '@/api/client';
import { save } from '@/api/workspace';
import { useLive } from './live-data';
import { Text, TextInput } from './responsive-text';
import {
  blue,
  ink,
  muted,
  RefreshButton,
  u,
  type SymbolName,
} from './mobile-ui';

const categories = [
  'attendance',
  'fees',
  'membership',
  'appointments',
] as const;
type Category = (typeof categories)[number];
type Rule = {
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  delayMinutes?: number;
  daysBefore?: number[];
  hoursBefore?: number[];
  overdueEnabled?: boolean;
  expiredEnabled?: boolean;
};
type Settings = {
  settings: Record<Category, Rule>;
  meta: { isOwner: boolean; organizationName: string; provider: string; timezone: string; defaultCountryCode: string };
};
const load = () => request<Settings>('/alerts/settings');
const details: Record<
  Category,
  {
    title: string;
    icon: SymbolName;
    caption: string;
    unit: string;
    field: 'delayMinutes' | 'daysBefore' | 'hoursBefore';
    min: number;
    max: number;
    presets: number[];
  }
> = {
  attendance: {
    title: 'Attendance',
    icon: 'school-outline',
    caption: 'Delay after an absence is marked',
    unit: 'min',
    field: 'delayMinutes',
    min: 0,
    max: 1440,
    presets: [0, 5, 10, 15, 30, 60],
  },
  fees: {
    title: 'School fees',
    icon: 'wallet-outline',
    caption: 'Days before the due date',
    unit: 'day',
    field: 'daysBefore',
    min: 0,
    max: 60,
    presets: [0, 1, 3, 5, 7, 14],
  },
  membership: {
    title: 'Gym membership',
    icon: 'barbell-outline',
    caption: 'Days before membership expires',
    unit: 'day',
    field: 'daysBefore',
    min: 0,
    max: 90,
    presets: [0, 1, 3, 7, 14, 30],
  },
  appointments: {
    title: 'Appointments',
    icon: 'calendar-outline',
    caption: 'Hours before a barber appointment or training session',
    unit: 'hr',
    field: 'hoursBefore',
    min: 1,
    max: 168,
    presets: [1, 2, 6, 12, 24, 48],
  },
};
function times(rule: Rule, key: Category) {
  const value = rule[details[key].field];
  return typeof value === 'number' ? [value] : (value ?? []);
}
function timing(key: Category, n: number) {
  if (n === 0)
    return key === 'attendance'
      ? 'Immediately'
      : key === 'fees'
        ? 'On due date'
        : 'On expiry';
  const unit = details[key].unit;
  return n + ' ' + unit + (unit === 'day' && n !== 1 ? 's' : '');
}
function summary(key: Category, rule: Rule) {
  if (!rule.whatsappEnabled && !rule.emailEnabled) return 'Delivery off';
  const values = times(rule, key);
  const parts = values.filter((n) => n > 0).map((n) => timing(key, n));
  const labels = parts.length
    ? [parts.join(', ') + (key === 'attendance' ? ' after absence' : ' before')]
    : [];
  if (values.includes(0)) labels.push(timing(key, 0));
  if (rule.overdueEnabled) labels.push('Overdue');
  if (rule.expiredEnabled) labels.push('Expired');
  return labels.join(' · ') || 'No reminders scheduled';
}
function Toggle({
  title,
  icon,
  checked,
  disabled,
  toggle,
}: {
  title: string;
  icon: SymbolName;
  checked: boolean;
  disabled: boolean;
  toggle: (value: boolean) => void;
}) {
  return (
    <View style={[u.row, { minHeight: 48 }]}>
      <Ionicons name={icon} size={21} color={checked ? blue : muted} />
      <Text style={[u.option, { flex: 1, fontSize: 16 }]}>{title}</Text>
      <Switch
        accessibilityLabel={title}
        value={checked}
        disabled={disabled}
        onValueChange={toggle}
        trackColor={{ false: '#cdd7e5', true: blue }}
        thumbColor="white"
      />
    </View>
  );
}
export function ReminderSettings({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const { data, refresh, loading, saving, submit, error } = useLive(load);
  const [selected, setSelected] = useState<Category | null>(null);
  const [draft, setDraft] = useState<Partial<Rule>>({});
  const [custom, setCustom] = useState('');
  const [discard, setDiscard] = useState(false);
  const [notice, setNotice] = useState('');
  const key = selected ?? 'attendance';
  const info = details[key];
  const saved = data?.settings[key];
  const owner = !!data?.meta.isOwner;
  const rule = { ...saved, ...(owner ? draft : {}) } as Rule;
  const values = times(rule, key);
  const choices = [...new Set([...info.presets, ...values])].sort(
    (a, b) => a - b,
  );
  const blocked = !owner || saving || loading;
  const changed = owner && Object.keys(draft).length > 0;
  const number = Number(custom);
  const invalid =
    custom !== '' &&
    (!/^\d+$/.test(custom) || number < info.min || number > info.max);
  const full = key !== 'attendance' && values.length >= 10;
  const duplicate = custom !== '' && values.includes(number);
  function change<K extends keyof Rule>(field: K, value: Rule[K]) {
    if (blocked) return;
    setDiscard(false);
    const next = { ...draft, [field]: value };
    if (JSON.stringify(saved?.[field]) === JSON.stringify(value))
      delete next[field];
    setDraft(next);
  }
  function choose(n: number) {
    if (key === 'attendance') change('delayMinutes', n);
    else {
      const next = values.includes(n)
        ? values.filter((v) => v !== n)
        : [...values, n];
      if (next.length > 10) return;
      change(
        key === 'fees' || key === 'membership' ? 'daysBefore' : 'hoursBefore',
        next.sort((a, b) => b - a),
      );
    }
    setCustom('');
  }
  function reset() {
    setDraft({});
    setCustom('');
    setDiscard(false);
  }
  function back() {
    if (saving) return;
    if (!selected) {
      onClose();
      return;
    }
    if (owner && (changed || custom)) {
      setDiscard(true);
      return;
    }
    reset();
    setSelected(null);
  }
  async function commit() {
    if (blocked || !changed || custom) return;
    let changes = '';
    const ok = await submit(async () => {
      const result = await save<{ reconciled: { cancelled: number; rescheduled: number } }>(
        '/alerts/settings', { [key]: draft }, 'PATCH',
      );
      const { cancelled, rescheduled } = result.reconciled;
      if (cancelled || rescheduled) {
        changes = ' Pending reminders: ' + rescheduled + ' rescheduled, ' + cancelled + ' cancelled.';
      }
    }, '');
    if (ok) {
      reset();
      setNotice(info.title + ' reminders saved.' + changes);
      setSelected(null);
      onSaved();
    }
  }
  return (
    <Modal visible animationType="slide" onRequestClose={back}>
      <SafeAreaView style={u.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={u.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                selected ? 'Back to reminders' : 'Back to alerts'
              }
              onPress={back}
              disabled={saving}
              style={u.touch}
            >
              <Ionicons name="arrow-back" size={23} color={blue} />
            </Pressable>
            <Text accessibilityRole="header" style={u.heading}>
              {selected ? info.title : 'Reminder settings'}
            </Text>
            {!selected && (
              <RefreshButton busy={loading} onPress={() => void refresh()} />
            )}
          </View>
          <ScrollView
            key={key + String(!!selected)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[u.content, { gap: 14 }]}
          >
            {loading && !data && <ActivityIndicator color={blue} />}
            {!!notice && !selected && (
              <Text accessibilityLiveRegion="polite" style={s.success}>
                {notice}
              </Text>
            )}
            {!!error && (
              <View style={[u.card, { gap: 10 }]}>
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
                <Pressable onPress={refresh}>
                  <Text style={u.link}>Reload settings</Text>
                </Pressable>
              </View>
            )}
            {data && !owner && (
              <View style={[u.row, u.card]}>
                <Ionicons name="lock-closed-outline" color={muted} size={20} />
                <Text style={u.note}>
                  Only the workspace owner can change these settings.
                </Text>
              </View>
            )}
            {data &&
              (!selected ? (
                <>
                  <View style={s.hero}>
                    <View style={u.row}>
                      <Ionicons
                        name="notifications-outline"
                        color="white"
                        size={23}
                      />
                      <Text style={s.heroName}>
                        {data.meta.organizationName}
                      </Text>
                    </View>
                    <View style={s.divider} />
                    <View style={u.row}>
                      {(['whatsappEnabled', 'emailEnabled'] as const).map(
                        (channel) => (
                          <View style={{ flex: 1, gap: 4 }} key={channel}>
                            <View style={[u.row, { gap: 6 }]}>
                              <Ionicons
                                name={
                                  channel === 'emailEnabled'
                                    ? 'mail-outline'
                                    : 'logo-whatsapp'
                                }
                                size={18}
                                color="white"
                              />
                              <Text style={s.heroLabel}>
                                {channel === 'emailEnabled'
                                  ? 'Email'
                                  : 'WhatsApp'}
                              </Text>
                            </View>
                            <Text style={s.count}>
                              {
                                categories.filter(
                                  (c) => data.settings[c][channel],
                                ).length
                              }{' '}
                              of {categories.length} enabled
                            </Text>
                          </View>
                        ),
                      )}
                    </View>
                  </View>
                  <Text style={u.note}>
                    {data.meta.timezone} / +{data.meta.defaultCountryCode}
                  </Text>
                  <Text style={u.note}>
                    {data.meta.provider === 'whatsapp'
                      ? 'WhatsApp uses Meta Cloud API.'
                      : 'WhatsApp is in test mode. No WhatsApp messages are sent.'}
                  </Text>
                  <Text style={u.title}>Reminder schedules</Text>
                  {categories.map((category) => {
                    const item = data.settings[category];
                    const config = details[category];
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={config.title}
                        key={category}
                        style={({ pressed }) => [
                          u.card,
                          u.row,
                          { padding: 14, opacity: pressed ? 0.7 : 1 },
                        ]}
                        onPress={() => {
                          setNotice('');
                          setSelected(category);
                        }}
                      >
                        <View style={s.icon}>
                          <Ionicons name={config.icon} color={blue} size={22} />
                        </View>
                        <View style={{ flex: 1, gap: 5 }}>
                          <Text style={u.title}>{config.title}</Text>
                          <Text style={u.note}>{summary(category, item)}</Text>
                          {(item.whatsappEnabled || item.emailEnabled) && (
                            <Text style={u.link}>
                              {[
                                item.whatsappEnabled && 'WhatsApp',
                                item.emailEnabled && 'Email',
                              ]
                                .filter(Boolean)
                                .join('  ·  ')}
                            </Text>
                          )}
                        </View>
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={muted}
                        />
                      </Pressable>
                    );
                  })}
                  <View style={u.row}>
                    <Ionicons name="time-outline" size={17} color={muted} />
                    <Text style={u.note}>
                      Workspace time zone · {data.meta.timezone}
                    </Text>
                  </View>
                  <Text style={u.note}>
                    WhatsApp mode · {data.meta.provider === 'whatsapp' ? 'Meta Cloud API' : 'Mock (test only)'}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={u.title}>Delivery channels</Text>
                  <View style={[u.card, { paddingVertical: 6 }]}>
                    <Toggle
                      title="WhatsApp"
                      icon="logo-whatsapp"
                      checked={rule.whatsappEnabled}
                      disabled={blocked}
                      toggle={(v) => change('whatsappEnabled', v)}
                    />
                    <View style={s.line} />
                    <Toggle
                      title="Email"
                      icon="mail-outline"
                      checked={rule.emailEnabled}
                      disabled={blocked}
                      toggle={(v) => change('emailEnabled', v)}
                    />
                  </View>
                  <Text style={u.title}>{info.caption}</Text>
                  <View style={[u.card, { gap: 14 }]}>
                    <View style={[u.row, { flexWrap: 'wrap', gap: 8 }]}>
                      {choices.map((n) => {
                        const active = values.includes(n);
                        const disabled = blocked || (full && !active);
                        return (
                          <Pressable
                            key={n}
                            accessibilityRole={
                              key === 'attendance' ? 'radio' : 'checkbox'
                            }
                            accessibilityLabel={timing(key, n)}
                            accessibilityState={{ checked: active, disabled }}
                            disabled={disabled}
                            style={[
                              s.chip,
                              active && s.selected,
                              full && !active && { opacity: 0.45 },
                            ]}
                            onPress={() => choose(n)}
                          >
                            {active && (
                              <Ionicons
                                name="checkmark"
                                size={16}
                                color={blue}
                              />
                            )}
                            <Text style={active ? u.link : u.option}>
                              {timing(key, n)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {owner && (
                      <>
                        <View style={u.row}>
                          <TextInput
                            accessibilityLabel="Custom timing"
                            style={s.input}
                            keyboardType="number-pad"
                            placeholder={
                              'Custom ' +
                              info.unit +
                              ' (' +
                              info.min +
                              '–' +
                              info.max +
                              ')'
                            }
                            placeholderTextColor={muted}
                            editable={!blocked && !full}
                            value={custom}
                            onChangeText={(v) => {
                              setCustom(v);
                              setDiscard(false);
                            }}
                          />
                          <Pressable
                            accessibilityRole="button"
                            disabled={
                              !custom || invalid || duplicate || blocked || full
                            }
                            onPress={() => choose(number)}
                            style={[
                              u.action,
                              { paddingHorizontal: 18 },
                              (!custom ||
                                invalid ||
                                duplicate ||
                                blocked ||
                                full) &&
                                s.disabled,
                            ]}
                          >
                            <Text style={u.actionText}>
                              {key === 'attendance' ? 'Set' : 'Add'}
                            </Text>
                          </Pressable>
                        </View>
                        {invalid ? (
                          <Text accessibilityRole="alert" style={s.error}>
                            Enter a whole number from {info.min} to {info.max}.
                          </Text>
                        ) : duplicate ? (
                          <Text style={u.note}>
                            This timing is already selected.
                          </Text>
                        ) : full ? (
                          <Text style={u.note}>
                            10 timings selected. Remove one to add another.
                          </Text>
                        ) : (
                          !!custom && (
                            <Text style={u.note}>
                              Apply the custom timing or clear it before saving.
                            </Text>
                          )
                        )}
                      </>
                    )}
                    {key === 'fees' && (
                      <Toggle
                        title="Overdue reminders"
                        icon="alert-circle-outline"
                        checked={!!rule.overdueEnabled}
                        disabled={blocked}
                        toggle={(v) => change('overdueEnabled', v)}
                      />
                    )}
                    {key === 'membership' && (
                      <Toggle
                        title="After expiry"
                        icon="hourglass-outline"
                        checked={!!rule.expiredEnabled}
                        disabled={blocked}
                        toggle={(v) => change('expiredEnabled', v)}
                      />
                    )}
                  </View>
                  <View style={[u.row, { alignItems: 'flex-start' }]}>
                    <Ionicons name="time-outline" size={20} color={blue} />
                    <Text style={u.note}>{summary(key, rule)}</Text>
                  </View>
                  {changed && (
                    <Text style={u.note}>
                      Saving applies to the whole workspace and may reschedule
                      or cancel pending reminders.
                    </Text>
                  )}
                </>
              ))}
          </ScrollView>
          {selected && owner && (
            <View style={s.footer}>
              {discard ? (
                <>
                  <Text style={u.title}>Discard unsaved changes?</Text>
                  <View style={u.row}>
                    <Pressable
                      style={[u.action, { flex: 1 }]}
                      onPress={() => setDiscard(false)}
                    >
                      <Text style={u.actionText}>Keep editing</Text>
                    </Pressable>
                    <Pressable
                      style={u.touch}
                      onPress={() => {
                        reset();
                        setSelected(null);
                      }}
                    >
                      <Text style={s.error}>Discard</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <View style={u.row}>
                  <Pressable
                    disabled={saving || (!changed && !custom)}
                    style={u.touch}
                    onPress={reset}
                  >
                    <Text style={u.link}>Reset</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={blocked || !changed || !!custom}
                    style={[
                      u.action,
                      { flex: 1 },
                      (blocked || !changed || !!custom) && s.disabled,
                    ]}
                    onPress={commit}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      color="white"
                      size={20}
                    />
                    <Text style={u.actionText}>
                      {saving ? 'Saving…' : 'Save changes'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  hero: { backgroundColor: blue, borderRadius: 18, padding: 18, gap: 15 },
  heroName: { color: 'white', fontSize: 19, fontWeight: '700' },
  heroLabel: { color: 'white', fontSize: 15, fontWeight: '600' },
  count: { color: '#eaf3ff', fontSize: 14 },
  divider: { height: 1, backgroundColor: '#ffffff45' },
  line: { height: 1, backgroundColor: '#e4eaf3' },
  icon: { backgroundColor: '#eaf2ff', borderRadius: 13, padding: 11 },
  chip: {
    minHeight: 42,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: '#dce4ef',
    gap: 4,
  },
  selected: { backgroundColor: '#eaf2ff', borderColor: '#77a7f2' },
  input: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: '#d6dfeb',
    borderRadius: 11,
    minHeight: 48,
    paddingHorizontal: 10,
    fontSize: 15,
    color: ink,
  },
  disabled: { backgroundColor: '#788ca9' },
  footer: {
    backgroundColor: 'white',
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
    borderColor: '#dce4ef',
  },
  error: { color: '#ae2034', fontWeight: '600' },
  success: {
    color: '#146a4a',
    backgroundColor: '#def6ec',
    padding: 12,
    borderRadius: 12,
  },
});
