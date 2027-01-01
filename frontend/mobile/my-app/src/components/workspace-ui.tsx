import { TopBar } from './mobile-ui';
import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from './responsive-text';
import { AssistantButton } from './assistant/assistant-button';
import { SchoolBottomNav } from './school/school-navigation';
export function WorkspacePage({
  title,
  children,
  control,
  active,
  footer,
}: {
  title: string;
  children: ReactNode;
  control?: import('react').ReactElement<
    import('react-native').RefreshControlProps
  >;
  active?: 'Alerts' | 'Tasks';
  /** Stays visible below the scrolling content. */
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={ui.safe}>
      <KeyboardAvoidingView
        style={ui.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TopBar
          title={title}
          refresh={control?.props.onRefresh}
          busy={control?.props.refreshing}
        />
        <ScrollView
          refreshControl={control}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={ui.content}
        >
          {children}
        </ScrollView>
        <AssistantButton />
        {footer}
        <SchoolBottomNav active={active} assistant={false} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text>
        {label}
        {required && (
          <Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text>
        )}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        style={[
          ui.input,
          {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          },
        ]}
        onPress={() => setOpen(true)}
      >
        <Text>
          {options.find((o) => o.value === value)?.label || 'Select…'}
        </Text>
        <Ionicons name="chevron-down" size={17} color="#455d79" />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={ui.overlay}>
          <View style={ui.dialog}>
            <Text style={ui.title}>{label}</Text>
            <ScrollView>
              {options.map((o) => (
                <Pressable
                  key={o.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: value === o.value }}
                  style={ui.input}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  <Text>
                    {o.label}
                    {value === o.value && (
                      <Ionicons name="checkmark" size={17} color="#0755d7" />
                    )}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={ui.button} onPress={() => setOpen(false)}>
              <Text style={ui.white}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
export const ui = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f7f9fc' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  title: { fontSize: 23, fontWeight: '700', color: '#0755d7' },
  content: {
    paddingTop: 16,
    // Lets the last item scroll clear of the assistant button.
    paddingBottom: 84,
    paddingHorizontal: '4%',
    gap: 18,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  card: {
    padding: 16,
    gap: 12,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#dce3ee',
    borderRadius: 12,
  },
  input: {
    minHeight: 48,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ccd8e9',
    backgroundColor: 'white',
    borderRadius: 8,
    color: '#26384d',
  },
  button: {
    minHeight: 48,
    backgroundColor: '#0755d7',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  white: { color: 'white' },
  note: { fontSize: 13, color: '#687b92', lineHeight: 20 },
  overlay: {
    flex: 1,
    backgroundColor: '#10243c66',
    justifyContent: 'center',
    padding: 20,
  },
  dialog: {
    backgroundColor: 'white',
    padding: 20,
    gap: 14,
    borderRadius: 14,
    maxHeight: '80%',
  },
});
