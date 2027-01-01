import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';
import { Text } from './responsive-text';
import Icon from './school/school-icon';
import { useWorkspace } from './workspace-store';
import { subscription } from '@/api/subscription';
import { useLive } from './live-data';
import PlanBadge from './plan-badge';
const destinations = [
  ['Overview', 'dashboard', '/school-dashboard'],
  ['Students', 'students', '/students'],
  ['Student Admission', 'addPerson', '/admission'],
  ['Attendance Management', 'calendar', '/bulk-attendance'],
  ['Fee Management', 'fees', '/fee-management'],
  ['Timetable', 'calendar', '/teacher-timetable'],
  ['Teacher Attendance', 'calendar', '/teacher-attendance'],
  ['Gym Training', 'gym', '/gym-training'],
  ['Barber Management', 'calendar', '/barber/student-visits'],
  ['Barber Clients', 'people', '/barber/clients'],
  ['Client Appointments', 'calendar', '/barber/appointments'],
  ['Alerts', 'alerts', '/alerts'],
  ['Reports', 'reports', '/reports'],
  ['Subscription', 'fees', '/subscription'],
  ['Profile & Settings', 'profile', '/settings'],
];
export default function WorkspaceMenu({
  onClose,
}: {
  initialModule?: 'School' | 'Gym' | 'Barber';
  onClose: () => void;
}) {
  const workspace = useWorkspace();
  const { data: rights } = useLive(subscription);
  function allowed(route: string) {
    if (route === '/subscription' || route === '/settings') return true;
    if (route.startsWith('/gym')) return rights?.gym;
    if (route.startsWith('/barber')) return rights?.barber;
    return rights?.school;
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close menu"
          onPress={onClose}
        />
        <SafeAreaView style={s.drawer} accessibilityViewIsModal>
          <View style={s.heading}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={s.logo}
              contentFit="contain"
              accessibilityLabel="Smart CRM logo"
            />
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{workspace.name}</Text>
              {rights ? <PlanBadge account={rights} onPress={onClose} /> : <Text style={s.note}>School · Gym · Barber</Text>}
            </View>
            <Pressable
              accessibilityLabel="Close menu"
              onPress={onClose}
              style={s.close}
            >
              <Icon name="close" />
            </Pressable>
          </View>
          <ScrollView>
            {destinations.filter(item => allowed(item[2])).map(([label, icon, route]) => (
              <Pressable
                key={route}
                accessibilityRole="link"
                style={s.row}
                onPress={() => {
                  onClose();
                  router.push(route as Href);
                }}
              >
                <Icon name={icon} />
                <Text style={s.label}>{label}</Text>
                <Icon name="chevron" size={17} color="#576c86" />
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#10243c66' },
  drawer: {
    width: '88%',
    maxWidth: 380,
    flex: 1,
    backgroundColor: 'white',
    paddingHorizontal: 16,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 10,
  },
  logo: { width: 40, height: 40, borderRadius: 10 },
  title: { fontSize: 20, fontWeight: '700', color: '#0755d7' },
  note: { fontSize: 12, color: '#708198', marginTop: 6 },
  close: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#edf1f7',
  },
  label: { flex: 1, color: '#304562', fontSize: 15 },
});
