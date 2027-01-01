import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { longDate, planState, readable, TRIAL_DAYS, type management } from '@/api/subscription';
import { tones } from './plan-badge';
import { Text } from './responsive-text';
import { ui } from './workspace-ui';

type Account = Awaited<ReturnType<typeof management>>['account'];
export const rupees = (value: number) => 'PKR ' + value.toLocaleString('en-PK');
const types: Record<string, string> = { TRIAL: 'Free', BASIC: 'Paid', LEGACY: 'Existing access' };

function summary({ plan, status }: Account, date: string) {
  if (status === 'SUSPENDED') return 'Your plan is paused. Your records are safe, and the modules open again when it is resumed.';
  if (status === 'EXPIRED') {
    return `Your ${plan === 'TRIAL' ? 'free trial' : 'plan'} has ended. Your records are safe, and the modules open again when Basic is ${plan === 'TRIAL' ? 'activated' : 'renewed'}.`;
  }
  if (plan === 'LEGACY') return 'Your workspace keeps its existing access with no expiry date.';
  return plan === 'TRIAL' ? `You are using the free trial. Every module is open until ${date}.` : `Your paid plan is valid until ${date}. Renew it for the next month to keep access after that.`;
}

export default function PlanCard({ account }: { account: Account }) {
  const state = planState(account);
  const tone = tones[state.tone];
  const date = account.expiresAt ? longDate(account.expiresAt) : 'No expiry';
  const days = state.active ? state.days : null;
  const used = Math.max(0, TRIAL_DAYS - (days ?? 0));
  const facts = [
    ['Plan type', types[account.plan]],
    [account.status === 'EXPIRED' ? 'Ended on' : 'Valid until', date],
    ['Basic plan price', account.monthlyPrice ? rupees(account.monthlyPrice) + ' / month' : 'Not set yet'],
  ];
  return (
    <View style={[ui.card, { gap: 16 }]}>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={[s.status, tone]}>{readable(account.status)}</Text>
          <Text style={s.name}>{state.name}</Text>
        </View>
        {days !== null && (
          <View style={[s.days, { backgroundColor: tone.backgroundColor }]}>
            <Text style={[s.count, { color: tone.color }]}>{days}</Text>
            <Text style={{ fontSize: 12, fontWeight: '600', color: tone.color }}>day{days !== 1 && 's'} left</Text>
          </View>
        )}
      </View>
      <Text style={s.text}>{summary(account, date)}</Text>
      {days !== null && account.plan === 'TRIAL' && (
        <View style={{ gap: 6 }}>
          <View style={s.track}>
            <View style={[s.fill, { width: `${Math.min(100, (used / TRIAL_DAYS) * 100)}%` }]} />
          </View>
          <Text style={ui.note}>{used} of {TRIAL_DAYS} trial days used</Text>
        </View>
      )}
      <View style={s.facts}>
        {facts.map(([label, value]) => (
          <View key={label} style={s.fact}>
            <Text style={ui.note}>{label}</Text>
            <Text style={s.value}>{value}</Text>
          </View>
        ))}
      </View>
      <View style={s.modules}>
        {(['school', 'gym', 'barber'] as const).map(key => (
          <View key={key} style={s.module}>
            <Ionicons name={account[key] ? 'checkmark-circle' : 'lock-closed-outline'} size={17}
              color={account[key] ? '#15803d' : '#687b92'} />
            <Text style={{ color: account[key] ? '#16355e' : '#687b92' }}>{readable(key)}{!account[key] && ' (closed)'}</Text>
          </View>
        ))}
      </View>
      {account.plan !== 'LEGACY' && (
        <Text style={ui.note}>
          {account.superAdmin
            ? 'To change this plan, use Manage plan under your name in Users below.'
            : 'To start or renew the Basic plan, contact your Super Admin.'} Basic runs by calendar month, from the 1st to the last day.
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  status: {
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '700',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 99,
    overflow: 'hidden',
  },
  name: { marginTop: 8, fontSize: 22, fontWeight: '700', color: '#16355e' },
  days: { minWidth: 84, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 },
  count: { fontSize: 28, fontWeight: '700' },
  text: { color: '#304562', lineHeight: 21 },
  track: { height: 8, borderRadius: 99, overflow: 'hidden', backgroundColor: '#e8edf3' },
  fill: { height: 8, borderRadius: 99, backgroundColor: '#0755d7' },
  facts: { gap: 10, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#e8edf3' },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  value: { flexShrink: 1, textAlign: 'right', fontWeight: '600', color: '#16355e' },
  modules: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  module: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#dce3ee',
    borderRadius: 9,
  },
});
