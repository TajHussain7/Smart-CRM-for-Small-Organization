import { Text, TextInput } from '@/components/responsive-text';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  createGymMember,
  getEligibleGymStudents,
  type GymPlan,
  type StudentRecord,
} from '@/api/students';

const BLUE = '#0054D6';

const PLANS: { value: GymPlan; label: string; price: string }[] = [
  { value: 'STANDARD', label: 'Standard Monthly', price: 'Rs. 5,000' },
  { value: 'PREMIUM', label: 'Premium Monthly', price: 'Rs. 8,000' },
  { value: 'ANNUAL', label: 'Annual Pass', price: 'Rs. 60,000' },
];

export default function AddMemberScreen() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState<StudentRecord | null>(null);
  const [plan, setPlan] = useState<GymPlan>('STANDARD');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getEligibleGymStudents({ search: debouncedQuery || undefined, page, limit: 15 })
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res?.items) ? res.items : [];
        setStudents((prev) => (page === 1 ? items : [...prev, ...items]));
        setTotal(Number(res?.total ?? items.length));
        setHasMore(Boolean(res?.hasMore));
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load eligible students.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, page]);

  async function handleSave() {
    if (!selected) {
      setError('Please search and select a registered student.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await createGymMember({
        studentId: selected._id,
        plan,
        notes: notes.trim() || undefined,
      });
      Alert.alert(
        'Gym Membership Created',
        `${created.name} has been enrolled (${created.membershipId}, ${created.plan}).`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to add student to gym.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} style={s.backBtn} accessibilityLabel="Go back">
          <Text style={s.backText}>←</Text>
        </Pressable>
        <Text style={s.headerTitle}>Add Student to Gym</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.infoBox}>
            <Text style={s.infoText}>
              Only registered school students without an active gym membership can be enrolled.
            </Text>
          </View>

          <View style={s.card}>
            <Text style={s.sectionTitle}>1. Select Registered Student</Text>
            <TextInput
              style={s.input}
              placeholder="Search by name, student ID, or guardian phone..."
              placeholderTextColor="#8B96A8"
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
            />
            <Text style={s.meta}>
              {loading && page === 1 ? 'Searching…' : `${total} eligible student${total === 1 ? '' : 's'}`}
            </Text>

            {selected && (
              <View style={s.selectedCard}>
                <View style={{ flex: 1 }}>
                  <Text style={s.studentName}>{selected.name}</Text>
                  <Text style={s.meta}>
                    {selected.studentId} · Class {selected.grade}-{selected.section} · {selected.guardianPhone}
                  </Text>
                </View>
                <Pressable onPress={() => setSelected(null)}>
                  <Text style={{ color: BLUE, fontWeight: '600' }}>Change</Text>
                </Pressable>
              </View>
            )}

            {loading && page === 1 ? (
              <ActivityIndicator style={{ marginVertical: 16 }} color={BLUE} />
            ) : students.length === 0 ? (
              <Text style={s.emptyText}>No eligible students match your search.</Text>
            ) : (
              <View style={{ gap: 8 }}>
                {students.map((item) => {
                  const isSelected = selected?._id === item._id;
                  return (
                    <Pressable
                      key={item._id}
                      style={[s.studentRow, isSelected && s.studentRowSelected]}
                      onPress={() => {
                        setSelected(item);
                        setError('');
                      }}
                    >
                      <Text style={s.studentName}>{item.name}</Text>
                      <Text style={s.meta}>
                        {item.studentId} · Class {item.grade}-{item.section} · {item.guardianPhone}
                      </Text>
                    </Pressable>
                  );
                })}
                {hasMore && (
                  <Pressable
                    style={s.loadMoreBtn}
                    disabled={loading}
                    onPress={() => setPage((p) => p + 1)}
                  >
                    <Text style={{ color: BLUE, fontWeight: '600' }}>
                      {loading ? 'Loading…' : `Load more (${students.length} of ${total})`}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>

          <View style={s.card}>
            <Text style={s.sectionTitle}>2. Choose Membership Plan</Text>
            <View style={{ gap: 8 }}>
              {PLANS.map((option) => (
                <Pressable
                  key={option.value}
                  style={[s.planRow, plan === option.value && s.planRowSelected]}
                  onPress={() => setPlan(option.value)}
                >
                  <Text style={s.studentName}>{option.label}</Text>
                  <Text style={s.meta}>{option.price}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={[s.input, { marginTop: 12 }]}
              placeholder="Optional notes"
              placeholderTextColor="#8B96A8"
              value={notes}
              onChangeText={setNotes}
            />
          </View>

          {!!error && <Text style={s.errorText}>{error}</Text>}

          <Pressable
            style={[s.saveBtn, (!selected || saving) && { opacity: 0.6 }]}
            disabled={!selected || saving}
            onPress={handleSave}
          >
            <Text style={s.saveBtnText}>{saving ? 'Enrolling…' : 'Add Student to Gym'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F9FC' },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#D3DAE6',
  },
  backBtn: { padding: 8 },
  backText: { fontSize: 20, color: '#252B35' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: BLUE },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  infoBox: {
    backgroundColor: '#EEF4FF',
    borderWidth: 1,
    borderColor: '#C7DBFF',
    borderRadius: 10,
    padding: 12,
  },
  infoText: { fontSize: 13, color: '#1E3A8A', lineHeight: 19 },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D3DAE6',
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937' },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#C7D2E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
  },
  meta: { fontSize: 12, color: '#68758B' },
  emptyText: { fontSize: 13, color: '#68758B', textAlign: 'center', paddingVertical: 14 },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: BLUE,
    backgroundColor: '#F0F5FF',
  },
  studentRow: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D7DFEC',
    backgroundColor: '#FFFFFF',
  },
  studentRowSelected: { borderColor: BLUE, backgroundColor: '#EEF4FF' },
  studentName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  loadMoreBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7DBFF',
    backgroundColor: '#F8FBFF',
  },
  planRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D7DFEC',
  },
  planRowSelected: { borderColor: BLUE, backgroundColor: '#EEF4FF' },
  errorText: { color: '#DC2626', fontSize: 13 },
  saveBtn: {
    minHeight: 50,
    borderRadius: 10,
    backgroundColor: BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
