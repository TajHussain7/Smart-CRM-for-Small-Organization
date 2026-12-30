import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { request } from '@/api/client';
import { listStudents } from '@/api/students';
import { save, services, invoices, studentVisits, visitPath, visitTime, type Service } from '@/api/workspace';
import { Action } from './api-actions';
import { DateField } from './date-picker';
import { useLive } from './live-data';
import { RecordCard } from './record-card';
import { Text, TextInput } from './responsive-text';
import { StatusActions } from './status-actions';
import { Select, WorkspacePage, ui } from './workspace-ui';

const servicePath = '/barber/services';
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
  const [students, bills, visits] = await Promise.all([
    listStudents(), invoices(), studentVisits(),
  ]);
  return { students, bills, visits };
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
    [v.studentId?.name, v.staffName, v.notes, visitTime(v.scheduledAt)].join(' ')
      .toLowerCase().includes(query.trim().toLowerCase()));
  const ready = invoice?.status === 'PAID' && !conflict &&
    data?.students.some(s => s._id === studentId) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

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
        <Text style={ui.title}>Student appointments</Text>
        <Text style={ui.note}>A paid school invoice is required for the visit month.</Text>
        <Pressable style={ui.input} onPress={() => router.push('/barber/appointments')}>
          <Text>Client bookings and services</Text>
        </Pressable>
      </View>
      {feedback}
      {data && <View style={ui.card}>
        <Select label="Student" required value={studentId} onChange={setStudent}
          options={data.students.map(s => ({ value: s._id, label: s.name + ' · ' + s.studentId }))} />
        <TextInput style={ui.input} placeholder="Barber name (optional)" value={barber} onChangeText={setBarber} />
        <DateField label="Visit date" value={date} onChange={setDate} />
        {!!studentId && !!date && <Text>Visit month fee: {invoice?.status || 'No invoice found'}</Text>}
        <TextInput style={ui.input} placeholder="Time in PKT (14:30)" value={time} keyboardType="number-pad"
          maxLength={5} onChangeText={value => {
            const digits = value.replace(/\D/g, '').slice(0, 4);
            setTime(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits);
          }} />
        {conflict && <Text accessibilityRole="alert">Student or barber already booked within 30 minutes.</Text>}
        <TextInput style={ui.input} placeholder="Notes (optional)" value={notes} onChangeText={setNotes} />
        <Pressable style={[ui.button, (!ready || busy) && { opacity: 0.55 }]} disabled={!ready || busy} onPress={book}>
          <Text style={ui.white}>Book student appointment</Text>
        </Pressable>
      </View>}
      <Text style={ui.title}>Appointment history</Text>
      <TextInput style={ui.input} placeholder="Student, barber or date" value={query} onChangeText={setQuery} />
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
          <StatusActions status={v.status} disabled={busy} change={status =>
            submit(() => save(visitPath + '/' + v._id + '/status', { status }, 'PATCH'), 'Appointment updated.')
          } />
        </RecordCard>
      ))}
    </WorkspacePage>
  );
}
