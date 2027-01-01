import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { blue, ink, muted } from './mobile-ui';
import { Pressable, StyleSheet, View } from 'react-native';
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
  const [expanded, setExpanded] = useState(false);
  const percent = data?.total && data.updated != null && data.release
    ? data.updated / data.total * 100 : null;
  const date = (value: string) => new Date(value).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  return <View style={[ui.card, s.panel]}>
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.heading}>Device Analytics</Text>
        <Text style={s.caption}>Android · Production</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh devices"
        accessibilityState={{ busy: loading, disabled: loading }} disabled={loading} onPress={refresh}
        style={({ pressed }) => [s.refresh, (pressed || loading) && { opacity: 0.5 }]}>
        <Ionicons name="refresh-outline" color={blue} size={21} />
      </Pressable>
    </View>
    {feedback}
    {loading && <Text accessibilityLiveRegion="polite" style={s.caption}>Checking installations...</Text>}
    {data && <>
      <View style={s.tiles}>
        {([
          ['phone-portrait-outline', 'Reported installs', data.total, 'Last 90 days'],
          ['pulse-outline', 'Active devices', data.active, 'Last 7 days'],
        ] as const).map(([icon, title, count, period]) => <View key={title} style={s.tile}>
          <Ionicons name={icon} size={20} color={blue} />
          <Text style={s.caption}>{title}</Text>
          <Text style={s.number}>{count.toLocaleString()}</Text>
          <Text style={s.caption}>{period}</Text>
        </View>)}
      </View>
      {percent !== null ? <>
        <View style={s.row}>
          <Text style={s.label}>Update adoption</Text>
          <Text style={[s.label, { color: blue }]}>{percent > 99 && percent < 100 ? '>99' : percent > 0 && percent < 1 ? '<1' : Math.round(percent)}%</Text>
        </View>
        <View style={s.track} accessibilityRole="progressbar" accessibilityLabel="Latest update adoption"
          accessibilityValue={{ min: 0, max: 100, now: percent }}>
          <View style={[s.fill, { width: `${percent}%` }]} />
        </View>
        {([['Latest update', data.updated, blue], ['Not confirmed', data.pending, '#afc4e6']] as const)
          .map(([label, value, color]) => <View key={label} style={s.row}>
            <View style={[s.dot, { backgroundColor: color }]} />
            <Text style={[s.caption, { flex: 1 }]}>{label}</Text>
            <Text style={s.label}>{value?.toLocaleString()}</Text>
          </View>)}
      </> : <Text style={s.caption}>{data.total
        ? 'Latest release unavailable. Refresh to try again.'
        : 'Waiting for the first check-in from a compatible Android app.'}</Text>}
      <View style={s.footer}>
        {data.release && <Text style={s.caption}>Released · {date(data.release.published)}</Text>}
        {data.lastSeen && <Text style={s.caption}>Last check-in · {date(data.lastSeen)}</Text>}
      </View>
    </>}
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
      onPress={() => setExpanded(v => !v)} style={[s.row, { minHeight: 44 }]}>
      <Text style={[s.caption, { color: blue }]}>How devices are counted</Text>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={blue} />
    </Pressable>
    {expanded && <View style={{ gap: 8 }}>
      <Text style={s.caption}>Each installation that checked in within 90 days counts once. Reinstalls may count again. Uninstalls cannot be detected.</Text>
      <Text style={s.caption}>Not confirmed means the last check-in reported an older version or the original APK.</Text>
      {data?.release && <Text style={s.caption}>Release ID · {data.release.id.slice(0, 8)}</Text>}
    </View>}
  </View>;
}

const s = StyleSheet.create({
  panel: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { fontSize: 21, fontWeight: '700', color: ink },
  caption: { fontSize: 14, color: muted, lineHeight: 20 },
  refresh: { backgroundColor: '#eff5ff', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: 118, gap: 4, padding: 12, backgroundColor: '#eff5ff', borderRadius: 12 },
  number: { fontSize: 28, color: ink, fontWeight: '700' },
  label: { fontSize: 16, color: ink, fontWeight: '600' },
  track: { backgroundColor: '#dce7f8', height: 10, borderRadius: 6 },
  fill: { backgroundColor: blue, height: 10, borderRadius: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  footer: { borderTopWidth: 1, borderColor: '#e3eaf4', paddingTop: 12, gap: 5 },
});
