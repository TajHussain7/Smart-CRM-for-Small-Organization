import { router } from 'expo-router';
import { useState } from 'react';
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
    services(),
  ]);
  return { people, visits, team, catalog };
}
function ClientForm({
  person,
  submit,
  disabled,
}: {
  person?: Client;
  submit: (fn: () => Promise<unknown>, message: string) => Promise<boolean>;
  disabled: boolean;
}) {
  const [name, setName] = useState(person?.name ?? '');
  const [phone, setPhone] = useState(person?.phone ?? '');
  const [email, setEmail] = useState(person?.email ?? '');
  const [style, setStyle] = useState(person?.style ?? '');
  const [preferences, setPreferences] = useState(
    person?.preferences?.join(', ') ?? '',
  );
  const [notes, setNotes] = useState(person?.notes ?? '');
  const [loyaltyMember, setLoyalty] = useState(person?.loyaltyMember ?? false);
  async function saveClient() {
    const body = {
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      style,
      notes,
      loyaltyMember,
      preferences: preferences
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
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
      <Text style={ui.title}>Client Information</Text>
      <TextInput
        style={ui.input}
        placeholder="Full Name *"
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={ui.input}
        placeholder="Phone *"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />
      <TextInput
        style={ui.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={ui.input}
        placeholder="Preferred style"
        value={style}
        onChangeText={setStyle}
      />
      <TextInput
        style={ui.input}
        placeholder="Preferences, separated by commas"
        value={preferences}
        onChangeText={setPreferences}
      />
      <TextInput
        style={ui.input}
        placeholder="Notes"
        value={notes}
        onChangeText={setNotes}
      />
      <Text>Loyalty member</Text>
      <Switch value={loyaltyMember} onValueChange={setLoyalty} />
      <Pressable style={ui.button} disabled={disabled} onPress={saveClient}>
        <Text style={ui.white}>{person ? 'Save Changes' : 'Add Client'}</Text>
      </Pressable>
    </View>
  );
}
function Directory({ page, clientId }: { page: string; clientId?: string }) {
  const live = useLive(directory);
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
                {person.style} {person.preferences?.join(', ')}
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
  const [serviceId, setService] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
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
              label: s.name + ' · Rs. ' + s.priceInPaisas / 100,
              value: s._id,
            }))}
            value={serviceId}
            onChange={setService}
          />
          {!data.catalog.length && (
            <Text>No active services in this workspace.</Text>
          )}
          <TextInput
            style={ui.input}
            placeholder="Date (YYYY-MM-DD)"
            value={date}
            onChangeText={setDate}
          />
          <TextInput
            style={ui.input}
            placeholder="Time (HH:MM, 24-hour)"
            value={time}
            onChangeText={setTime}
          />
          <TextInput
            style={ui.input}
            placeholder="Notes"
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
        <View key={b._id} style={ui.card}>
          <Text style={{ fontWeight: '700' }}>
            {b.clientId?.name} · {b.serviceId?.name}
          </Text>
          <Text>
            {b.barberId?.name} · {b.date} {b.time}
          </Text>
          <Text>
            {b.status}
            {b.serviceId ? ' · Rs. ' + b.serviceId.priceInPaisas / 100 : ''}
          </Text>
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
        </View>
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
  if (page === 'appointments' || page === 'payments')
    return <Appointments record={page === 'payments'} initial={clientId} />;
  return <Directory page={page} clientId={clientId} />;
}
