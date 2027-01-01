import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { planState, type Access } from '@/api/subscription';
import { Text } from './responsive-text';

export const tones = {
  trial: { backgroundColor: '#eff6ff', color: '#1d4ed8' },
  good: { backgroundColor: '#f0fdf4', color: '#15803d' },
  warn: { backgroundColor: '#fffbeb', color: '#92400e' },
  bad: { backgroundColor: '#fef2f2', color: '#b91c1c' },
};

/** Shows which plan the workspace is on and opens the Subscription screen. */
export default function PlanBadge({ account, onPress }: { account: Access; onPress?: () => void }) {
  const plan = planState(account);
  const { backgroundColor, color } = tones[plan.tone];
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={10}
      onPress={() => {
        onPress?.();
        router.push('/subscription');
      }}
      style={{ alignSelf: 'flex-start', marginTop: 6, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 99, backgroundColor }}
    >
      <Text style={{ fontSize: 12, fontWeight: '700', color }}>{plan.name}{!!plan.note && ' · ' + plan.note}</Text>
    </Pressable>
  );
}
