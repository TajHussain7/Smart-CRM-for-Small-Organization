import { request } from '@/api/client';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alerts, save } from '@/api/workspace';
import { ReminderSettings } from '@/components/reminder-settings';
import { Text } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { SchoolBottomNav } from '@/components/school/school-navigation';
import {
  TopBar,
  Search,
  Filter,
  Empty,
  u,
  blue,
  muted,
} from '@/components/mobile-ui';

async function loadAlerts() {
  const [items, unread] = await Promise.all([
    alerts(),
    request<{ count: number }>('/alerts/unread-count').catch(() => null),
  ]);
  return { items, count: unread?.count ?? items.filter(item => !item.read).length };
}

export default function AlertsScreen() {
  const { data: result, feedback, control, submit, saving, loading, refresh } =
    useLive(loadAlerts);
  const data = result?.items;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [scope, setScope] = useState('All');
  const [channel, setChannel] = useState('All');
  const [limit, setLimit] = useState(25);
  const [retryMessage, setRetryMessage] = useState('');
  const [settings, setSettings] = useState(false);
  const [type, setType] = useState('All');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const unread = result?.count ?? 0;
  const rows = data?.filter(
    (a) =>
      (!unreadOnly || !a.read) &&
      (scope === 'All' || a.module === scope.toLowerCase()) &&
      (channel === 'All' || a.channel === channel) &&
      (status === 'All' || a.status === status) &&
      (type === 'All' || a.type === type) &&
      [a.message, a.contact, a.recipient, a.channel, a.type, a.module]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const filtering = !!search || [status, type, scope, channel].some(value => value !== 'All');

  function markRead(id?: string) {
    setRetryMessage('');
    const path = id ? '/alerts/' + id + '/read' : '/alerts/mark-all-read';
    return submit(
      () => save(path, {}, 'PATCH'),
      id ? 'Marked as read.' : 'All alerts marked as read.',
    );
  }

  function retry(id: string) {
    setRetryMessage('');
    return submit(async () => {
      const result = await save<{ status: string }>('/alerts/' + id + '/retry', {});
      setRetryMessage(result.status === 'FAILED'
        ? 'Retry failed. Check the alert details.'
        : 'Retry status: ' + result.status);
    }, '');
  }
  return (
    <SafeAreaView style={u.safe}>
      <TopBar title="Alerts" busy={loading || saving} refresh={() => {
        setRetryMessage('');
        void refresh();
      }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reminder settings"
          accessibilityState={{ expanded: settings }}
          style={u.touch}
          onPress={() => setSettings(true)}
        >
          <Ionicons name="settings-outline" color={blue} size={22} />
        </Pressable>
      </TopBar>
      <ScrollView
        contentContainerStyle={u.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={saving ? undefined : control}
      >
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: '#e6eefb',
            borderRadius: 14,
            padding: 4,
            marginBottom: 16,
          }}
        >
          {[false, true].map((flag) => (
            <Pressable
              key={String(flag)}
              accessibilityRole="tab"
              accessibilityState={{ selected: flag === unreadOnly }}
              onPress={() => setUnreadOnly(flag)}
              style={{
                flex: 1,
                minHeight: 42,
                borderRadius: 10,
                backgroundColor: flag === unreadOnly ? 'white' : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={[
                  u.title,
                  {
                    fontSize: 15,
                    color: flag === unreadOnly ? blue : muted,
                  },
                ]}
              >
                {flag ? 'Unread' : 'All alerts'}
                {data ? '  ' + (flag ? unread : data.length) : ''}
              </Text>
            </Pressable>
          ))}
        </View>
        <Search placeholder="Search alerts" value={search} change={setSearch} />
        <View style={[u.row, { marginTop: 10 }]}>
          <Filter
            label="Status"
            icon="options-outline"
            value={status}
            change={setStatus}
            options={['PENDING', 'PROCESSING', 'SENT', 'FAILED', 'CANCELLED']}
          />
          <Filter
            label="Type"
            icon="pricetags-outline"
            value={type}
            change={setType}
            options={['Fee Reminder', 'Membership Reminder', 'Appointment Reminder', 'Attendance Alert', 'Subscription Reminder']}
          />
        </View>
        <View style={[u.row, { marginTop: 10 }]}>
          <Filter label="Module" icon="grid-outline" value={scope} change={setScope}
            options={['School', 'Gym', 'Barber']} />
          <Filter label="Channel" icon="mail-outline" value={channel} change={setChannel}
            options={['EMAIL', 'WHATSAPP', 'SMS']} />
        </View>
        <View
          style={[u.row, { minHeight: 56, justifyContent: 'space-between' }]}
        >
          <Text style={u.title}>
            {filtering
              ? 'Results (' + (rows?.length ?? 0) + ')'
              : 'Recent alerts'}
          </Text>
          {filtering ? (
            <Pressable
              hitSlop={8}
              onPress={() => {
                setSearch('');
                setType('All');
                setStatus('All');
                setScope('All');
                setChannel('All');
              }}
            >
              <Text style={u.link}>Clear filters</Text>
            </Pressable>
          ) : (
            unread > 0 && (
              <Pressable
                accessibilityRole="button"
                disabled={saving || loading}
                onPress={() => markRead()}
                style={[u.row, { gap: 5 }]}
              >
                <Ionicons
                  name="checkmark-done-outline"
                  size={18}
                  color={blue}
                />
                <Text style={u.link}>Mark all as read</Text>
              </Pressable>
            )
          )}
        </View>
        <Text style={[u.note, { marginBottom: 10 }]}>
          Sent is the backend status. It does not confirm receipt.
        </Text>
        {feedback}
        {!!retryMessage && <Text accessibilityLiveRegion="polite" style={u.note}>{retryMessage}</Text>}
        {loading && !data && <Text style={u.note}>Loading alerts…</Text>}
        {rows?.length === 0 && (
          <Empty
            icon="notifications-off-outline"
            title={
              filtering
                ? 'No matching alerts.'
                : unreadOnly
                  ? 'You’re all caught up.'
                  : 'No alerts yet.'
            }
          />
        )}
        {rows?.slice(0, limit).map((a) => {
          const failed = a.status === 'FAILED';
          const sent = a.status === 'SENT';
          const color = failed ? '#b12737' : sent ? '#106845' : '#475d76';
          return (
            <View
              key={a._id}
              style={[
                u.card,
                {
                  marginBottom: 12,
                  gap: 10,
                  borderColor: a.read ? '#dfe7f3' : '#b5d0ff',
                },
              ]}
            >
              <View style={u.row}>
                <View
                  style={{
                    backgroundColor: '#eaf2ff',
                    borderRadius: 12,
                    padding: 10,
                  }}
                >
                  <Ionicons
                    name={
                      a.type === 'Fee Reminder'
                        ? 'wallet-outline'
                        : a.type === 'Appointment Reminder'
                          ? 'calendar-outline'
                          : a.type === 'Membership Reminder'
                            ? 'barbell-outline'
                            : a.type === 'Subscription Reminder'
                              ? 'card-outline'
                              : 'school-outline'
                    }
                    size={20}
                    color={blue}
                  />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[u.title, { fontSize: 16 }]}>{a.type}</Text>
                  <Text style={u.note}>{a.recipient}</Text>
                  <Text style={u.note}>{a.contact}</Text>
                </View>
                <Text
                  style={[
                    u.badge,
                    {
                      color,
                      backgroundColor: failed
                        ? '#ffebee'
                        : sent
                          ? '#e2f6ef'
                          : '#edf2f8',
                    },
                  ]}
                >
                  {a.status[0] + a.status.slice(1).toLowerCase()}
                </Text>
              </View>
              <Text style={{ fontSize: 15, color: '#344c67', lineHeight: 22 }}>
                {a.message}
              </Text>
              <View style={[u.row, { gap: 6, flexWrap: 'wrap' }]}>
                <Ionicons
                  name={
                    a.channel.toLowerCase() === 'whatsapp'
                      ? 'logo-whatsapp'
                      : a.channel === 'SMS' ? 'chatbubble-outline' : 'mail-outline'
                  }
                  color={muted}
                  size={16}
                />
                <Text style={u.note}>
                  {a.type === 'Subscription Reminder' ? '' : a.module.toUpperCase() + ' · '}{a.channel} · {new Date(a.createdAt).toLocaleString()}
                </Text>
              </View>
              {a.scheduledFor && a.status === 'PENDING' && (
                <Text style={u.note}>Scheduled: {new Date(a.scheduledFor).toLocaleString()}</Text>
              )}
              {!!a.sentAt && <Text style={u.note}>Sent: {new Date(a.sentAt).toLocaleString()}</Text>}
              {a.retryCount > 0 && <Text style={u.note}>Retries: {a.retryCount}</Text>}
              {!!a.lastError && !sent && <Text style={u.note}>{a.lastError}</Text>}
              {(!a.read || failed) && (
                <View
                  style={[
                    u.row,
                    {
                      borderTopWidth: 1,
                      borderColor: '#edf1f7',
                      paddingTop: 8,
                      justifyContent: 'space-between',
                    },
                  ]}
                >
                  {!a.read && (
                    <Pressable
                      style={u.row}
                      disabled={saving || loading}
                      onPress={() => markRead(a._id)}
                    >
                      <Ionicons
                        name="checkmark-outline"
                        size={18}
                        color={blue}
                      />
                      <Text style={u.link}>Mark as read</Text>
                    </Pressable>
                  )}
                  {failed && (
                    <Pressable
                      style={u.row}
                      disabled={saving || loading}
                      onPress={() => retry(a._id)}
                    >
                      <Ionicons name="reload-outline" size={16} color={blue} />
                      <Text style={u.link}>Retry</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          );
        })}
        {rows && rows.length > limit && (
          <Pressable style={u.card} accessibilityRole="button" onPress={() => setLimit(n => n + 25)}>
            <Text style={u.link}>Show more alerts</Text>
          </Pressable>
        )}
      </ScrollView>
      {settings && (
        <ReminderSettings
          onClose={() => setSettings(false)}
          onSaved={refresh}
        />
      )}
      <SchoolBottomNav active="Alerts" />
    </SafeAreaView>
  );
}
