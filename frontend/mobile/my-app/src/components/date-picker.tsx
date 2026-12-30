import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { localDay } from '@/api/workspace';
import { Text } from './responsive-text';

export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value || 'Choose date' }}
        accessibilityState={{ expanded: open }}
        style={s.field}
        onPress={() => setOpen((current) => !current)}
      >
        <Text>{value || label}</Text>
        <Ionicons name="calendar-outline" size={21} color="#0754d5" />
      </Pressable>
      {open && (
        <Calendar
          selected={value ? new Date(value + 'T00:00:00') : null}
          onSelect={(day) => {
            onChange(localDay(day));
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}

function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: first + count }, (_, i) =>
    i < first ? null : new Date(year, month, i - first + 1),
  );
}

export function Calendar({
  futureOnly = false,
  selected,
  onSelect,
}: {
  futureOnly?: boolean;
  selected: Date | null;
  onSelect: (day: Date) => void;
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [cursor, setCursor] = useState(() => selected ?? today);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const canGoBack = !futureOnly || new Date(year, month, 1) > today;
  const changeMonth = (offset: number) => setCursor(new Date(year, month + offset, 1));

  return (
    <View style={s.calendar}>
      <View style={s.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          disabled={!canGoBack}
          style={s.monthButton}
          onPress={() => changeMonth(-1)}
        >
          <Ionicons name="chevron-back" size={21} color={canGoBack ? '#0754d5' : '#c3ccda'} />
        </Pressable>
        <Text style={s.heading}>
          {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={s.monthButton}
          onPress={() => changeMonth(1)}
        >
          <Ionicons name="chevron-forward" size={21} color="#0754d5" />
        </Pressable>
      </View>
      <View style={s.days}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((name) => (
          <View key={name} style={s.day}>
            <Text style={s.weekday}>{name}</Text>
          </View>
        ))}
        {monthDays(year, month).map((day, index) => {
          if (!day) return <View key={index} style={s.day} />;
          const active = selected?.getTime() === day.getTime();
          const past = futureOnly && day < today;
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={day.toDateString()}
              accessibilityState={{ selected: active, disabled: past }}
              disabled={past}
              style={[s.day, active && s.chosenDay]}
              onPress={() => onSelect(day)}
            >
              <Text style={{ color: active ? 'white' : past ? '#99a5ba' : '#16355e' }}>
                {day.getDate()}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
  calendar: { marginBottom: 14, backgroundColor: '#f5f8fe', borderRadius: 14, padding: 4 },
  monthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  monthButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { width: '14.28%', minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  chosenDay: { backgroundColor: '#0754d5', borderRadius: 12 },
  heading: { fontSize: 12, fontWeight: '600', color: '#34486e' },
  weekday: { fontSize: 10, color: '#8494af', marginTop: 3 },
});
