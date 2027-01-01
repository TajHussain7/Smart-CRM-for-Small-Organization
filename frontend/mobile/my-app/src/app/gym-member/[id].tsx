import { useCallback, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { save } from '@/api/workspace';
import type { Member } from '../gym-members';
import { Advice } from '@/components/api-actions';
import { useLive } from '@/components/live-data';
import { Text, TextInput } from '@/components/responsive-text';
import { displayDate, readable } from '@/components/record-card';
import { WorkspacePage, ui } from '@/components/workspace-ui';

export default function MemberProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const path = '/gym/members/' + encodeURIComponent(id);
  const load = useCallback(() => request<Member>(path), [path]);
  const { data, control, feedback, loading, saving, submit } = useLive(load);
  const [draft, setDraft] = useState<Member>();
  return (
    <WorkspacePage title="Member profile" control={control}>
      <Pressable onPress={() => router.replace('/gym-members')} style={ui.input}>
        <Text>Back to memberships</Text>
      </Pressable>
      {feedback}
      {data && (
        <View style={ui.card}>
          <Text style={ui.title}>{data.name}</Text>
          <Text>{data.membershipId} · {readable(data.plan)} · {data.status}</Text>
          <Text>Expires {displayDate(new Date(data.expiryDate))}</Text>
          {draft && draft._id === data._id ? (
            <>
              {(['name', 'phone', 'email', 'classes', 'notes'] as const).map(key => (
                <View key={key}>
                  <Text style={ui.note}>{key === 'classes' ? 'Classes (comma separated)' : readable(key)}</Text>
                  <TextInput
                    style={ui.input}
                    editable={!saving}
                    accessibilityLabel={key}
                    keyboardType={key === 'phone' ? 'phone-pad' : key === 'email' ? 'email-address' : 'default'}
                    value={key === 'classes' ? draft.classes?.join(',') ?? '' : draft[key] ?? ''}
                    onChangeText={text => setDraft({ ...draft, [key]: key === 'classes' ? text.split(',') : text })}
                  />
                </View>
              ))}
              <Pressable style={ui.button} disabled={saving || loading} onPress={async () => {
                const ok = await submit(async () => {
                  if (draft.name.trim().length < 2 || draft.phone.trim().length < 10)
                    throw new Error('Enter a name and a phone number with at least 10 characters.');
                  if (data.email && !draft.email?.trim()) throw new Error('Enter a valid email address.');
                  await save(path, {
                    name: draft.name.trim(),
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
              <Text>{data.phone}</Text>
              {!!data.email && <Text>{data.email}</Text>}
              {!!data.classes?.length && <Text>Classes: {data.classes.join(', ')}</Text>}
              {!!data.notes && <Text>{data.notes}</Text>}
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
