import { useEffect, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { getEligibleGymStudents, type StudentRecord } from '@/api/students';
import { Text, TextInput } from '@/components/responsive-text';
import { ui } from '@/components/workspace-ui';

type Result = {
  term: string;
  items: StudentRecord[];
  hasMore: boolean;
  error?: string;
};

const classLabel = (student: StudentRecord) =>
  'Class ' + student.grade + ' · Section ' + student.section;

/** Finds registered students who are not gym members yet. */
export function StudentPicker({
  student,
  onChange,
}: {
  student: StudentRecord | null;
  onChange: (student: StudentRecord | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Result>();
  const term = query.trim();

  useEffect(() => {
    if (!term) return;
    let active = true;
    const timer = setTimeout(async () => {
      let next: Result;
      try {
        const { items, hasMore } = await getEligibleGymStudents({ search: term, limit: 10 });
        next = { term, items, hasMore };
      } catch (e) {
        const error = e instanceof Error ? e.message : 'Could not search students.';
        next = { term, items: [], hasMore: false, error };
      }
      if (active) setResult(next);
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term]);

  if (student) {
    return (
      <View style={{ gap: 8 }}>
        <Text>Student</Text>
        <View style={ui.input}>
          <Text style={{ fontWeight: '600' }}>{student.name}</Text>
          <Text style={ui.note}>{classLabel(student)}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => onChange(null)}>
          <Text style={{ color: '#0755d7', fontWeight: '600', paddingVertical: 8 }}>
            Change student
          </Text>
        </Pressable>
      </View>
    );
  }

  // Ignore results that belong to an earlier search.
  const current = term && result?.term === term ? result : undefined;
  return (
    <View style={{ gap: 8 }}>
      <Text>Student</Text>
      <TextInput
        style={ui.input}
        accessibilityLabel="Search student by name"
        placeholder="Search student by name"
        autoCorrect={false}
        value={query}
        onChangeText={setQuery}
      />
      {!!term && !current && <Text style={ui.note}>Searching…</Text>}
      {!!current?.error && (
        <Text accessibilityRole="alert" style={{ color: '#b42318' }}>
          {current.error}
        </Text>
      )}
      {current && !current.error && !current.items.length && (
        <Text style={ui.note}>
          No matching student. They may already be a gym member or not admitted yet.
        </Text>
      )}
      {current?.items.map((item) => (
        <Pressable
          key={item._id}
          accessibilityRole="button"
          accessibilityLabel={'Select ' + item.name + ', ' + classLabel(item)}
          style={ui.input}
          onPress={() => {
            Keyboard.dismiss();
            setQuery('');
            onChange(item);
          }}
        >
          <Text style={{ fontWeight: '600' }}>{item.name}</Text>
          <Text style={ui.note}>{classLabel(item)}</Text>
        </Pressable>
      ))}
      {current?.hasMore && (
        <Text style={ui.note}>More students match. Type more of the name.</Text>
      )}
    </View>
  );
}
