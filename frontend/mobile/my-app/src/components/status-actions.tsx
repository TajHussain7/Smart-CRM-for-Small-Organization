import { Pressable, View } from 'react-native';
import { Text } from './responsive-text';
import { ui } from './workspace-ui';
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
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      {choices.map((choice) => (
        <Pressable
          key={choice}
          accessibilityRole="button"
          style={ui.input}
          disabled={disabled}
          onPress={() => change(choice)}
        >
          <Text>{labels[choice]}</Text>
        </Pressable>
      ))}
    </View>
  );
}
