import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AssistantChat } from './assistant-chat';
import { AssistantLogo } from './assistant-logo';

/**
 * Floats above whatever follows it, so place it directly before the bottom
 * navigation or a fixed footer. It takes up no room itself.
 */
export function AssistantButton() {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.anchor}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open AI Assistant"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [s.button, pressed && s.pressed]}
      >
        <AssistantLogo size={38} />
      </Pressable>
      {open && <AssistantChat onClose={() => setOpen(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  anchor: { height: 0, zIndex: 1 },
  button: {
    position: 'absolute',
    right: 16,
    bottom: 12,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#b8d6ff',
    boxShadow: '0px 4px 14px rgba(7, 85, 215, 0.25)',
  },
  pressed: { backgroundColor: '#eaf2ff' },
});
