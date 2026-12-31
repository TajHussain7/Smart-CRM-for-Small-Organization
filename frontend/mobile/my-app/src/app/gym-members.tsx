import { RecordCard, displayDate, readable } from '@/components/record-card';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { request } from '@/api/client';
import { createGymMember, type GymPlan, type StudentRecord } from '@/api/students';
import type { Named } from '@/api/workspace';
import { gymPlans } from '@/components/gym/plans';
import { StudentPicker } from '@/components/gym/student-picker';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

export type Member = Named & {
  email?: string;
  classes?: string[];
  notes?: string;
  phone: string;
  membershipId: string;
  plan: GymPlan;
  expiryDate: string;
  status: string;
};
const members = () => request<Member[]>('/gym/members');

export default function Members() {
  const { data, submit, feedback, control, saving, loading } = useLive(members);
  const [registering, setRegistering] = useState(false);
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState<GymPlan | ''>('');
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const rows = data?.filter((m) =>
    [m.name, m.phone, m.membershipId]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  async function confirm() {
    if (!student || !plan) return;
    const ok = await submit(
      () => createGymMember({ studentId: student._id, plan }),
      'Member registered.',
    );
    if (ok) {
      setRegistering(false);
      setPlan('');
      setStudent(null);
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
          setRegistering(open => !open);
          setPlan('');
          setStudent(null);
        }}
      >
        <Text style={ui.white}>{registering ? 'Close registration' : 'Register Member'}</Text>
      </Pressable>
      {registering && (
        <View style={ui.card}>
          <StudentPicker student={student} onChange={setStudent} />
          <Select
            label="Plan"
            options={gymPlans}
            value={plan}
            onChange={(value) => setPlan(value as GymPlan)}
          />
          <Pressable
            style={ui.button}
            disabled={saving || loading || !student || !plan}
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
          <Pressable style={ui.input} onPress={() =>
            router.push({ pathname: '/gym-renew/[id]', params: { id: m._id } })
          }>
            <Text>Renew membership</Text>
          </Pressable>
        </RecordCard>
      ))}
    </WorkspacePage>
  );
}
