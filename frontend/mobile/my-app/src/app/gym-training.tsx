import { useLocalSearchParams } from 'expo-router';
import { BookSessionScreen } from '@/components/gym/book-session-screen';
import { SessionsScreen } from '@/components/gym/sessions-screen';

export default function GymTraining() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return tab === 'book' ? <BookSessionScreen /> : <SessionsScreen />;
}
