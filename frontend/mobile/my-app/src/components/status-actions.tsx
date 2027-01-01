import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './responsive-text';
import { Ionicons } from '@expo/vector-icons';
export function StatusActions({
  status,
  disabled,
  change,
  confirm = false,
}: {
  status: string;
  disabled: boolean;
  change: (status: string) => void;
  /** Ask before Cancel and No show, which cannot be undone. */
  confirm?: boolean;
}) {
  const [asking, setAsking] = useState('');
  const choices =
    status === 'CONFIRMED'
      ? [
          'IN_PROGRESS',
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

  if (asking && choices.includes(asking)) {
    const button = (label: string, color: string, backgroundColor: string, press: () => void) => (
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={press}
        style={{
          flex: 1,
          minHeight: 46,
          padding: 8,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 10,
          backgroundColor,
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <Text style={{ color, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      </Pressable>
    );
    return (
      <View style={{ gap: 10 }}>
        <Text>{labels[asking]} this appointment?</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {button('Go back', '#254568', '#edf1f7', () => setAsking(''))}
          {button('Yes, ' + labels[asking].toLowerCase(), '#fff', '#ad343b', () => {
            setAsking('');
            change(asking);
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      {choices.map((choice, index) => {
        const color = index === 0 ? '#fff' : choice === 'CANCELLED' ? '#ad343b' : '#254568';
        return (
          <Pressable
            key={choice}
            accessibilityRole="button"
            disabled={disabled}
            onPress={() =>
              confirm && ['NO_SHOW', 'CANCELLED'].includes(choice) ? setAsking(choice) : change(choice)
            }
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
