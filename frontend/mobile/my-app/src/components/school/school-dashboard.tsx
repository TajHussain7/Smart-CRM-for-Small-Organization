import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { overview, revenue } from '@/api/workspace';
import { subscription } from '@/api/subscription';
import { useLive } from '../live-data';
import PlanBadge from '../plan-badge';
import { useWorkspace } from '../workspace-store';
import { Text, useCompactLayout } from '../responsive-text';
import { TopBar, u, blue } from '../mobile-ui';
import FacilitySummary from '../facility-summary';
import { SchoolBottomNav } from './school-navigation';
import { RevenueChart, StudentGrowth } from './school-analytics';

const actions = [
  { label: 'Admission', icon: 'school-outline', route: '/admission' },
  { label: 'Fees', icon: 'wallet-outline', route: '/fee-management' },
  { label: 'Timetable', icon: 'calendar-outline', route: '/teacher-timetable' },
  { label: 'Reports', icon: 'bar-chart-outline', route: '/reports' },
] as const;

export default function SchoolDashboard() {
  const compact = useCompactLayout();
  const workspace = useWorkspace();
  const { data, control, feedback, refresh, loading } = useLive(overview);
  const { data: account } = useLive(subscription);
  const [period, setPeriod] = useState<'monthly' | 'weekly'>('monthly');
  const [selected, setSelected] = useState(5);
  const [expanded, setExpanded] = useState(false);
  const classes = data?.summary.today.classes ?? [];
  const pending = data?.bills.filter((i) => i.amountPaid < i.amountDue).length;
  return (
    <SafeAreaView style={u.safe}>
      <TopBar title="Smart CRM" refresh={refresh} busy={loading} />
      <ScrollView contentContainerStyle={u.content} refreshControl={control}>
        {feedback}
        <View style={[u.row, { marginBottom: 14 }]}>
          <Ionicons name="business-outline" size={19} color={blue} />
          <View style={{ flex: 1 }}>
            <Text style={u.title}>{data?.workspace.name ?? workspace.name}</Text>
            {account && <PlanBadge account={account} />}
          </View>
        </View>
        <View style={s.hero}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/reports')}
            style={s.revenue}
          >
            <View style={[u.row, { justifyContent: 'space-between' }]}>
              <Text style={s.sub}>Revenue this month</Text>
              <Ionicons
                name="arrow-forward-circle-outline"
                color="white"
                size={24}
              />
            </View>
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.amount}>
              {data
                ? 'Rs. ' + data.summary.fees.monthlyCollection.toLocaleString()
                : '—'}
            </Text>
          </Pressable>
          <View style={s.bottom}>
            <Pressable
              accessibilityRole="button"
              style={s.metric}
              onPress={() => router.push('/fee-management')}
            >
              <Ionicons name="receipt-outline" size={18} color="white" />
              <View style={{ flex: 1 }}>
                <Text style={s.count}>{pending ?? '—'}</Text>
                <Text style={s.sub}>Pending fees</Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={s.metric}
              onPress={() => router.push('/teacher-timetable')}
            >
              <Ionicons name="calendar-outline" size={18} color="white" />
              <View style={{ flex: 1 }}>
                <Text style={s.count}>{data ? classes.length : '—'}</Text>
                <Text style={s.sub}>Classes today</Text>
              </View>
            </Pressable>
          </View>
        </View>
        <View style={{ height: 12 }} />
        <FacilitySummary records={data} />
        <Text style={[u.title, { marginTop: 22, marginBottom: 12 }]}>
          Quick actions
        </Text>
        <View
          style={[
            u.row,
            { gap: 4, rowGap: 14, flexWrap: 'wrap', alignItems: 'flex-start' },
          ]}
        >
          {actions.map((action) => (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              onPress={() => router.push(action.route)}
              style={[s.action, compact && { flexBasis: '46%' }]}
            >
              <View style={s.icon}>
                <Ionicons name={action.icon} color={blue} size={23} />
              </View>
              <Text style={s.actionText}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
        <View
          style={[
            u.row,
            {
              justifyContent: 'space-between',
              marginTop: 22,
              marginBottom: 10,
            },
          ]}
        >
          <Text style={u.title}>Today’s schedule</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.push('/teacher-timetable')}
          >
            <Text style={u.link}>Timetable</Text>
          </Pressable>
        </View>
        <View style={[u.card, { gap: 14, marginBottom: 16 }]}>
          {data && !classes.length && (
            <View style={u.row}>
              <Ionicons name="calendar-clear-outline" color={blue} size={20} />
              <Text style={u.note}>No classes scheduled today.</Text>
            </View>
          )}
          {!data && (
            <Text style={u.note}>
              {loading ? 'Loading schedule…' : 'Schedule unavailable'}
            </Text>
          )}
          {classes.slice(0, expanded ? undefined : 3).map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item._id}
              style={u.row}
              onPress={() => router.push('/teacher-timetable')}
            >
              <View
                style={{
                  flex: 1,
                  borderLeftWidth: 3,
                  borderColor: blue,
                  paddingLeft: 10,
                }}
              >
                <Text style={u.title}>{item.subject}</Text>
                <Text style={u.note}>
                  {item.classLevel} · {item.section}
                </Text>
              </View>
              <Text style={u.link}>
                {item.startTime} – {item.endTime}
              </Text>
            </Pressable>
          ))}
          {classes.length > 3 && (
            <Pressable onPress={() => setExpanded(!expanded)}>
              <Text style={u.link}>
                {expanded ? 'Show less' : 'Show all classes'}
              </Text>
            </Pressable>
          )}
        </View>
        {data && (
          <>
            <RevenueChart
              series={revenue(data.received, period)}
              period={period}
              selected={selected}
              onSelect={setSelected}
              onPeriod={() => {
                setSelected(
                  period === 'monthly' ? (new Date().getDay() + 6) % 7 : 5,
                );
                setPeriod(period === 'monthly' ? 'weekly' : 'monthly');
              }}
            />
            <StudentGrowth students={data.students} />
          </>
        )}
      </ScrollView>
      <SchoolBottomNav active="Dashboard" />
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  hero: { borderRadius: 20, backgroundColor: blue, overflow: 'hidden' },
  revenue: { padding: 19, gap: 6 },
  amount: {
    fontSize: 32,
    fontWeight: '700',
    color: 'white',
    letterSpacing: -0.8,
  },
  bottom: { backgroundColor: '#084ab9', flexDirection: 'row' },
  metric: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sub: { fontSize: 14, color: '#eff6ff', fontWeight: '500' },
  count: { fontSize: 19, color: 'white', fontWeight: '700' },
  action: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 0,
    alignItems: 'center',
    gap: 7,
  },
  icon: {
    backgroundColor: '#e4eeff',
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: '#244462',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
