import { RecordCard, displayDate, readable } from '@/components/record-card';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { request } from '@/api/client';
import { save, type Named } from '@/api/workspace';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

export type Member = Named & {
  email?: string;
  classes?: string[];
  notes?: string;
  phone: string;
  membershipId: string;
  plan: string;
  expiryDate: string;
  status: string;
};
const members = () => request<Member[]>('/gym/members');
const plans = [
  { value: 'STANDARD', label: 'Standard · 30 days' },
  { value: 'PREMIUM', label: 'Premium · 90 days' },
  { value: 'ANNUAL', label: 'Annual · 365 days' },
];

export default function Members() {
  const { data, submit, feedback, control, saving, loading } = useLive(members);
  const [selected, setSelected] = useState('');
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const person = data?.find((m) => m._id === selected);
  const rows = data?.filter((m) =>
    [m.name, m.phone, m.membershipId]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  async function confirm() {
    if (!plan) return;
    const ok = await submit(
      () =>
        person
          ? save('/gym/members/' + person._id + '/renew', { plan }, 'PATCH')
          : save('/gym/members', {
              name: name.trim(),
              phone: phone.trim(),
              plan,
            }),
      person ? 'Membership renewed.' : 'Member registered.',
    );
    if (ok) {
      setSelected('');
      setPlan('');
      setName('');
      setPhone('');
    }
  }
  return (
    <WorkspacePage title="Gym Memberships" control={control}>
      <Pressable onPress={() => router.replace('/gym-training')}>
        <Text style={{ color: '#0755d7', fontWeight: '600', paddingVertical: 12 }}>
          ← Back to Gym Training
        </Text>
      </Pressable>
      {feedback}
      <Text style={ui.note}>
        Separate gym memberships do not change a student’s school fee status.
      </Text>
      <Pressable
        style={ui.button}
        onPress={() => {
          setSelected(selected === 'new' ? '' : 'new');
          setPlan('');
        }}
      >
        <Text style={ui.white}>{selected === 'new' ? 'Close registration' : 'Register Member'}</Text>
      </Pressable>
      {selected === 'new' && (
        <View style={ui.card}>
          <TextInput
            style={ui.input}
            accessibilityLabel="Member name"
            placeholder="Full name"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={ui.input}
            accessibilityLabel="Phone number"
            placeholder="Phone number"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <Select
            label="Plan"
            options={plans}
            value={plan}
            onChange={setPlan}
          />
          <Pressable
            style={ui.button}
            disabled={
              saving || loading || !name.trim() || !phone.trim() || !plan
            }
            onPress={confirm}
          >
            <Text style={ui.white}>Save Member</Text>
          </Pressable>
        </View>
      )}
      <Text style={ui.title}>Members{rows ? ' (' + rows.length + ')' : ''}</Text>
      <TextInput
        style={ui.input}
        accessibilityLabel="Search members"
        placeholder="Search by name, phone or ID"
        value={query}
        onChangeText={setQuery}
      />
      {rows?.length === 0 && <Text>No matching members.</Text>}
      {rows?.map((m) => (
        <RecordCard
          key={m._id}
          title={m.name}
          subtitle={readable(m.plan) + ' · ' + m.membershipId}
          status={m.status}
          details={[
            ['call-outline', m.phone],
            ['calendar-outline', 'Expires ' + displayDate(new Date(m.expiryDate))],
          ]}
        >
          <Pressable style={ui.input} onPress={() =>
            router.push({ pathname: '/gym-member/[id]', params: { id: m._id } })
          }>
            <Text>View profile</Text>
          </Pressable>
          {selected === m._id ? (
            <>
              <Select
                label="Renewal plan"
                value={plan}
                options={plans}
                onChange={setPlan}
              />
              <Pressable
                style={ui.button}
                disabled={saving || loading || !plan}
                onPress={confirm}
              >
                <Text style={ui.white}>Confirm Renewal</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={[ui.input, { alignItems: 'center' }]}
                disabled={saving}
                onPress={() => setSelected('')}
              >
                <Text>Cancel renewal</Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              style={ui.button}
              onPress={() => {
                setSelected(m._id);
                setPlan(m.plan);
              }}
            >
              <Text style={ui.white}>Renew Membership</Text>
            </Pressable>
          )}
        </RecordCard>
      ))}
    </WorkspacePage>
  );
}
