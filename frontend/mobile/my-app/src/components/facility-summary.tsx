import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View, StyleSheet } from 'react-native';
import type { overview } from '@/api/workspace';
import { Text } from './responsive-text';
import { u, blue, muted } from './mobile-ui';

export default function FacilitySummary({
  records,
}: {
  records?: Awaited<ReturnType<typeof overview>>;
}) {
  const cards = [
    {
      label: 'Students',
      count: records?.students.length,
      icon: 'people-outline',
      route: '/students',
    },
    {
      label: 'Gym sessions',
      count: records?.training.length,
      icon: 'barbell-outline',
      route: '/gym-training',
    },
    {
      label: 'Active student visits',
      count: records?.visits.filter((b) => ['CONFIRMED', 'IN_PROGRESS'].includes(b.status))
        .length,
      icon: 'cut-outline',
      route: '/barber/student-visits',
    },
  ] as const;
  return (
    <View style={[u.row, { alignItems: 'stretch' }]}>
      {cards.filter(item => item.route === '/students' ||
        (item.route === '/gym-training' ? records?.access.gym : records?.access.barber)).map((item) => (
        <Pressable
          key={item.label}
          accessibilityRole="button"
          accessibilityLabel={item.label + ', ' + (item.count ?? 'Loading')}
          onPress={() => router.push(item.route)}
          style={({ pressed }) => [
            s.tile,
            pressed && { backgroundColor: '#ebf3ff' },
          ]}
        >
          <View style={[u.row, { justifyContent: 'space-between' }]}>
            <Ionicons name={item.icon} size={22} color={blue} />
            <Ionicons name="chevron-forward" size={14} color={muted} />
          </View>
          <Text style={[u.heading, { flex: 0, fontSize: 23, marginTop: 9 }]}>
            {item.count ?? '—'}
          </Text>
          <Text style={[u.note, { fontSize: 13 }]}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  tile: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#dce6f3',
    backgroundColor: 'white',
    gap: 3,
  },
});
