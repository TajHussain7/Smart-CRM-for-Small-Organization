import { request } from '@/api/client';
import { ManageServices, StudentBookings, VisitDetails } from './barber-operations';
import { RecordCard, displayDate } from '@/components/record-card';
import { DateField } from './date-picker';
import { listStudents, type StudentRecord } from '@/api/students';
import { router } from 'expo-router';
import { useState, useCallback } from 'react';
import { Pressable, Switch, View } from 'react-native';
import {
  clients,
  services,
  bookings,
  staff,
  save,
  type Client,
  type Named,
} from '@/api/workspace';
import { useLive } from './live-data';
import { Text, TextInput } from './responsive-text';
import { StatusActions } from './status-actions';
import { Select, WorkspacePage, ui } from './workspace-ui';

function go(screen: string, clientId?: string) {
  router.push({ pathname: '/barber/[screen]', params: { screen, clientId } });
}
function options(items: Named[]) {
  return items.map((item) => ({ value: item._id, label: item.name }));
}
async function directory() {
  const [people, visits] = await Promise.all([clients(), bookings()]);
  return { people, visits };
}
async function calendar() {
  const [people, visits, team, catalog] = await Promise.all([
    clients(),
    bookings(),
    staff(),
    services(false),
  ]);
  return {
    people, visits, team,
    catalog: catalog.filter(s => s.isActive !== false),
    hasCutting: catalog.some(s => s.name.trim().toLowerCase() === 'cutting'),
  };
}
async function noStudents(): Promise<StudentRecord[]> {
  return [];
}

