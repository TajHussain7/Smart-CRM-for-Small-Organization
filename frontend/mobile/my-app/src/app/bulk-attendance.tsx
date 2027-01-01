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
const ALL = 'ALL';
const label = (value?: string) =>
  statuses.find(s => s.toUpperCase() === value) ?? 'Not marked';

export default function AttendanceManagement() {
  const [date, setDate] = useState(localDay);
  const [group, setGroup] = useState('');
  return <DailyRegister key={date + group} date={date} onDate={setDate} group={group} onGroup={setGroup} />;
}

function DailyRegister({ date, onDate, group, onGroup }: {
  date: string;
  onDate: (value: string) => void;
  group: string;
  onGroup: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All statuses');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [limit, setLimit] = useState(20);
  const [failure, setFailure] = useState('');
  const load = useCallback(() => loadAttendance(date), [date]);
  const { data, control, feedback, loading, saving, submit, refresh, error } = useLive(load);
  const rows = data?.rows ?? [];
  const groups = [...new Set(rows.map(row => row.group))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const options = [
    ...groups.map(value => {
      const members = rows.filter(row => row.group === value);
      return { value, label: `${value} (${members.filter(row => row.entry).length}/${members.length} marked)` };
    }),
    { value: ALL, label: 'All classes' },
  ];
  const roster = group === ALL ? rows : rows.filter(row => row.group === group);
  const statusOf = (row: (typeof rows)[number]) => draft[row._id] || row.entry?.status;
  const count = (name: string) => roster.filter(row => statusOf(row) === name.toUpperCase()).length;
  const marked = roster.filter(statusOf).length;
  const changed = roster.filter(row => draft[row._id] && draft[row._id] !== row.entry?.status);
  const newAbsences = changed.filter(row => draft[row._id] === 'ABSENT').length;
  const visible = roster.filter(row =>
    (filter === 'All statuses' || label(row.entry?.status) === filter) &&
    [row.name, row.studentId].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  );
  // One class is short enough to show whole; the full school loads in steps.
  const shown = group === ALL ? visible.slice(0, limit) : visible;
  const busy = saving || loading;
  const className = group === ALL ? 'All classes' : group;

  function markAllPresent() {
    setFailure('');
    setQuery('');
    setFilter('All statuses');
    setDraft(Object.fromEntries(roster.map(row => [row._id, 'PRESENT'])));
  }

  async function save() {
    if (busy || error || !changed.length) return;
    setFailure('');
    const records = changed.map(row => ({
      studentId: row._id,
      entryId: row.entry?._id,
      status: draft[row._id],
      note: row.entry?.note,
    }));
    const totals = statuses.map(name => count(name) + ' ' + name.toLowerCase()).join(', ');
    const ok = await submit(async () => {
      try {
        await saveAttendance(date, records);
      } catch (err) {
        setFailure((err instanceof Error ? err.message : 'Save failed.') +
          ' Check the refreshed records before retrying.');
        throw err;
      }
    }, `Attendance saved for ${className}: ${totals}.`);
    if (ok) setDraft({});
    else await refresh();
  }

  const footer = (changed.length > 0 || !!feedback || !!failure) && (
    <View style={s.footer}>
      {(!changed.length || saving || !!error) && feedback}
      {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
      {changed.length > 0 && (
        <>
          <Text style={ui.note}>
            {changed.length} not saved
            {roster.length > marked && ` · ${roster.length - marked} not marked`}
            {newAbsences > 0 && ` · Guardians of ${newAbsences} absent may be notified`}
          </Text>
          <View style={s.wrap}>
            <Pressable accessibilityRole="button" style={[ui.input, s.secondary]} disabled={busy}
              onPress={() => {
                setFailure('');
                setDraft({});
              }}>
              <Text>Discard</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[ui.button, s.primary]} disabled={busy || !!error}
              onPress={save}>
              <Text style={ui.white}>{saving ? 'Saving…' : 'Save attendance'}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );

  return (
    <WorkspacePage title="Attendance Management" control={saving ? undefined : control} footer={footer}>
      {loading && !data && <Text>Loading attendance…</Text>}
      {changed.length ? (
        <View>
          <Text style={s.heading}>{className} · {date}</Text>
          <Text style={ui.note}>Save or discard to change the class or date.</Text>
        </View>
      ) : (
        <>
          <DateField label="Attendance date" value={date} onChange={onDate} />
          {data && <Select label="Class and section" options={options} value={group} onChange={onGroup} />}
        </>
      )}
      {data && !group && (
        <Text style={ui.note}>{rows.length ? 'Select a class to see its students.' : 'No students enrolled.'}</Text>
      )}
      {data && !!group && (
        <>
          <View style={s.totals}>
            {[['Marked', marked + '/' + roster.length], ...statuses.map(name => [name, count(name)])].map(([name, total]) => (
              <View key={name} style={s.metric}>
                <Text style={s.metricLabel}>{name}</Text>
                <Text style={s.count}>{total}</Text>
              </View>
            ))}
          </View>
          {group !== ALL && roster.length > 0 && (
            <Pressable accessibilityRole="button" style={[ui.input, s.markAll]} disabled={busy} onPress={markAllPresent}>
              <Text style={s.markAllText}>Mark all present ({roster.length})</Text>
            </Pressable>
          )}
          <TextInput style={ui.input} accessibilityLabel="Find student" placeholder="Search by name or student ID"
            value={query} onChangeText={setQuery} />
          <Select label="Saved status" options={filters.map(value => ({ value, label: value }))}
            value={filter} onChange={setFilter} />
          {!visible.length && <Text>{roster.length ? 'No matching students.' : 'No students in this class.'}</Text>}
        </>
      )}
      {!!group && shown.map(row => (
        <View key={row._id} style={[ui.card, s.student]}>
          <View style={s.name}>
            <View style={{ flex: 1 }}>
              <Text style={s.heading}>{row.name}</Text>
              <Text style={ui.note}>{row.studentId}{group === ALL && ' · ' + row.group}</Text>
            </View>
            <Text style={ui.note}>{statusOf(row) === row.entry?.status
              ? (row.entry ? 'Saved: ' : '') + label(row.entry?.status)
              : 'Not saved yet'}</Text>
          </View>
          {!!row.entry?.note && <Text style={ui.note}>{row.entry.note}</Text>}
          <View style={s.statuses}>
            {statuses.map(name => {
              const value = name.toUpperCase();
              const selected = statusOf(row) === value;
              return (
                <Pressable key={name} accessibilityRole="button" disabled={busy}
                  accessibilityLabel={row.name + ' ' + name}
                  accessibilityState={{ selected }}
                  style={[s.status, selected && s.selected, selected && value === 'ABSENT' && s.absent]}
                  onPress={() => setDraft(current => ({ ...current, [row._id]: value }))}>
                  <Text style={selected ? ui.white : s.normal}>{name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {!!group && visible.length > shown.length && (
        <Pressable accessibilityRole="button" style={ui.input} onPress={() => setLimit(n => n + 20)}>
          <Text>Show more students</Text>
        </Pressable>
      )}
    </WorkspacePage>
  );
}

const s = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: '700', color: '#16355e' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  totals: { flexDirection: 'row', gap: 6 },
  metric: { flex: 1, alignItems: 'center', backgroundColor: '#f2f6ff', borderRadius: 10, paddingVertical: 8 },
  metricLabel: { fontSize: 12, color: '#687b92' },
  count: { fontSize: 17, fontWeight: '700', color: '#0755d7' },
  markAll: { alignItems: 'center', justifyContent: 'center', borderColor: '#0755d7' },
  markAllText: { color: '#0755d7', fontWeight: '700' },
  student: { padding: 12, gap: 10 },
  name: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  statuses: { flexDirection: 'row', gap: 6 },
  footer: {
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: '4%',
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#dce3ee',
  },
  primary: { flexGrow: 2, justifyContent: 'center' },
  secondary: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  status: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#d5e1f3',
    borderRadius: 10,
  },
  selected: { backgroundColor: '#0755d7', borderColor: '#0755d7' },
  absent: { backgroundColor: '#b91c1c', borderColor: '#b91c1c' },
  normal: { color: '#254568' },
  error: { color: '#a33136' },
});
