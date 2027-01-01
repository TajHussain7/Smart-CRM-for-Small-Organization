import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { useLive } from './live-data';
import { Text } from './responsive-text';
import { ui } from './workspace-ui';

type Analytics = {
  total: number;
  active: number;
  updated: number | null;
  pending: number | null;
  lastSeen: string | null;
  release: { id: string; published: string } | null;
};

const load = () => request<Analytics>('/subscriptions/devices');

export default function DeviceAnalytics() {
  const { data, loading, feedback, refresh } = useLive(load);
  const percent = data?.total && data.updated !== null ? Math.round(data.updated / data.total * 100) : 0;
  return <View style={ui.card}>
    <Text style={ui.title}>Device Analytics</Text>
    <Text style={ui.note}>Android / Production</Text>
    {feedback}
    {data && <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {([['Reported installs (90d)', data.total], ['Active (7d)', data.active],
          ['Latest update', data.updated], ['Not confirmed', data.pending]] as const).map(([label, count]) =>
          <View key={label} style={{ flexBasis: '45%', flexGrow: 1, backgroundColor: '#eff5ff', borderRadius: 12, padding: 12 }}>
            <Text style={ui.note}>{label}</Text>
            <Text style={ui.title}>{count ?? '—'}</Text>
          </View>)}
      </View>
      {data.release ? <>
        <Text>Latest release · {data.release.id.slice(0, 8)} · {new Date(data.release.published).toLocaleDateString()}</Text>
        {data.total > 0 && <>
          <Text>{percent}% on the latest update</Text>
          <View style={{ height: 7, borderRadius: 5, backgroundColor: '#e3eafa' }}>
            <View style={{ width: `${percent}%`, height: 7, borderRadius: 5, backgroundColor: '#0754d5' }} />
          </View>
        </>}
      </> : <Text>Latest release unavailable. Try refreshing.</Text>}
      <Text style={ui.note}>{data.lastSeen ? 'Last check-in · ' + new Date(data.lastSeen).toLocaleString() : 'Waiting for the first Android check-in.'}</Text>
    </>}
    <Text style={ui.note}>Counts installations that opened a tracking-enabled version. Reinstalls may count again. Uninstalls are not detected.</Text>
    <Pressable accessibilityRole="button" style={ui.input} disabled={loading} onPress={refresh}>
      <Text>{loading ? 'Checking…' : 'Refresh devices'}</Text>
    </Pressable>
  </View>;
}
