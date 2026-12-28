import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { request } from '@/api/client';
import { save } from '@/api/workspace';
import { useLive } from './live-data';
import { Text } from './responsive-text';
import { ui } from './workspace-ui';

const categories = [
  'attendance',
  'fees',
  'membership',
  'appointments',
] as const;
const channels = ['whatsappEnabled', 'emailEnabled'] as const;
type Category = (typeof categories)[number];
type Channels = Record<(typeof channels)[number], boolean>;
type Settings = {
  settings: Record<Category, Channels>;
  meta: { isOwner: boolean };
};
const load = () => request<Settings>('/alerts/settings');

export function ReminderSettings() {
  const { data, submit, feedback, saving, loading } = useLive(load);
  const [changes, setChanges] = useState<
    Partial<Record<Category, Partial<Channels>>>
  >({});
  return (
    <View style={ui.card}>
      {feedback}
      {data && (
        <>
          <Text style={ui.note}>
            {data.meta.isOwner
              ? 'Saving changes updates reminder delivery for this workspace.'
              : 'Only the workspace owner can change reminder delivery.'}
          </Text>
          {categories.map((category) => (
            <View key={category}>
              <Text style={{ fontWeight: '700', textTransform: 'capitalize' }}>
                {category}
              </Text>
              {channels.map((channel) => {
                const label = channel === 'emailEnabled' ? 'Email' : 'WhatsApp';
                return (
                  <View
                    key={channel}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text>{label}</Text>
                    <Switch
                      accessibilityLabel={category + ' ' + label}
                      disabled={!data.meta.isOwner || loading || saving}
                      value={
                        changes[category]?.[channel] ??
                        data.settings[category][channel]
                      }
                      onValueChange={(value) =>
                        setChanges((current) => ({
                          ...current,
                          [category]: {
                            ...current[category],
                            [channel]: value,
                          },
                        }))
                      }
                    />
                  </View>
                );
              })}
            </View>
          ))}
          {data.meta.isOwner && (
            <Pressable
              style={ui.button}
              disabled={!Object.keys(changes).length || loading || saving}
              onPress={async () => {
                const ok = await submit(
                  () => save('/alerts/settings', changes, 'PATCH'),
                  'Reminder settings saved.',
                );
                if (ok) setChanges({});
              }}
            >
              <Text style={ui.white}>Save reminder settings</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}
