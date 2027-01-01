import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { request } from '@/api/client';
import { localDay } from '@/api/workspace';
import { DateField } from '@/components/date-picker';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { WorkspacePage, ui } from '@/components/workspace-ui';

type Register = {
  teachers: { _id: string; name: string; subject: string }[];
  records: { _id: string; teacherId: string; status: string; notes?: string }[];
};
type Draft = Record<string, { status?: string; notes?: string }>;

const path = '/school/teacher-attendance';
const statuses = ['Present', 'Absent', 'Late', 'Leave'];
const label = (value?: string) =>
  statuses.find(s => s.toUpperCase() === value) ?? 'Not marked';

export default function TeacherAttendance() {
  const [date, setDate] = useState(localDay);
  return <DailyRegister key={date} date={date} onDate={setDate} />;
}

function DailyRegister({ date, onDate }: { date: string; onDate: (value: string) => void }) {
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const [removing, setRemoving] = useState('');
  const load = useCallback(() => request<Register>(path + '?date=' + date), [date]);
  const { data, control, feedback, loading, saving, submit, error } = useLive(load);
  const entries = new Map(data?.records.map(r => [r.teacherId, r]));
  const rows = (data?.teachers ?? []).map(teacher => {
    const entry = entries.get(teacher._id);
    const status = draft[teacher._id]?.status ?? entry?.status;
    const notes = draft[teacher._id]?.notes ?? entry?.notes ?? '';
    const changed = !!status && (status !== entry?.status || notes.trim() !== (entry?.notes ?? ''));
    return { ...teacher, entry, status, notes, changed };
  });
  const changes = rows.filter(row => row.changed);
  const marked = rows.filter(row => row.status).length;
  const count = (name: string) => rows.filter(row => row.status === name.toUpperCase()).length;
  const visible = rows.filter(row =>
    [row.name, row.subject].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const busy = saving || loading;

  function edit(id: string, change: Draft[string]) {
    setRemoving('');
    setDraft(current => ({ ...current, [id]: { ...current[id], ...change } }));
  }

  function markAllPresent() {
    setQuery('');
    setRemoving('');
    setDraft(current => Object.fromEntries(
      rows.map(row => [row._id, { ...current[row._id], status: 'PRESENT' }])));
  }

  async function save() {
    if (busy || !changes.length) return;
    const records = changes.map(row => ({ teacherId: row._id, status: row.status, notes: row.notes.trim() }));
    const totals = statuses.map(name => count(name) + ' ' + name.toLowerCase()).join(', ');
    const ok = await submit(
      () => request(path, { method: 'POST', body: JSON.stringify({ date, records }) }),
      `Teacher attendance saved: ${totals}.`,
    );
    if (ok) setDraft({});
  }

  async function remove(id: string, name: string) {
    if (removing !== id) return setRemoving(id);
    await submit(() => request(path + '/' + id, { method: 'DELETE' }), `Attendance removed for ${name}.`);
    setRemoving('');
  }

  const footer = (changes.length > 0 || !!feedback) && (
    <View style={s.footer}>
      {feedback}
      {changes.length > 0 && (
        <>
          <Text style={ui.note}>
            {changes.length} not saved{rows.length > marked && ` · ${rows.length - marked} not marked`}
          </Text>
          <View style={s.wrap}>
            <Pressable accessibilityRole="button" style={[ui.input, s.secondary]} disabled={busy}
              onPress={() => setDraft({})}>
              <Text>Discard</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[ui.button, s.primary]} disabled={busy} onPress={save}>
              <Text style={ui.white}>{saving ? 'Saving…' : 'Save attendance'}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );

  return (
    <WorkspacePage title="Teacher Attendance" control={saving ? undefined : control} footer={footer}>
      {changes.length ? (
        <View>
          <Text style={s.heading}>{date}</Text>
          <Text style={ui.note}>Save or discard to change the date.</Text>
        </View>
      ) : <DateField label="Attendance date" value={date} onChange={onDate} />}
      {loading && !data && <Text>Loading teachers…</Text>}
      {data && !rows.length && !error && (
        <Text style={ui.note}>No teachers yet. Add teachers from Timetable first.</Text>
      )}
      {rows.length > 0 && (
        <>
          <View style={s.totals}>
            {[['Marked', marked + '/' + rows.length], ...statuses.map(name => [name, count(name)])].map(([name, total]) => (
              <View key={name} style={s.metric}>
                <Text style={s.metricLabel}>{name}</Text>
                <Text style={s.count}>{total}</Text>
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" style={[ui.input, s.markAll]} disabled={busy} onPress={markAllPresent}>
            <Text style={s.markAllText}>Mark all present ({rows.length})</Text>
          </Pressable>
          <TextInput style={ui.input} accessibilityLabel="Find teacher" placeholder="Search by name or subject"
            value={query} onChangeText={setQuery} />
          {!visible.length && <Text>No matching teachers.</Text>}
        </>
      )}
      {visible.map(row => (
        <View key={row._id} style={[ui.card, s.teacher]}>
          <View style={s.name}>
            <View style={{ flex: 1 }}>
              <Text style={s.heading}>{row.name}</Text>
              <Text style={ui.note}>{row.subject}</Text>
            </View>
            <Text style={ui.note}>
              {row.changed ? 'Not saved yet' : (row.entry ? 'Saved: ' : '') + label(row.entry?.status)}
            </Text>
          </View>
          <View style={s.statuses}>
            {statuses.map(name => {
              const value = name.toUpperCase();
              const selected = row.status === value;
              return (
                <Pressable key={name} accessibilityRole="button" disabled={busy}
                  accessibilityLabel={row.name + ' ' + name}
                  accessibilityState={{ selected }}
                  style={[s.status, selected && s.selected, selected && value === 'ABSENT' && s.absent]}
                  onPress={() => edit(row._id, { status: value })}>
                  <Text style={selected ? ui.white : s.normal}>{name}</Text>
                </Pressable>
              );
            })}
          </View>
          {!!row.status && (
            <TextInput style={ui.input} accessibilityLabel={'Note for ' + row.name} placeholder="Note (optional)"
              maxLength={500} editable={!busy} value={row.notes} onChangeText={notes => edit(row._id, { notes })} />
          )}
          {row.entry && !changes.length && (
            <Pressable accessibilityRole="button" accessibilityLabel={'Remove attendance of ' + row.name}
              style={s.remove} disabled={busy} onPress={() => remove(row.entry!._id, row.name)}>
              <Text style={s.removeText}>{removing === row.entry._id ? 'Tap again to remove' : 'Remove entry'}</Text>
            </Pressable>
          )}
        </View>
      ))}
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
  teacher: { padding: 12, gap: 10 },
  name: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  statuses: { flexDirection: 'row', gap: 6 },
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
  remove: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  removeText: { color: '#b91c1c' },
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
});
