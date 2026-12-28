import { ReminderSettings } from '@/components/reminder-settings';
import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { alerts, save } from '@/api/workspace';
import { Text, TextInput } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

export default function AlertsScreen() {
  const { data, feedback, control, submit, saving } = useLive(alerts);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [settings, setSettings] = useState(false);
  const [type, setType] = useState('All');
  const rows = data?.filter(
    (a) =>
      (status === 'All' || status === a.status) &&
      (type === 'All' || type === a.type) &&
      [a.message, a.contact, a.recipient, a.channel]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <WorkspacePage title="Workspace Alerts" active="Alerts" control={control}>
      {feedback}
      <Pressable
        style={ui.input}
        onPress={() => setSettings((value) => !value)}
      >
        <Text>
          {settings ? 'Close reminder settings' : 'Reminder settings'}
        </Text>
      </Pressable>
      {settings && <ReminderSettings />}
      <TextInput
        style={ui.input}
        placeholder="Search alerts"
        value={search}
        onChangeText={setSearch}
      />
      <Select
        label="Status"
        value={status}
        onChange={setStatus}
        options={[
          'All',
          'PENDING',
          'PROCESSING',
          'SENT',
          'FAILED',
          'CANCELLED',
        ].map((value) => ({ value, label: value }))}
      />
      <Select
        label="Type"
        value={type}
        onChange={setType}
        options={['All', ...new Set(data?.map((a) => a.type))].map((value) => ({
          value,
          label: value,
        }))}
      />
      {data?.some((a) => !a.read) && (
        <Pressable
          disabled={saving}
          onPress={() =>
            submit(
              () => save('/alerts/mark-all-read', {}, 'PATCH'),
              'All alerts marked as read.',
            )
          }
        >
          <Text>Mark all as read</Text>
        </Pressable>
      )}
      {rows?.length === 0 && <Text>No matching alerts.</Text>}
      {rows?.map((a) => (
        <View key={a._id} style={ui.card}>
          <Text style={{ fontWeight: '700' }}>
            {a.type} · {a.status}
          </Text>
          <Text>
            {a.recipient} · {a.channel}
          </Text>
          <Text>{a.message}</Text>
          <Text style={ui.note}>{new Date(a.createdAt).toLocaleString()}</Text>
          {!a.read && (
            <Pressable
              disabled={saving}
              onPress={() =>
                submit(
                  () => save('/alerts/' + a._id + '/read', {}, 'PATCH'),
                  'Marked as read.',
                )
              }
            >
              <Text>Mark as read</Text>
            </Pressable>
          )}
          {a.status === 'FAILED' && (
            <Pressable
              disabled={saving}
              style={ui.button}
              onPress={() =>
                submit(
                  () => save('/alerts/' + a._id + '/retry', {}),
                  'Retry requested.',
                )
              }
            >
              <Text style={ui.white}>Retry</Text>
            </Pressable>
          )}
        </View>
      ))}
    </WorkspacePage>
  );
}
