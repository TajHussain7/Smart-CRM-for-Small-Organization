import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/responsive-text';
import { u, blue, muted } from '@/components/mobile-ui';

// The same three views as GYM_TABS in the web app.
const tabs = [
  { id: 'sessions', label: 'Training Sessions', icon: 'calendar-outline', href: '/gym-training' },
  { id: 'book', label: 'Book Session', icon: 'barbell-outline', href: '/gym-training?tab=book' },
  { id: 'members', label: 'Members', icon: 'people-outline', href: '/gym-members' },
] as const;
export type GymTab = (typeof tabs)[number]['id'];

export const openGymTab = (id: GymTab) =>
  router.replace(tabs.find((tab) => tab.id === id)!.href as Href);

export function GymTabs({ current, note }: { current: GymTab; note: string }) {
  return (
    <View style={{ gap: 12 }}>
      <Text style={u.note}>{note}</Text>
      <View style={s.tabs}>
        {tabs.map((tab) => {
          const active = tab.id === current;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              style={[s.tab, active && u.active]}
              onPress={() => {
                if (!active) openGymTab(tab.id);
              }}
            >
              <Ionicons name={tab.icon} size={18} color={active ? blue : muted} />
              <Text style={[active ? u.link : u.option, s.label]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8 },
  tab: {
    flex: 1,
    minHeight: 62,
    gap: 4,
    paddingHorizontal: 4,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#d9e3f1',
    backgroundColor: 'white',
  },
  label: { fontSize: 13, textAlign: 'center' },
});
