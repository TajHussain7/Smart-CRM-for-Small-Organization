import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AccountButton from './account-button';
import { SchoolMenuButton } from './school/school-navigation';
import { Text, TextInput } from './responsive-text';

export const blue = '#0755d7';
export const ink = '#132c50';
export const muted = '#576c86';
export type SymbolName = keyof typeof Ionicons.glyphMap;
export function RefreshButton({
  onPress,
  busy,
}: {
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel="Refresh"
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={u.touch}
    >
      {busy ? (
        <ActivityIndicator color={blue} />
      ) : (
        <Ionicons name="refresh-outline" size={22} color={blue} />
      )}
    </Pressable>
  );
}
export function TopBar({
  title,
  refresh,
  busy,
  children,
}: {
  title: string;
  refresh?: () => void;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={u.header}>
      <SchoolMenuButton />
      <Text accessibilityRole="header" numberOfLines={2} style={u.heading}>
        {title}
      </Text>
      {children}
      {refresh && <RefreshButton onPress={refresh} busy={busy} />}
      <AccountButton />
    </View>
  );
}
export function Search({
  placeholder,
  value,
  change,
}: {
  placeholder: string;
  value: string;
  change: (s: string) => void;
}) {
  return (
    <View style={u.search}>
      <Ionicons name="search-outline" size={20} color={muted} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={change}
        returnKeyType="search"
        autoCapitalize="none"
        placeholder={placeholder}
        placeholderTextColor={muted}
        style={u.input}
      />
      {!!value && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => change('')}
          style={u.touch}
        >
          <Ionicons name="close-circle" size={19} color={muted} />
        </Pressable>
      )}
    </View>
  );
}
export function Filter({
  label,
  icon,
  options,
  value,
  change,
}: {
  label: string;
  icon: SymbolName;
  options: string[];
  value: string;
  change: (s: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = value !== 'All';
  const display = (v: string) =>
    v === 'All'
      ? label
      : v === v.toUpperCase()
        ? v.charAt(0) + v.slice(1).toLowerCase()
        : v;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ', ' + value}
        accessibilityState={{ expanded: open }}
        style={[u.filter, active && u.active]}
        onPress={() => setOpen(true)}
      >
        <Ionicons name={icon} color={active ? blue : muted} size={17} />
        <Text
          numberOfLines={2}
          style={[u.option, { flex: 1 }, active && u.link]}
        >
          {display(value)}
        </Text>
        <Ionicons name="chevron-down" size={15} color={ink} />
      </Pressable>
      <Modal
        transparent
        animationType="fade"
        visible={open}
        onRequestClose={() => setOpen(false)}
      >
        <View style={u.overlay}>
          <Pressable
            accessibilityLabel="Dismiss"
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
          />
          <SafeAreaView edges={['bottom']} style={u.sheet}>
            <View style={u.row}>
              <Text style={u.heading}>{label}</Text>
              <Pressable
                accessibilityLabel="Close"
                accessibilityRole="button"
                style={u.touch}
                onPress={() => setOpen(false)}
              >
                <Ionicons name="close" size={23} color={ink} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              {['All', ...options].map((o) => (
                <Pressable
                  key={o}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: o === value }}
                  style={[u.choice, o === value && u.active]}
                  onPress={() => {
                    change(o);
                    setOpen(false);
                  }}
                >
                  <Text style={u.option}>
                    {o === 'All' ? 'All' : display(o)}
                  </Text>
                  {o === value && (
                    <Ionicons name="checkmark" size={22} color={blue} />
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}
export function Empty({ title, icon }: { title: string; icon: SymbolName }) {
  return (
    <View style={{ alignItems: 'center', gap: 12, padding: 30 }}>
      <Ionicons name={icon} size={34} color={muted} />
      <Text style={u.note}>{title}</Text>
    </View>
  );
}
export const u = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f8fd' },
  header: {
    backgroundColor: 'white',
    borderBottomColor: '#e1e8f2',
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    minHeight: 60,
  },
  heading: {
    flex: 1,
    color: ink,
    fontWeight: '700',
    fontSize: 19,
    letterSpacing: -0.35,
  },
  touch: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: '4%',
    paddingTop: 18,
    // Lets the last item scroll clear of the assistant button.
    paddingBottom: 84,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontWeight: '700', fontSize: 17, color: ink },
  note: { color: muted, fontSize: 14 },
  link: { color: blue, fontWeight: '600', fontSize: 14 },
  card: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#dfe7f3',
    borderRadius: 16,
    padding: 16,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderColor: '#d9e3f1',
    borderWidth: 1,
    borderRadius: 13,
    paddingLeft: 13,
    gap: 9,
    minHeight: 48,
  },
  input: { flex: 1, color: ink, paddingVertical: 11, fontSize: 15 },
  filter: {
    minWidth: 0,
    flex: 1,
    flexDirection: 'row',
    minHeight: 44,
    borderRadius: 11,
    paddingHorizontal: 10,
    gap: 6,
    alignItems: 'center',
    backgroundColor: 'white',
    borderColor: '#d9e3f1',
    borderWidth: 1,
  },
  option: { color: ink, fontWeight: '500', fontSize: 14 },
  active: { backgroundColor: '#eaf2ff', borderColor: '#93b7f5' },
  overlay: {
    flex: 1,
    backgroundColor: '#10274666',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '77%',
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    backgroundColor: 'white',
    padding: 20,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 10,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 8,
    minHeight: 48,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: blue,
  },
  actionText: { fontWeight: '600', color: 'white', fontSize: 15 },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    fontSize: 13,
    fontWeight: '600',
  },
});
