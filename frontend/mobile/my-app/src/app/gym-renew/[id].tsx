import { useCallback, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { renewGymMember, type GymPlan } from '@/api/students';
import { gymPlans, renewedExpiry } from '@/components/gym/plans';
import { useLive } from '@/components/live-data';
import { displayDate } from '@/components/record-card';
import { Text } from '@/components/responsive-text';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';
import { memberName, type Member } from '../gym-members';

export default function RenewMembership() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(
    () => request<Member>('/gym/members/' + encodeURIComponent(id)),
    [id],
  );
  const { data, control, feedback, loading, saving, submit } = useLive(load);
  const [choice, setChoice] = useState<GymPlan>();
  const [renewedUntil, setRenewedUntil] = useState('');
  const plan = choice ?? data?.plan;

  return (
    <WorkspacePage title="Renew membership" control={control}>
      <Pressable
        style={ui.input}
        onPress={() => router.replace({ pathname: '/gym-member/[id]', params: { id } })}
      >
        <Text>Back to member profile</Text>
      </Pressable>
      {feedback}
      {renewedUntil ? (
        <View style={ui.card}>
          <Text style={ui.title}>Membership renewed</Text>
          <Text>Valid until {displayDate(new Date(renewedUntil))}</Text>
          <Pressable style={ui.button} onPress={() => router.replace('/gym-members')}>
            <Text style={ui.white}>Back to memberships</Text>
          </Pressable>
        </View>
      ) : data && plan ? (
        <View style={ui.card}>
          <Text style={ui.title}>{memberName(data)}</Text>
          <Text>{data.membershipId} · {data.status}</Text>
          <Select
            label="Plan"
            options={gymPlans}
            value={plan}
            onChange={(value) => setChoice(value as GymPlan)}
          />
          <Text>Current expiry: {displayDate(new Date(data.expiryDate))}</Text>
          <Text style={{ fontWeight: '700' }}>
            New expiry: {displayDate(renewedExpiry(data.expiryDate, plan))}
          </Text>
          <Text style={ui.note}>
            Remaining days are kept. Expired memberships restart from today. Renewal does not record a payment.
          </Text>
          <Pressable
            style={[ui.button, (saving || loading) && { opacity: 0.6 }]}
            accessibilityRole="button"
            disabled={saving || loading}
            onPress={() =>
              submit(async () => {
                const member = await renewGymMember(data, plan);
                setRenewedUntil(member.expiryDate);
              }, 'Membership renewed.')
            }
          >
            <Text style={ui.white}>{saving ? 'Renewing…' : 'Renew membership'}</Text>
          </Pressable>
        </View>
      ) : null}
    </WorkspacePage>
  );
}
