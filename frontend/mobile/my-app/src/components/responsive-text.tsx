import { forwardRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { Dimensions, Platform, Text as NativeText, TextInput as NativeTextInput, StyleSheet, type TextProps, type TextInputProps } from 'react-native';

function subscribeToDimensions(onChange: () => void) {
  const subscription = Dimensions.addEventListener('change', onChange);
  return () => subscription.remove();
}

const getWidth = () => Dimensions.get('window').width;
// Use the same baseline for SSR and the first web render, then follow the viewport.
const getServerWidth = () => 390;

function useResponsiveWidth() {
  return useSyncExternalStore(subscribeToDimensions, getWidth, getServerWidth);
}

const getCompactLayout = () => {
  const { width, fontScale } = Dimensions.get('window');
  return width < 360 || fontScale > 1.3;
};

export function useCompactLayout() {
  return useSyncExternalStore(subscribeToDimensions, getCompactLayout, () => false);
}

// Modest width scaling keeps phones readable without oversized tablet headings.
export function fontSizeForWidth(size: number, width: number) {
  const scale = Math.min(1.08, Math.max(0.94, width / 390));
  return Math.round(Math.max(12, size * scale) * 10) / 10 - 1;
}

export const Text = forwardRef<ComponentRef<typeof NativeText>, TextProps>(function ResponsiveText({ style, ...props }, ref) {
  const width = useResponsiveWidth();
  const flat = StyleSheet.flatten(style);
  const fontSize = fontSizeForWidth(flat?.fontSize ?? 14, width);
  const lineHeight = Math.max(fontSize * 1.3, (flat?.lineHeight ?? 0) * fontSize / (flat?.fontSize ?? 14));
  return <NativeText ref={ref} {...props} style={[{ flexShrink: 1 }, style, { fontSize, lineHeight }]} />;
});

const inputBlue = '#0755d7';

export const TextInput = forwardRef<ComponentRef<typeof NativeTextInput>, TextInputProps>(
  function ResponsiveInput({ style, onFocus, onBlur, multiline, ...props }, ref) {
    const width = useResponsiveWidth();
    const [focused, setFocused] = useState(false);
    const flat = StyleSheet.flatten(style);
    const bordered = Boolean(flat?.borderWidth);
    const fontSize = Math.max(15, fontSizeForWidth(flat?.fontSize ?? 16, width));

    return (
      <NativeTextInput
        ref={ref}
        selectionColor={Platform.OS === 'android' ? '#b8d6ff' : inputBlue}
        cursorColor={inputBlue}
        {...props}
        multiline={multiline}
        underlineColorAndroid="transparent"
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          {
            minWidth: 0,
            textAlign: 'left',
            textAlignVertical: multiline ? 'top' : 'center',
          },
          style,
          // Icon rows already provide spacing around the inner text field.
          { fontSize, paddingLeft: bordered ? 8 : 0 },
          Platform.OS === 'web' && { outlineWidth: 0 },
          focused && (bordered
            ? { borderColor: inputBlue }
            : { backgroundColor: '#edf4ff' }),
        ]}
      />
    );
  },
);
