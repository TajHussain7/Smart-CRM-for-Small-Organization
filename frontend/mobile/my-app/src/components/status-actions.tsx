import { Pressable, View } from 'react-native';
import { Text } from './responsive-text';
import { Ionicons } from '@expo/vector-icons';
export function StatusActions({
  status,
  disabled,
  change,
  barber = false,
}: {
  status: string;
  disabled: boolean;
  change: (status: string) => void;
  barber?: boolean;
}) {
  const choices =
    status === 'CONFIRMED'
      ? [
          'IN_PROGRESS',
          ...(barber ? ['COMPLETED'] : []),
          'NO_SHOW',
          'CANCELLED',
        ]
      : status === 'IN_PROGRESS'
        ? ['COMPLETED', 'CANCELLED']
        : [];
  const labels: Record<string, string> = {
    IN_PROGRESS: 'Start',
    COMPLETED: 'Complete',
    NO_SHOW: 'No show',
    CANCELLED: 'Cancel',
  };
  if (!choices.length) return null;

  const icons = {
    IN_PROGRESS: 'play',
    COMPLETED: 'checkmark-circle-outline',
    NO_SHOW: 'person-remove-outline',
    CANCELLED: 'close-circle-outline',
  } as const;

  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      {choices.map((choice, index) => {
        const color = index === 0 ? '#fff' : choice === 'CANCELLED' ? '#ad343b' : '#254568';
        return (
          <Pressable
            key={choice}
            accessibilityRole="button"
            disabled={disabled}
            onPress={() => change(choice)}
            style={({ pressed }) => ({
              flexGrow: 1,
              flexBasis: 104,
              minHeight: 46,
              padding: 8,
              gap: 5,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 10,
              borderWidth: 1,
              borderColor: index === 0 ? '#0755d7' : '#dce5f1',
              backgroundColor: index === 0 ? '#0755d7' : 'white',
              opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
            })}
          >
            <Ionicons name={icons[choice as keyof typeof icons]} size={17} color={color} />
            <Text style={{ color, fontWeight: '600', fontSize: 14, flexShrink: 1 }}>
              {labels[choice]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
