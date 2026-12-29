import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { listStudents } from '@/api/students';
import { localDay, save, type Named } from '@/api/workspace';
import { DateField } from '@/components/date-picker';
import { useLive } from '@/components/live-data';
import { Text } from '@/components/responsive-text';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

type Entry = { studentId: Named | null; status: string; note?: string };
const options = ['PRESENT', 'ABSENT', 'LATE', 'LEAVE'].map(value => ({ value, label: value }));

export default function BulkAttendance() {
  const [date, setDate] = useState(localDay());
  const [group, setGroup] = useState('');
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [review, setReview] = useState(false);
  const load = useCallback(async () => {
    const [students, entries] = await Promise.all([
      listStudents(),
      request<Entry[]>('/school/attendance?date=' + date),
    ]);
    return { students, date, entries };
  }, [date]);
  const { data, control, feedback, loading, saving, submit, refresh } = useLive(load);
  const students = data?.date === date ? data.students : [];
  const groups = [...new Set(students.map(s => s.grade + ' · ' + s.section))];
  const rows = students.filter(s => s.grade + ' · ' + s.section === group);
  const existing = new Map(data?.entries.map(e => [e.studentId?._id, e]));
  const changed = rows.filter(s => changes[s._id] && changes[s._id] !== existing.get(s._id)?.status);
  const records = changed.map(s => ({
    studentId: s._id,
    status: changes[s._id],
    note: existing.get(s._id)?.note,
  }));
  function reset() {
    setFailure('');
    setChanges({});
    setReview(false);
  }
  return (
    <WorkspacePage title="Class attendance" control={control}>
      {feedback}
      {!!failure && <Text accessibilityRole="alert" style={{ color: '#ac3030' }}>{failure}</Text>}
      {!saving && !review && (
        <>
          <DateField label="Attendance date" value={date} onChange={value => {
            reset();
            setDate(value);
          }} />
          <Select label="Class and section" value={group} options={groups.map(value => ({ value, label: value }))}
            onChange={value => {
              reset();
              setGroup(value);
            }} />
          <Text style={ui.note}>Only changed statuses will be saved. Changing class or date clears unsaved selections.</Text>
        </>
      )}
      {review && <Text>{date} · {group} · Absences may notify guardians.</Text>}
      {data && !loading && !students.length && <Text>No students available.</Text>}
      {(review ? changed : rows).map(s => (
        <View key={s._id} style={ui.card}>
          <Text>{s.name} · {s.studentId}</Text>
          <Text style={ui.note}>Current: {existing.get(s._id)?.status ?? 'Not marked'}</Text>
          {review ? <Text>{changes[s._id]}</Text> : (
            <Select label="Status" options={options}
              value={changes[s._id] ?? existing.get(s._id)?.status ?? ''}
              onChange={value => setChanges({ ...changes, [s._id]: value })} />
          )}
        </View>
      ))}
      {!!records.length && (
        <Pressable style={ui.button} disabled={loading || saving} onPress={async () => {
          if (!review) return setReview(true);
          setFailure('');
          const ok = await submit(async () => {
            try {
              await save('/school/attendance/bulk', { date, records });
            } catch (error) {
              setFailure((error instanceof Error ? error.message : 'Save failed.') +
                ' Some rows may have saved. Check the refreshed list before retrying.');
              throw error;
            }
          }, 'Attendance saved.');
          if (ok) reset();
          else {
            setReview(false);
            await refresh();
          }
        }}>
          <Text style={ui.white}>{review ? 'Confirm attendance' : 'Review changes'} ({records.length})</Text>
        </Pressable>
      )}
      {review && <Pressable disabled={saving} style={ui.input} onPress={() => setReview(false)}>
        <Text>Back to class</Text>
      </Pressable>}
    </WorkspacePage>
  );
}
