import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { save, sessions } from '@/api/workspace';
import { useLive } from '@/components/live-data';
import { blue, ink, u } from '@/components/mobile-ui';
import { RecordCard, displayDate } from '@/components/record-card';
import { Text } from '@/components/responsive-text';
import { StatusActions } from '@/components/status-actions';
import { WorkspacePage, ui } from '@/components/workspace-ui';
import { GymTabs, openGymTab } from './gym-tabs';

function BookButton() {
  return (
    <Pressable accessibilityRole="button" style={[ui.button, s.book]} onPress={() => openGymTab('book')}>
      <Ionicons name="add" size={19} color="white" />
      <Text style={[ui.white, { fontWeight: '600' }]}>Book Session</Text>
    </Pressable>
  );
}

export function SessionsScreen() {
  const { data, control, feedback, submit, saving, loading } = useLive(sessions);
  const count = (status: string) => data?.filter((item) => item.status === status).length ?? '—';
  const totals = [
    ['Total Sessions', data?.length ?? '—', 'barbell-outline'],
    ['Confirmed', count('CONFIRMED'), 'calendar-outline'],
    ['In Progress', count('IN_PROGRESS'), 'time-outline'],
    ['Completed', count('COMPLETED'), 'checkmark-circle-outline'],
  ] as const;
  return (
    <WorkspacePage title="Gym Management" control={control}>
      <GymTabs
        current="sessions"
        note="Manage student training sessions, memberships, and trainer assignments."
      />
      <BookButton />
      <View style={s.totals}>
        {totals.map(([label, value, icon]) => (
          <View key={label} style={[u.card, s.total]}>
            <View style={[u.row, { justifyContent: 'space-between' }]}>
              <Text style={u.note}>{label}</Text>
              <Ionicons name={icon} size={18} color={blue} />
            </View>
            <Text style={s.value}>{value}</Text>
          </View>
        ))}
      </View>
      <Text accessibilityRole="header" style={u.title}>Training Sessions</Text>
      {feedback}
      {loading && !data && <Text style={u.note}>Loading training sessions…</Text>}
      {data?.length === 0 && (
        <View style={[u.card, { gap: 6 }]}>
          <Text style={u.title}>No training sessions booked yet</Text>
          <Text style={u.note}>
            Schedule a personal or group training session for an enrolled student.
          </Text>
        </View>
      )}
      {data?.map((item) => (
        <RecordCard
          key={item._id}
          title={item.studentId?.name || 'Unavailable student'}
          subtitle={item.studentId?.studentId || ''}
          status={item.status}
          details={[
            ['person-outline', 'Trainer: ' + (item.staffName || 'Unassigned')],
            [
              'calendar-outline',
              displayDate(new Date(item.scheduledAt)) +
                ', ' +
                new Date(item.scheduledAt).toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
            ],
            ['barbell-outline', item.notes || 'Training'],
          ]}
        >
          <StatusActions
            status={item.status}
            disabled={saving}
            change={(status) =>
              submit(
                () => save('/school/gym/sessions/' + item._id + '/status', { status }, 'PATCH'),
                'Session updated.',
              )
            }
          />
        </RecordCard>
      ))}
    </WorkspacePage>
  );
}

const s = StyleSheet.create({
  book: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  total: { flexGrow: 1, flexBasis: '45%', padding: 14, gap: 6 },
  value: { color: ink, fontSize: 22, fontWeight: '700' },
});
