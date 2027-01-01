import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { listStudents } from '@/api/students';
import { save, staff, invoices, studentVisits, visitPath, visitTime } from '@/api/workspace';
import { Action } from './api-actions';
import { DateField } from './date-picker';
import { useLive } from './live-data';
import { RecordCard } from './record-card';
import { Text, TextInput } from './responsive-text';
import { StatusActions } from './status-actions';
import { TimeField, validTime } from './time-field';
import { Select, WorkspacePage, ui } from './workspace-ui';

function VisitDetails({ path }: { path: string }) {
  const [details, setDetails] = useState<string>();
  if (details) return (
    <View>
      <Text>{details}</Text>
      <Pressable style={ui.input} onPress={() => setDetails(undefined)}><Text>Hide details</Text></Pressable>
    </View>
  );
  return <Action label="View details" run={async () => {
    const row = await request<{ notes?: string; status: string }>(path);
    setDetails(row.status + ' · ' + (row.notes || 'No notes'));
  }} />;
}

async function loadVisits() {
  const [students, bills, visits, team] = await Promise.all([
    listStudents(), invoices(), studentVisits(), staff(),
  ]);
  return { students, bills, visits, team };
}

export function StudentBookings() {
  const { data, control, feedback, loading, saving, submit } = useLive(loadVisits);
  const [studentId, setStudent] = useState('');
  const [barber, setBarber] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const busy = saving || loading;
  const invoice = data?.bills.find(i => i.studentId?._id === studentId &&
    i.year === Number(date.slice(0, 4)) && i.month === Number(date.slice(5, 7)));
  const start = new Date(date + 'T' + time + ':00+05:00');
  const conflict = data?.visits.some(v =>
    ['CONFIRMED', 'IN_PROGRESS'].includes(v.status) &&
    (v.studentId?._id === studentId || (barber.trim() && barber.trim() === v.staffName)) &&
    Math.abs(Date.parse(v.scheduledAt) - start.getTime()) <= 30 * 60000);
  const rows = data?.visits.filter(v => (!filter || filter === v.status) &&
    [v.studentId?.name, v.studentId?.studentId, v.staffName, v.notes, visitTime(v.scheduledAt)].join(' ')
      .toLowerCase().includes(query.trim().toLowerCase()));
  const ready = invoice?.status === 'PAID' && !conflict &&
    data?.students.some(s => s._id === studentId) && validTime(time);

  async function book() {
    if (!ready || busy) return;
    const ok = await submit(async () => {
      if (start.getTime() <= Date.now()) throw new Error('Select a future time.');
      return save(visitPath, {
        studentId,
        staffName: barber.trim() || undefined,
        scheduledAt: start.toISOString(),
        notes: notes.trim() || undefined,
      });
    }, 'Student appointment booked.');
    if (ok) {
      setTime('');
      setNotes('');
      setQuery('');
      setFilter('');
    }
  }
  return (
    <WorkspacePage title="Barber Management" control={control}>
      <View style={ui.card}>
        <Text style={ui.title}>Book student appointment</Text>
        <Text style={ui.note}>A paid school invoice is required for the visit month.</Text>
      </View>
      {feedback}
      {data && <View style={ui.card}>
        <Select label="Student" required value={studentId} onChange={setStudent}
          options={data.students.map(s => ({ value: s._id, label: s.name + ' · ' + s.studentId }))} />
        <TextInput style={ui.input} placeholder="Barber name (optional)" value={barber} onChangeText={setBarber} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {data.team.filter(t => t.name !== barber).map(t => (
            <Pressable key={t._id} accessibilityRole="button" accessibilityLabel={'Use barber ' + t.name}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: '#eaf2ff' }}
              onPress={() => setBarber(t.name)}>
              <Text style={{ color: '#0755d7', fontWeight: '600', fontSize: 14 }}>{t.name}</Text>
            </Pressable>
          ))}
        </View>
        <DateField label="Visit date" value={date} onChange={setDate} />
        {!!studentId && !!date && <Text>Visit month fee: {invoice?.status || 'No invoice found'}</Text>}
        <TimeField label="Time in PKT (14:30)" value={time} onChange={setTime} />
        {conflict && <Text accessibilityRole="alert">Student or barber already booked within 30 minutes.</Text>}
        <TextInput style={ui.input} placeholder="Notes (optional)" value={notes} onChangeText={setNotes} />
        <Pressable style={[ui.button, (!ready || busy) && { opacity: 0.55 }]} disabled={!ready || busy} onPress={book}>
          <Text style={ui.white}>Book student appointment</Text>
        </Pressable>
      </View>}
      <Text style={ui.title}>Student appointments{rows ? ' (' + rows.length + ')' : ''}</Text>
      <TextInput style={ui.input} placeholder="Student, ID, barber or date" value={query} onChangeText={setQuery} />
      <Select label="Status" value={filter} onChange={setFilter}
        options={['', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW', 'CANCELLED'].map(value => ({
          value, label: value.replaceAll('_', ' ') || 'All statuses',
        }))} />
      {rows?.length === 0 && <Text>No matching student appointments.</Text>}
      {rows?.map(v => (
        <RecordCard key={v._id} title={v.studentId?.name || 'Student unavailable'}
          subtitle={v.staffName || 'Unassigned'} status={v.status}
          details={[['calendar-outline', visitTime(v.scheduledAt)]]}>
          <VisitDetails key={v.status} path={visitPath + '/' + v._id} />
          <StatusActions confirm status={v.status} disabled={busy} change={status =>
            submit(() => save(visitPath + '/' + v._id + '/status', { status }, 'PATCH'), 'Appointment updated.')
          } />
        </RecordCard>
      ))}
    </WorkspacePage>
  );
}
