import { useRef, useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../responsive-text';
import { u, blue, muted, TopBar, Search, Filter, Empty } from '../mobile-ui';
import { SchoolBottomNav } from './school-navigation';
import AddTeacherButton from './add-teacher-button';
import { setStudents, useStudents } from './students-store';
import { fees, todayAttendance } from '@/api/workspace';
import { studentGrades } from '@/api/students';
const badgeColors: Record<string, [string, string]> = {
  Paid: ['#e5f7ee', '#126749'],
  Pending: ['#fff3da', '#89520a'],
  Partial: ['#e7efff', blue],
  Overdue: ['#ffe8eb', '#ab2537'],
};
export default function StudentsScreen() {
  const students = useStudents();
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('All');
  const [status, setStatus] = useState('All');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attendance, setAttendance] = useState('—');
  const [reload, setReload] = useState(0);
  const currentLoad = useRef(0);
  useFocusEffect(
    useCallback(() => {
      currentLoad.current = reload;
      let active = true;
      const isCurrent = () => active && currentLoad.current === reload;
      setLoading(true);
      setError('');
      setStudents([]);
      setAttendance('—');
      todayAttendance()
        .then((summary) => {
          if (isCurrent() && summary.markedCount) {
            setAttendance(
              Math.round(
                ((summary.present + summary.late) * 100) / summary.markedCount,
              ) + '%',
            );
          }
        })
        .catch(() => {
          if (isCurrent()) setAttendance('Unavailable');
        });
      fees()
        .then(({ students: records }) => {
          if (isCurrent()) setStudents(records);
        })
        .catch((error) => {
          if (isCurrent())
            setError(error.message || 'Unable to load students.');
        })
        .finally(() => {
          if (isCurrent()) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [reload]),
  );
  const filterCount = Number(grade !== 'All') + Number(status !== 'All');
  const filtered = students.filter(
    (student) =>
      (student.name.toLowerCase().includes(query.trim().toLowerCase()) ||
        student.id.toLowerCase().includes(query.trim().toLowerCase())) &&
      (grade === 'All' || student.grade === grade) &&
      (status === 'All' || student.status === status),
  );
  function clear() {
    setQuery('');
    setGrade('All');
    setStatus('All');
  }
  const refresh = () => setReload((r) => r + 1);
  const paid = students.filter((s) => s.status === 'Paid').length;
  return (
    <SafeAreaView style={u.safe}>
      <TopBar title="School Management" refresh={refresh} busy={loading} />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item._id}
        onRefresh={refresh}
        refreshing={loading}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={u.content}
        ListHeaderComponent={
          <>
            <View style={[u.card, { paddingHorizontal: 8 }]}>
              <View style={u.row}>
                {[
                  { label: 'Students', value: students.length },
                  {
                    label: 'Fees paid',
                    value: students.length
                      ? Math.round((paid / students.length) * 100) + '%'
                      : '—',
                  },
                  { label: 'Attendance', value: attendance },
                ].map((metric, i) => (
                  <View
                    key={metric.label}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      gap: 4,
                      borderLeftWidth: i ? 1 : 0,
                      borderColor: '#dce6f3',
                    }}
                  >
                    <Text
                      style={{
                        color: i === 2 ? '#087d91' : blue,
                        fontSize: 22,
                        fontWeight: '700',
                      }}
                    >
                      {loading || error ? '—' : metric.value}
                    </Text>
                    <Text style={u.note}>{metric.label}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={[u.row, { marginTop: 14, alignItems: 'stretch' }]}>
              <Pressable
                accessibilityRole="button"
                style={[u.action, { flex: 1 }]}
                onPress={() => router.push('/admission')}
              >
                <Ionicons name="person-outline" color="white" size={19} />
                <Text style={u.actionText}>Add Student</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <AddTeacherButton compact />
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              style={[u.row, { minHeight: 48, justifyContent: 'center' }]}
              onPress={() => router.push('/teacher-timetable')}
            >
              <Ionicons name="calendar-outline" color={blue} size={17} />
              <Text style={u.link}>Teacher Timetable</Text>
              <Ionicons name="chevron-forward" color={blue} size={15} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={[u.row, { minHeight: 48, justifyContent: 'center' }]}
              onPress={() => router.push('/bulk-attendance')}
            >
              <Ionicons name="checkbox-outline" color={blue} size={17} />
              <Text style={u.link}>Attendance Management</Text>
            </Pressable>
            <Search
              placeholder="Search by name or student ID"
              value={query}
              change={setQuery}
            />
            <View style={[u.row, { marginTop: 10 }]}>
              <Filter
                icon="school-outline"
                label="Class"
                options={studentGrades}
                value={grade}
                change={setGrade}
              />
              <Filter
                icon="wallet-outline"
                label="Fee status"
                options={['Paid', 'Pending', 'Partial', 'Overdue']}
                value={status}
                change={setStatus}
              />
            </View>
            <View
              style={[
                u.row,
                { minHeight: 54, justifyContent: 'space-between' },
              ]}
            >
              <Text style={u.title}>
                Students {loading || error ? '' : '(' + filtered.length + ')'}
              </Text>
              {(!!query || filterCount > 0) && (
                <Pressable
                  accessibilityRole="button"
                  onPress={clear}
                  hitSlop={8}
                >
                  <Text style={u.link}>Clear filters</Text>
                </Pressable>
              )}
            </View>
            {!!error && (
              <View style={u.card}>
                <Text accessibilityRole="alert">{error}</Text>
                <View style={u.row}>
                  <Pressable onPress={refresh}>
                    <Text style={u.link}>Retry</Text>
                  </Pressable>
                  <Pressable onPress={() => router.replace('/')}>
                    <Text style={u.link}>Log in</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <Empty
              icon="people-outline"
              title={
                students.length
                  ? 'No students match these filters.'
                  : 'No students yet.'
              }
            />
          ) : undefined
        }
        renderItem={({ item }) => {
          const [backgroundColor, color] = badgeColors[item.status] ?? [
            '#eef2fa',
            muted,
          ];
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                'View profile for ' + item.name + ', ' + item.id
              }
              onPress={() =>
                router.push({
                  pathname: '/student/[id]',
                  params: { id: item._id },
                })
              }
              style={({ pressed }) => [
                u.card,
                u.row,
                { marginBottom: 10, padding: 13, opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: '#e9f1ff',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={u.link}>
                  {item.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={u.title}>{item.name}</Text>
                <Text style={u.note}>
                  {item.id} · {item.grade} {item.section}
                </Text>
              </View>
              <Text style={[u.badge, { backgroundColor, color }]}>
                {item.status}
              </Text>
              <Ionicons name="chevron-forward" color={muted} size={15} />
            </Pressable>
          );
        }}
      />
      <SchoolBottomNav active="Tasks" />
    </SafeAreaView>
  );
}
