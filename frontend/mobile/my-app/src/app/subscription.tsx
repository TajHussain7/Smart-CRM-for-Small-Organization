import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { management, type Access } from '@/api/subscription';
import { Text } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

const option = (value: string) => ({ value, label: value[0] + value.slice(1).toLowerCase() });

function Info({ item }: { item: Access }) {
  return <View style={ui.card}>
    <Text style={ui.title}>{item.plan === 'TRIAL' ? 'FREE TRIAL' : item.plan} / {item.status}</Text>
    <Text>{item.expiresAt ? 'Expiry ' + new Date(item.expiresAt).toLocaleString() : 'No scheduled expiry'}</Text>
    <Text>{[item.school && 'School', item.gym && 'Gym', item.barber && 'Barber'].filter(Boolean).join(' + ') || 'Access paused. Contact your Super Admin.'}</Text>
  </View>;
}

function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[ui.button, disabled && { opacity: 0.5 }]}>
    <Text style={ui.white}>{label}</Text>
  </Pressable>;
}

export default function SubscriptionPage() {
  const { data, control, feedback, submit, saving, loading } = useLive(management);
  const [id, select] = useState('');
  const [term, setTerm] = useState('1');
  const [action, setAction] = useState('');
  const school = data?.schools.find(w => w._id === id);
  const paid = school && !['LEGACY','TRIAL'].includes(school.plan);
  async function commit() {
    if (!school || !action) return;
    const months = Number(term);
    const extra = action === 'ACTIVATE' ? { plan: 'BASIC', months } : action === 'RENEW' ? { months } : {};
    const ok = await submit(() => request('/subscriptions/' + id, {
      method: 'PATCH', body: JSON.stringify({ action, revision: school.revision, ...extra }),
    }), 'Subscription updated.');
    if (ok) setAction('');
  }
  return <WorkspacePage title="Subscription" control={control}>
    {feedback}
    {data && <Info item={data.account} />}
    {data?.account.superAdmin && <>
      <View style={ui.card}>
        <Text style={ui.title}>Super Admin</Text>
        <Select label="Workspace" value={id} onChange={v => { select(v); setAction(''); }}
          options={data.schools.map(w => ({ value: w._id, label: w.name + ' / ' + w._id.slice(-6) }))} />
      </View>
      {school && <Info item={school} />}
      {school && <View style={ui.card}>
        <Select label="Action" value={action} onChange={setAction} options={[
          'ACTIVATE',
          ...(paid && school.status !== 'SUSPENDED' ? ['RENEW'] : []),
          ...(school.status === 'ACTIVE' ? ['SUSPEND'] : []),
          ...(school.status === 'SUSPENDED' ? ['RESUME'] : []),
          ...(school.status !== 'EXPIRED' ? ['EXPIRE'] : []),
        ].map(option)} />
        {action === 'ACTIVATE' && <>
          <Text>Basic plan / School + Gym + Barber</Text>
          <Text>Activation replaces the current term immediately.</Text>
        </>}
        {['ACTIVATE','RENEW'].includes(action) && <Select label="Term" value={term} onChange={setTerm}
          options={[{ value: '1', label: '1 month' }, { value: '12', label: '12 months' }]} />}
        {!!action && <Button label={'Confirm ' + action.toLowerCase() + ' / ' + school.name}
          disabled={saving || loading} onPress={commit} />}
      </View>}
    </>}
  </WorkspacePage>;
}
