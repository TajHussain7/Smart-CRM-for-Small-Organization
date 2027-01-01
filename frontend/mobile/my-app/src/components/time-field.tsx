import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from './responsive-text';

type Period = 'AM' | 'PM';
const hours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const minutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const two = (n: number) => String(n).padStart(2, '0');

export const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Pick a time by tapping. The value stays in 24-hour form, for example "18:30". */
export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [startPeriod, setStartPeriod] = useState<Period>('PM');
  const chosen = validTime(value);
  const [hour24, minute] = chosen ? value.split(':').map(Number) : [-1, 0];
  const hour = chosen ? hour24 % 12 || 12 : 0;
  const period: Period = !chosen ? startPeriod : hour24 < 12 ? 'AM' : 'PM';
  // A time saved elsewhere can fall between the 5-minute steps. Keep it selectable.
  const steps = minutes.includes(minute) ? minutes : [...minutes, minute].sort((a, b) => a - b);
  const text = chosen ? `${hour}:${two(minute)} ${period}` : '';

  function pick(nextHour: number, nextMinute: number, nextPeriod: Period) {
    onChange(two((nextHour % 12) + (nextPeriod === 'PM' ? 12 : 0)) + ':' + two(nextMinute));
  }
  const chip = (name: string, title: string, active: boolean, press: () => void, disabled = false) => (
    <Pressable
      key={name}
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: active, disabled }}
      disabled={disabled}
      style={[s.chip, active && s.active, disabled && { opacity: 0.45 }]}
      onPress={press}
    >
      <Text style={{ color: active ? 'white' : '#16355e', fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: text || 'Choose time' }}
        accessibilityState={{ expanded: open }}
        style={s.field}
        onPress={() => {
          Keyboard.dismiss();
          setOpen((current) => !current);
        }}
      >
        <Text>{text || label}</Text>
        <Ionicons name="time-outline" size={21} color="#0754d5" />
      </Pressable>
      {open && (
        <View style={s.panel}>
          <View style={s.row}>
            {(['AM', 'PM'] as const).map((p) =>
              chip(p, p, period === p, () => {
                setStartPeriod(p);
                if (chosen) pick(hour, minute, p);
              }),
            )}
          </View>
          <Text style={s.heading}>Hour</Text>
          <View style={s.row}>
            {hours.map((h) =>
              chip('Hour ' + h, String(h), hour === h, () => pick(h, minute, period)),
            )}
          </View>
          <Text style={s.heading}>Minutes</Text>
          <View style={s.row}>
            {steps.map((m) =>
              chip('Minute ' + two(m), ':' + two(m), chosen && minute === m, () => {
                pick(hour, m, period);
                setOpen(false);
              }, !chosen),
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Done choosing time"
            style={s.done}
            onPress={() => setOpen(false)}
          >
            <Text style={s.doneText}>Done</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#d7e1ef',
    borderRadius: 12,
    backgroundColor: 'white',
  },
  panel: { marginTop: 8, backgroundColor: '#f5f8fe', borderRadius: 14, padding: 10, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexGrow: 1,
    flexBasis: '14%',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dce5f1',
    backgroundColor: 'white',
  },
  active: { backgroundColor: '#0754d5', borderColor: '#0754d5' },
  heading: { fontSize: 13, fontWeight: '600', color: '#34486e' },
  done: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: '#0754d5', fontWeight: '600' },
});
