import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { request } from '@/api/client';
import { listStudents } from '@/api/students';
import { save, staff, services, type Service, type Session } from '@/api/workspace';
import { Action } from './api-actions';
import { DateField } from './date-picker';
import { useLive } from './live-data';
import { displayDate, RecordCard } from './record-card';
import { Text, TextInput } from './responsive-text';
import { StatusActions } from './status-actions';
import { Select, WorkspacePage, ui } from './workspace-ui';

const servicePath = '/barber/services';
const schoolPath = '/school/barber/appointments';
const loadServices = () => services(false);

function BackToBookings() {
  return (
    <Pressable style={ui.input} onPress={() => router.replace('/barber/appointments')}>
      <Text>Back to client bookings</Text>
    </Pressable>
  );
}

export function ManageServices() {
  const { data, submit, feedback, control, saving, loading } = useLive(loadServices);
  const [draft, setDraft] = useState<{ id: string; name: string; price: string; minutes: string }>();
  const [confirm, setConfirm] = useState(false);
  const busy = loading || saving;
  async function update() {
    if (!draft) return;
    const path = servicePath + '/' + draft.id;
    const ok = await submit(async () => {
      if (confirm) return request(path, { method: 'DELETE' });
      if (draft.name.trim().length < 2 || !/^\d+(\.\d{1,2})?$/.test(draft.price)
        || !/^\d+$/.test(draft.minutes) || Number(draft.minutes) < 5) {
        throw new Error('Enter a service name, a non-negative price and at least 5 minutes.');
      }
      return save(path, {
        name: draft.name.trim(),
        durationMinutes: Number(draft.minutes),
        priceInPaisas: Math.round(Number(draft.price) * 100),
      }, 'PATCH');
    }, confirm ? 'Service deactivated.' : 'Service updated.');
    if (ok) {
      setDraft(undefined);
      setConfirm(false);
    }
  }
  return (
    <WorkspacePage title="Barber services" control={control}>
      <BackToBookings />
      {feedback}
      {data?.length === 0 && <Text>Add Cutting from client bookings to get started.</Text>}
      {data?.map(item => (
        <View key={item._id} style={ui.card}>
          <Text style={ui.title}>{item.name}</Text>
          <Text>Rs. {item.priceInPaisas / 100} · {item.durationMinutes} min</Text>
          {item.isActive === false ? <Text>Inactive</Text> : draft?.id === item._id ? (
            <>
              {confirm ? (
                <Text>Deactivate {item.name}? This removes it from future bookings. The API does not support reactivation or reusing this name.</Text>
              ) : (
                <>
                  <Text>Name</Text>
                  <TextInput style={ui.input} value={draft.name} onChangeText={name => setDraft({ ...draft, name })} />
                  <Text>Price (Rs.)</Text>
                  <TextInput style={ui.input} keyboardType="decimal-pad" value={draft.price}
                    onChangeText={price => setDraft({ ...draft, price })} />
                  <Text>Duration (minutes)</Text>
                  <TextInput style={ui.input} keyboardType="number-pad" value={draft.minutes}
                    onChangeText={minutes => setDraft({ ...draft, minutes })} />
                </>
              )}
              <Pressable style={ui.button} disabled={busy} onPress={update}>
                <Text style={ui.white}>{confirm ? 'Confirm deactivation' : 'Save service'}</Text>
              </Pressable>
              {!confirm && <Pressable style={ui.input} disabled={busy} onPress={() => setConfirm(true)}>
                <Text style={{ color: '#ac3030' }}>Deactivate service</Text>
              </Pressable>}
              <Pressable style={ui.input} disabled={busy} onPress={() => {
                setConfirm(false);
                setDraft(undefined);
              }}><Text>Cancel</Text></Pressable>
            </>
          ) : (
            <Action label="Manage service" disabled={busy || !!draft} run={async () => {
              const s = await request<Service>(servicePath + '/' + item._id);
              setDraft({ id: s._id, name: s.name, price: String(s.priceInPaisas / 100), minutes: String(s.durationMinutes) });
            }} />
          )}
        </View>
      ))}
    </WorkspacePage>
  );
}

export function VisitDetails({ path }: { path: string }) {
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
  const [students, team, visits] = await Promise.all([
    listStudents(), staff(), request<Session[]>(schoolPath),
  ]);
  return { students, team, visits };
}

export function StudentBookings() {
  const { data, control, feedback, loading, saving, submit } = useLive(loadVisits);
  const [studentId, setStudent] = useState('');
  const [barber, setBarber] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const busy = saving || loading;
  async function book() {
    const ok = await submit(async () => {
      const staffName = data?.team.find(item => item._id === barber)?.name;
      if (!data?.students.some(s => s._id === studentId) || !staffName || !date ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw new Error('Select a student, barber, date and valid 24-hour time.');
      }
      const start = new Date(date + 'T' + time);
      if (start.getTime() <= Date.now()) throw new Error('Select a future time.');
      return save(schoolPath, { studentId, staffName, scheduledAt: start.toISOString(), notes: notes.trim() });
    }, 'Student appointment booked.');
    if (ok) {
      setTime('');
      setNotes('');
    }
  }
  return (
    <WorkspacePage title="Student appointments" control={control}>
      <BackToBookings />
      <Text style={ui.note}>School facility only. The student needs a paid fee invoice for the visit month. These bookings are separate from client appointments.</Text>
      {feedback}
      {data && <View style={ui.card}>
        <Select label="Student" required value={studentId} onChange={setStudent}
          options={data.students.map(s => ({ value: s._id, label: s.name + ' · ' + s.studentId }))} />
        <Select label="Barber" required value={barber} onChange={setBarber}
          options={data.team.map(b => ({ value: b._id, label: b.name }))} />
        <DateField label="Visit date" value={date} onChange={setDate} />
        <TextInput style={ui.input} placeholder="Local time (14:30)" value={time} keyboardType="number-pad"
          maxLength={5} onChangeText={value => {
            const digits = value.replace(/\D/g, '').slice(0, 4);
            setTime(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits);
          }} />
        <TextInput style={ui.input} placeholder="Notes (optional)" value={notes} onChangeText={setNotes} />
        <Pressable style={ui.button} disabled={busy} onPress={book}>
          <Text style={ui.white}>Book student appointment</Text>
        </Pressable>
      </View>}
      {data?.visits.length === 0 && <Text>No student appointments yet.</Text>}
      {data?.visits.map(v => (
        <RecordCard key={v._id} title={v.studentId?.name || 'Student unavailable'}
          subtitle={v.staffName || 'Unassigned'} status={v.status}
          details={[
            ['calendar-outline', displayDate(new Date(v.scheduledAt))],
            ['time-outline', new Date(v.scheduledAt).toLocaleTimeString()],
          ]}>
          <VisitDetails key={v.status} path={schoolPath + '/' + v._id} />
          <StatusActions status={v.status} disabled={busy} change={status =>
            submit(() => save(schoolPath + '/' + v._id + '/status', { status }, 'PATCH'), 'Appointment updated.')
          } />
        </RecordCard>
      ))}
    </WorkspacePage>
  );
}
