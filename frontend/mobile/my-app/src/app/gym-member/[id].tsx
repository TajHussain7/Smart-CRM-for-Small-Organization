import { useCallback, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { save } from '@/api/workspace';
import { memberName, type Member } from '../gym-members';
import { gymPlans } from '@/components/gym/plans';
import type { GymPlan } from '@/api/students';
import { Advice } from '@/components/api-actions';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { displayDate, readable } from '@/components/record-card';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

const labels = {
  notes: 'Notes',
  classes: 'Classes (comma separated)',
  phone: 'Reminder phone',
  email: 'Reminder email',
};

export default function MemberProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const path = '/gym/members/' + encodeURIComponent(id);
  const load = useCallback(() => request<Member>(path), [path]);
  const { data, control, feedback, loading, saving, submit } = useLive(load);
  const [draft, setDraft] = useState<Member>();
  const student = data?.studentId;
  const price = gymPlans.find(p => p.value === data?.plan)?.price ?? 0;
  // The member keeps its own contact for reminders. Show it when it differs from the guardian's.
  const rows = data ? [
    ['Class', student ? 'Class ' + student.grade + '-' + student.section : ''],
    ['Guardian', student?.guardianName],
    ['Phone', student?.guardianPhone || data.phone],
    ['Email', student?.guardianEmail || data.email],
    ['Reminder phone', student && student.guardianPhone !== data.phone ? data.phone : ''],
    ['Reminder email', student && student.guardianEmail?.toLowerCase() !== data.email ? data.email : ''],
    ['School fee', student?.feeStatus],
    ['Joined', data.startDate && displayDate(new Date(data.startDate))],
    ['Expires', displayDate(new Date(data.expiryDate))],
    ['Plan price', 'Rs. ' + price.toLocaleString('en-PK') + ' per billing cycle'],
    ['Classes', data.classes?.join(', ')],
    ['Notes', data.notes],
  ].filter(([, value]) => value) : [];
  return (
    <WorkspacePage title="Member profile" control={control}>
      <Pressable onPress={() => router.replace('/gym-members')} style={ui.input}>
        <Text>Back to memberships</Text>
      </Pressable>
      {feedback}
      {data && (
        <View style={ui.card}>
          <Text style={ui.title}>{memberName(data)}</Text>
          <Text>{data.membershipId} · {readable(data.plan)} · {data.status}</Text>
          {draft && draft._id === data._id ? (
            <>
              <Select label="Membership plan" options={gymPlans} value={draft.plan}
                onChange={plan => setDraft({ ...draft, plan: plan as GymPlan })} />
              <Text style={ui.note}>Changing the plan does not change the expiry date. Use Renew to extend it.</Text>
              {(['notes', 'classes', 'phone', 'email'] as const).map(key => (
                <View key={key}>
                  <Text style={ui.note}>{labels[key]}</Text>
                  <TextInput
                    style={ui.input}
                    editable={!saving}
                    accessibilityLabel={labels[key]}
                    keyboardType={key === 'phone' ? 'phone-pad' : key === 'email' ? 'email-address' : 'default'}
                    value={key === 'classes' ? draft.classes?.join(',') ?? '' : draft[key] ?? ''}
                    onChangeText={text => setDraft({ ...draft, [key]: key === 'classes' ? text.split(',') : text })}
                  />
                </View>
              ))}
              <Pressable style={ui.button} disabled={saving || loading} onPress={async () => {
                const ok = await submit(async () => {
                  if (draft.phone.trim().length < 10)
                    throw new Error('Enter a reminder phone number with at least 10 characters.');
                  if (data.email && !draft.email?.trim()) throw new Error('Enter a valid email address.');
                  await save(path, {
                    plan: draft.plan,
                    phone: draft.phone.trim(),
                    email: draft.email?.trim() || undefined,
                    classes: draft.classes?.map(c => c.trim()).filter(Boolean),
                    notes: draft.notes?.trim(),
                  }, 'PATCH');
                }, 'Member updated.');
                if (ok) setDraft(undefined);
              }}>
                <Text style={ui.white}>Save changes</Text>
              </Pressable>
              <Pressable style={ui.input} disabled={saving} onPress={() => setDraft(undefined)}>
                <Text>Cancel</Text>
              </Pressable>
            </>
          ) : (
            <>
              {rows.map(([label, value]) => (
                <View key={label} style={{ flexDirection: 'row', gap: 12 }}>
                  <Text style={[ui.note, { width: 112 }]}>{label}</Text>
                  <Text style={{ flex: 1 }}>{value}</Text>
                </View>
              ))}
              <Pressable style={ui.button} onPress={() =>
                router.push({ pathname: '/gym-renew/[id]', params: { id: data._id } })
              }>
                <Text style={ui.white}>Renew membership</Text>
              </Pressable>
              <Pressable style={ui.button} onPress={() => setDraft(data)}>
                <Text style={ui.white}>Edit member</Text>
              </Pressable>
              <Advice key={data.status} moduleName="Gym" status={data.status} />
            </>
          )}
        </View>
      )}
    </WorkspacePage>
  );
}
