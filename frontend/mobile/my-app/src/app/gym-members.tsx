import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { request } from '@/api/client';
import { save, type Named } from '@/api/workspace';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

type Member = Named & {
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
        <Text>Return to Gym Training</Text>
      </Pressable>
      {feedback}
      <Text style={ui.note}>
        Separate gym memberships do not change a student’s school fee status.
      </Text>
      <Pressable
        style={ui.button}
        onPress={() => {
          setSelected('new');
          setPlan('');
        }}
      >
        <Text style={ui.white}>Register Member</Text>
      </Pressable>
      <TextInput
        style={ui.input}
        placeholder="Search members"
        value={query}
        onChangeText={setQuery}
      />
      {rows?.length === 0 && <Text>No matching members.</Text>}
      {selected === 'new' && (
        <View style={ui.card}>
          <TextInput
            style={ui.input}
            placeholder="Name"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={ui.input}
            placeholder="Phone"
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
      {rows?.map((m) => (
        <View style={ui.card} key={m._id}>
          <Text style={{ fontWeight: '700' }}>
            {m.name} · {m.membershipId}
          </Text>
          <Text>
            {m.phone} · {m.plan} · {m.status}
          </Text>
          <Text>Expires {new Date(m.expiryDate).toLocaleDateString()}</Text>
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
            </>
          ) : (
            <Pressable
              style={ui.input}
              onPress={() => {
                setSelected(m._id);
                setPlan(m.plan);
              }}
            >
              <Text>Renew Membership</Text>
            </Pressable>
          )}
        </View>
      ))}
    </WorkspacePage>
  );
}
