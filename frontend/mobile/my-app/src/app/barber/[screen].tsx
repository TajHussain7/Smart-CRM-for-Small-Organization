import { Redirect, useLocalSearchParams } from 'expo-router';
import { StudentBookings } from '@/components/barber-operations';

/** Every barber link opens student appointments, as on the web. */
export default function BarberRoute() {
  const { screen } = useLocalSearchParams<{ screen: string }>();
  if (screen === 'dashboard') return <Redirect href="/school-dashboard" />;
  if (screen === 'reports') return <Redirect href="/reports" />;
  if (screen === 'alerts') return <Redirect href="/alerts" />;
  return <StudentBookings />;
}
