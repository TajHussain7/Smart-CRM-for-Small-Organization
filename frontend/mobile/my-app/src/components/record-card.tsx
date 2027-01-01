import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './responsive-text';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function readable(value: string) {
  return value.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

export function displayDate(date: Date) {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function RecordCard({
  title,
  status,
  subtitle,
  details,
  children,
}: {
  title: string;
  status: string;
  subtitle: string;
  details: readonly (readonly [IconName, string])[];
  children: ReactNode;
}) {
  const [color, backgroundColor] =
    ['ACTIVE', 'COMPLETED'].includes(status.toUpperCase()) ? ['#116544', '#def7ec'] :
    ['CANCELLED', 'EXPIRED', 'NO_SHOW'].includes(status.toUpperCase()) ? ['#a33136', '#fff0ef'] :
    status === 'IN_PROGRESS' ? ['#895000', '#fff3d6'] : ['#124fa8', '#eaf2ff'];

  return (
    <View style={s.card}>
      <View style={s.header}>
        <View style={s.identity}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.subtitle}>{subtitle}</Text>
        </View>
        <View style={[s.badge, { backgroundColor }]}>
          <Text style={[s.status, { color }]}>{readable(status)}</Text>
        </View>
      </View>
      <View style={s.details}>
        {details.map(([icon, label]) => (
          <View key={icon} style={s.line}>
            <Ionicons name={icon} color="#436597" size={17} />
            <Text style={s.label}>{label}</Text>
          </View>
        ))}
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    padding: 16,
    gap: 14,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d9e4f3',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 10,
  },
  identity: { flexGrow: 1, flexBasis: 145, gap: 4 },
  title: { color: '#142f55', fontWeight: '700', fontSize: 17 },
  subtitle: { color: '#506582', fontSize: 14 },
  badge: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 20 },
  status: { fontWeight: '600', fontSize: 12 },
  details: { backgroundColor: '#f4f8fe', borderRadius: 10, padding: 12, gap: 9 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  label: { color: '#294366', fontSize: 14, flex: 1 },
});