function ClientForm({
  person,
  people,
  submit,
  disabled,
}: {
  person?: Client;
  people: Client[];
  submit: (fn: () => Promise<unknown>, message: string) => Promise<boolean>;
  disabled: boolean;
}) {
  const [query, setQuery] = useState('');
  const [studentId, setStudentId] = useState('');
  const { data: students, feedback } = useLive(person ? noStudents : listStudents);
  const matches = (students ?? []).filter((row) =>
    `${row.name} ${row.studentId}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const student = matches.find((row) => row._id === studentId);
  const duplicate = student && people.some((row) =>
    row.phone === student.guardianPhone ||
    (student.guardianEmail && row.email?.toLowerCase() === student.guardianEmail.toLowerCase()),
  );
  const [notes, setNotes] = useState(person?.notes ?? '');
  const [loyaltyMember, setLoyalty] = useState(person?.loyaltyMember ?? false);
  async function saveClient() {
    if (!person && (!student || duplicate)) return;
    const body = {
      ...(student && !person
        ? {
            name: student.name,
            phone: student.guardianPhone,
            email: student.guardianEmail || undefined,
          }
        : {}),
      style: 'Cutting',
      preferences: ['Cutting'],
      notes,
      loyaltyMember,
    };
    const ok = await submit(
      () =>
        person
          ? save('/barber/clients/' + person._id, body, 'PATCH')
          : save('/barber/clients', body),
      'Client saved.',
    );
    if (ok && !person) router.replace('/barber/clients');
  }
  return (
    <View style={ui.card}>
      {person ? (
        <Text style={ui.title}>{person.name} · {person.phone}</Text>
      ) : (
        <>
          {feedback}
          <TextInput
            style={ui.input}
            accessibilityLabel="Search students"
            placeholder="Search name or student ID"
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setStudentId('');
            }}
          />
          <Select
            label="Registered student"
            required
            options={matches.map((row) => ({
              value: row._id,
              label: `${row.name} · ${row.studentId} · ${row.grade} ${row.section}`,
            }))}
            value={studentId}
            onChange={setStudentId}
          />
          {students && !matches.length && <Text>No matching students.</Text>}
          {student && (
            <Text>Guardian contact: {student.guardianPhone} {student.guardianEmail}</Text>
          )}
          {duplicate && (
            <Text accessibilityRole="alert">
              This guardian phone or email is already in use. Each client needs unique contact details.
            </Text>
          )}
        </>
      )}
      <Text>Service preference: Cutting</Text>
      <TextInput
        style={ui.input}
        placeholder="Notes"
        value={notes}
        onChangeText={setNotes}
      />
      <Text>Loyalty member</Text>
      <Switch value={loyaltyMember} onValueChange={setLoyalty} />
      <Pressable style={ui.button} disabled={disabled || (!person && (!student || duplicate))} onPress={saveClient}>
        <Text style={ui.white}>{person ? 'Save Changes' : 'Add Client'}</Text>
      </Pressable>
    </View>
  );
}
function Directory({ page, clientId }: { page: string; clientId?: string }) {
  const load = useCallback(async () => {
    if (page !== 'profile' || !clientId) return directory();
    const [client, visits] = await Promise.all([
      request<Client>('/barber/clients/' + encodeURIComponent(clientId)),
      bookings(),
    ]);
    return { people: [client], visits };
  }, [page, clientId]);
  const live = useLive(load);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(false);
  const { data, control, feedback, submit, saving, loading } = live;
  const person = data?.people.find((c) => c._id === clientId);
  const rows = data?.people.filter((c) =>
    [c.name, c.phone, c.email, c.style]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const title =
    page === 'profile'
      ? 'Client Profile'
      : page === 'add-client'
        ? 'Add Client'
        : 'Client List';
  return (
    <WorkspacePage title={title} control={control}>
      {feedback}
      {page === 'clients' ? (
        <>
          <Pressable style={ui.button} onPress={() => go('add-client')}>
            <Text style={ui.white}>Add Client</Text>
          </Pressable>
          <TextInput
            style={ui.input}
            placeholder="Search clients"
            value={search}
            onChangeText={setSearch}
          />
          {rows?.length === 0 && <Text>No matching clients.</Text>}
          {rows?.map((c) => (
            <Pressable
              key={c._id}
              style={ui.card}
              onPress={() => go('profile', c._id)}
            >
              <Text style={{ fontWeight: '700' }}>{c.name}</Text>
              <Text>
                {c.phone} · {c.loyaltyPoints} points
              </Text>
            </Pressable>
          ))}
        </>
      ) : (
        <>
          <Pressable onPress={() => router.replace('/barber/clients')}>
            <Text>View all clients</Text>
          </Pressable>
          {page === 'add-client' || (editing && person) ? (
            <ClientForm
              people={data?.people ?? []}
              person={person}
              submit={submit}
              disabled={saving || loading}
            />
          ) : person ? (
            <View style={ui.card}>
              <Text style={ui.title}>{person.name}</Text>
              <Text>
                {person.phone} {person.email}
              </Text>
              <Text>
                {person.style || person.preferences?.join(', ')}
              </Text>
              <Text>{person.notes}</Text>
              <Text>{person.loyaltyPoints} loyalty points</Text>
              <Pressable style={ui.button} onPress={() => setEditing(true)}>
                <Text style={ui.white}>Edit Client</Text>
              </Pressable>
              <Pressable
                style={ui.input}
                onPress={() => go('appointments', person._id)}
              >
                <Text>Book Appointment</Text>
              </Pressable>
              {data?.visits
                .filter((b) => b.clientId?._id === clientId)
                .map((b) => (
                  <Text key={b._id}>
                    {b.date} · {b.serviceId?.name} · {b.status}
                  </Text>
                ))}
            </View>
          ) : (
            data && <Text>Client not found.</Text>
          )}
        </>
      )}
    </WorkspacePage>
  );
}
function Appointments({
  record,
  initial,
}: {
  record: boolean;
  initial?: string;
}) {
  const { data, control, feedback, submit, saving, loading } =
    useLive(calendar);
  const [clientId, setClient] = useState(initial ?? '');
  const [barberId, setBarber] = useState('');
  const [chosenService, setService] = useState('');
  const cutting = data?.catalog.find((item) => item.name.trim().toLowerCase() === 'cutting');
  const serviceId = data?.catalog.find((item) => item._id === chosenService)?._id
    ?? cutting?._id ?? '';
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  async function addCutting() {
    setError('');
    await submit(async () => {
      const created = await save<Named>('/barber/services', {
        name: 'Cutting',
        durationMinutes: 30,
        priceInPaisas: 50000,
      });
      setService(created._id);
    }, 'Cutting added.');
  }

  async function book() {
    const stamp = new Date(date + 'T' + time + ':00Z');
    if (
      !clientId ||
      !barberId ||
      !serviceId ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      isNaN(stamp.getTime()) ||
      stamp.toISOString().slice(0, 10) !== date
    ) {
      setError('Choose a client, barber, service and valid date and time.');
      return;
    }
    setError('');
    const ok = await submit(
      () =>
        save('/barber/appointments', {
          clientId,
          barberId,
          serviceId,
          date,
          time,
          notes,
        }),
      'Appointment booked.',
    );
    if (ok) {
      setTime('');
      setNotes('');
    }
  }
  return (
    <WorkspacePage
      title={record ? 'Record Service' : 'Book Appointments'}
      control={control}
    >
      {feedback}
      {!record && (
        <View style={ui.card}>
          <Pressable style={ui.input} onPress={() => go('student-visits')}>
            <Text>School facility · Student appointments</Text>
          </Pressable>
          <Pressable style={ui.input} onPress={() => go('services')}>
            <Text>Manage barber services</Text>
          </Pressable>
        </View>
      )}
      {!record && data && (
        <View style={ui.card}>
          <Select
            label="Client"
            required
            options={options(data.people)}
            value={clientId}
            onChange={setClient}
          />
          <Select
            label="Barber"
            required
            options={options(data.team)}
            value={barberId}
            onChange={setBarber}
          />
          <Select
            label="Service"
            required
            options={data.catalog.map((s) => ({
              label: `${s.name} · Rs. ${s.priceInPaisas / 100} · ${s.durationMinutes} min`,
              value: s._id,
            }))}
            value={serviceId}
            onChange={setService}
          />
          {!data.hasCutting && (
            <Pressable
              accessibilityRole="button"
              style={ui.button}
              disabled={loading || saving}
              onPress={addCutting}
            >
              <Text style={ui.white}>Add Cutting · Rs. 500 · 30 min</Text>
            </Pressable>
          )}
          <Text style={ui.note}>Appointment date *</Text>
          <DateField label="Appointment date" value={date} onChange={setDate} />
          <TextInput
            style={ui.input}
            accessibilityLabel="Appointment time"
            placeholder="Time (24-hour, e.g. 14:30)"
            keyboardType="number-pad"
            maxLength={5}
            value={time}
            onChangeText={(input) => {
              const digits = input.replace(/\D/g, '').slice(0, 4);
              setTime(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits);
            }}
          />
          <TextInput
            style={ui.input}
            accessibilityLabel="Appointment notes"
            placeholder="Notes (optional)"
            value={notes}
            onChangeText={setNotes}
          />
          {!!error && <Text accessibilityRole="alert">{error}</Text>}
          <Pressable
            style={ui.button}
            disabled={saving || loading}
            onPress={book}
          >
            <Text style={ui.white}>Book Appointment</Text>
          </Pressable>
        </View>
      )}
      {record && (
        <Text style={ui.note}>
          Completing a service updates appointment status only. Payments are not
          recorded here.
        </Text>
      )}
      <Text style={ui.title}>Appointments</Text>
      {data?.visits.length === 0 && <Text>No appointments yet.</Text>}
      {data?.visits.map((b) => (
        <RecordCard
          key={b._id}
          title={b.clientId?.name || 'Client unavailable'}
          subtitle={b.serviceId
            ? `${b.serviceId.name} · Rs. ${b.serviceId.priceInPaisas / 100}`
            : 'Service unavailable'}
          status={b.status}
          details={[
            ['calendar-outline', displayDate(new Date(b.date + 'T00:00:00'))],
            ['time-outline', b.time],
            ['person-outline', 'Barber: ' + (b.barberId?.name || 'Unassigned')],
          ]}
        >
          <VisitDetails key={b.status} path={'/barber/appointments/' + b._id} />
          <StatusActions
            barber
            status={b.status}
            disabled={saving || loading}
            change={(status) =>
              submit(
                () =>
                  save(
                    '/barber/appointments/' + b._id + '/status',
                    { status },
                    'PATCH',
                  ),
                'Appointment updated.',
              )
            }
          />
        </RecordCard>
      ))}
    </WorkspacePage>
  );
}
export default function BarberScreen({
  page,
  clientId,
}: {
  page: string;
  clientId?: string;
}) {
  if (page === 'services') return <ManageServices />;
  if (page === 'student-visits') return <StudentBookings />;
  if (page === 'appointments' || page === 'payments')
    return <Appointments record={page === 'payments'} initial={clientId} />;
  return <Directory page={page} clientId={clientId} />;
}
