import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { save, localDay } from '@/api/workspace';
import { useLive } from '../live-data';
import { Text, TextInput } from '../responsive-text';
import { Select, ui } from '../workspace-ui';

type Entry = { _id: string; status: string; date: string };
export function Attendance({ id }: { id: string }) {
  const [day, setDay] = useState(localDay());
  const [status, setStatus] = useState('');
  const load = useCallback(
    () =>
      request<Entry[]>(
        '/school/attendance?studentId=' + encodeURIComponent(id),
      ),
    [id],
  );
  const { data, feedback, submit, loading, saving } = useLive(load);
  const entry = data?.find((row) => row.date === day);
  const date = new Date(day + 'T00:00:00Z');
  const valid =
    !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
  return (
    <View style={ui.card}>
      <Text style={{ fontWeight: '700' }}>Attendance Overview</Text>
      {feedback}
      <TextInput
        accessibilityLabel="Attendance date"
        placeholder="YYYY-MM-DD"
        style={ui.input}
        value={day}
        onChangeText={(v) => {
          setDay(v);
          setStatus('');
        }}
      />
      {data && <Text>Current: {entry?.status ?? 'Not marked'}</Text>}
      <Select
        label="Attendance status"
        value={status}
        onChange={setStatus}
        options={['PRESENT', 'ABSENT', 'LATE', 'LEAVE'].map((value) => ({
          label: value,
          value,
        }))}
      />
      <Pressable
        disabled={
          !valid ||
          !status ||
          !data ||
          loading ||
          saving ||
          status === entry?.status
        }
        style={ui.button}
        onPress={async () => {
          const ok = await submit(
            () =>
              entry
                ? save('/school/attendance/' + entry._id, { status }, 'PATCH')
                : save('/school/attendance', {
                    studentId: id,
                    date: day,
                    status,
                  }),
            'Attendance saved.',
          );
          if (ok) setStatus('');
        }}
      >
        <Text style={ui.white}>
          {entry ? 'Update Attendance' : 'Mark Attendance'}
        </Text>
      </Pressable>
      {!valid && <Text>Enter a valid date in YYYY-MM-DD format.</Text>}
      {data?.slice(0, 5).map((row) => (
        <Text key={row._id}>
          {row.date} · {row.status}
        </Text>
      ))}
    </View>
  );
}
