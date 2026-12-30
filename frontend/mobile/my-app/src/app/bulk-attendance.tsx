import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { loadAttendance, saveAttendance } from '@/api/attendance';
import { localDay } from '@/api/workspace';
import { DateField } from '@/components/date-picker';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

const statuses = ['Present', 'Absent', 'Late', 'Leave'];
const filters = ['All statuses', ...statuses, 'Not marked'];
const label = (value?: string) =>
  statuses.find(s => s.toUpperCase() === value) ?? 'Not marked';

export default function AttendanceManagement() {
  const [date, setDate] = useState(localDay);
  return <DailyRegister key={date} date={date} onDate={setDate} />;
}

function DailyRegister({ date, onDate }: { date: string; onDate: (value: string) => void }) {
  const [group, setGroup] = useState('All classes');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All statuses');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false);
  const [limit, setLimit] = useState(20);
  const [failure, setFailure] = useState('');
  const load = useCallback(() => loadAttendance(date), [date]);
  const { data, control, feedback, loading, saving, submit, refresh, error } = useLive(load);
  const rows = data?.rows ?? [];
  const summary = data?.summary;
  const groups = ['All classes', ...new Set(rows.map(row => row.group))];
  const changed = rows.filter(row => draft[row._id] && draft[row._id] !== row.entry?.status);
  const visible = review ? changed : rows.filter(row =>
    (group === 'All classes' || row.group === group) &&
    (filter === 'All statuses' || label(row.entry?.status) === filter) &&
    [row.name, row.studentId].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  );
  const busy = saving || loading;
  const metrics = summary ? [
    ['Present', summary.present],
    ['Absent', summary.absent],
    ['Late', summary.late],
    ['Leave', summary.leave],
  ] : [];

  async function confirm() {
    if (busy || error || !changed.length) return;
    if (!review) {
      setReview(true);
      return;
    }
    setFailure('');
    const records = changed.map(row => ({
      studentId: row._id,
      entryId: row.entry?._id,
      status: draft[row._id],
      note: row.entry?.note,
    }));
    const ok = await submit(async () => {
      try {
        await saveAttendance(date, records);
      } catch (err) {
        setFailure((err instanceof Error ? err.message : 'Save failed.') +
          ' Check the refreshed records before retrying.');
        throw err;
      }
    }, 'Attendance saved.');
    setReview(false);
    if (ok) setDraft({});
    else await refresh();
  }

  return (
    <WorkspacePage title="Attendance Management" control={saving ? undefined : control}>
      {feedback}
      {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
      {loading && !data && <Text>Loading attendance…</Text>}
      {review || changed.length ? (
        <Text style={s.heading}>Attendance · {date}</Text>
      ) : (
        <DateField label="Attendance date" value={date} onChange={onDate} />
      )}
      {summary && !review && (
        <View style={ui.card}>
          <Text style={s.heading}>School total · {summary.markedCount} / {summary.totalStudents} marked</Text>
          <View style={s.wrap}>
            {metrics.map(([name, count]) => (
              <View key={name} style={s.metric}>
                <Text style={ui.note}>{name}</Text>
                <Text style={s.count}>{count}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
      {data && !review && (
        <View style={ui.card}>
          <Select label="Class and section" options={groups.map(value => ({ value, label: value }))}
            value={group} onChange={setGroup} />
          <Select label="Saved status" options={filters.map(value => ({ value, label: value }))}
            value={filter} onChange={setFilter} />
          <TextInput style={ui.input} accessibilityLabel="Find student" placeholder="Search by name or student ID"
            value={query} onChangeText={setQuery} />
        </View>
      )}
      {data && (
        <Text style={s.heading}>{review ? 'Review changes' : 'Students'} ({visible.length})</Text>
      )}
      {review && <Text style={ui.note}>Includes changes across all filters. Absences may notify guardians.</Text>}
      {!!changed.length && (
        <View style={s.wrap}>
          <Pressable accessibilityRole="button" style={[ui.input, s.secondary]} disabled={busy}
            onPress={() => {
              if (review) setReview(false);
              else setDraft({});
            }}>
            <Text>{review ? 'Back to list' : 'Discard changes'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={[ui.button, s.primary]} disabled={busy || !!error}
            onPress={confirm}>
            <Text style={ui.white}>{review ? 'Confirm' : 'Review'} ({changed.length})</Text>
          </Pressable>
        </View>
      )}
      {data && !visible.length && <Text>{rows.length ? 'No matching students.' : 'No students enrolled.'}</Text>}
      {(review ? visible : visible.slice(0, limit)).map(row => (
        <View key={row._id} style={ui.card}>
          <Text style={s.heading}>{row.name}</Text>
          <Text style={ui.note}>{row.studentId} · {row.group}</Text>
          <Text>Saved: {label(row.entry?.status)}</Text>
          {!!row.entry?.note && <Text style={ui.note}>{row.entry.note}</Text>}
          {review ? <Text style={s.heading}>New: {label(draft[row._id])}</Text> : (
            <View style={s.wrap}>
              {statuses.map(name => {
                const value = name.toUpperCase();
                const selected = (draft[row._id] || row.entry?.status) === value;
                return (
                  <Pressable key={name} accessibilityRole="button" disabled={busy}
                    accessibilityLabel={row.name + ' ' + name}
                    accessibilityState={{ selected }}
                    style={[s.status, selected && s.selected]}
                    onPress={() => setDraft(current => ({ ...current, [row._id]: selected ? '' : value }))}>
                    <Text style={selected ? ui.white : s.normal}>{name}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ))}
      {!review && visible.length > limit && (
        <Pressable style={ui.input} onPress={() => setLimit(n => n + 20)}>
          <Text>Show more students</Text>
        </Pressable>
      )}
    </WorkspacePage>
  );
}

const s = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: '700', color: '#16355e' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexBasis: '45%', flexGrow: 1, backgroundColor: '#f2f6ff', borderRadius: 10, padding: 10 },
  count: { fontSize: 21, fontWeight: '700', color: '#0755d7' },
  primary: { flexGrow: 1, justifyContent: 'center' },
  secondary: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  status: {
    flexBasis: '45%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#d5e1f3',
    borderRadius: 10,
  },
  selected: { backgroundColor: '#0755d7', borderColor: '#0755d7' },
  normal: { color: '#254568' },
  error: { color: '#a33136' },
});
