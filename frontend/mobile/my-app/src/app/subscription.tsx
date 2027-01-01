import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { management, type Owner } from '@/api/subscription';
import { Text, TextInput } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

const readable = (value: string) => value[0] + value.slice(1).toLowerCase();
const option = (value: string) => ({ value, label: readable(value) });
const planName = (plan: string) => (plan === 'TRIAL' ? 'Free trial' : readable(plan));
const rupees = (value: number) => 'PKR ' + value.toLocaleString('en-PK');
const day = (value: string | null) => (value ? new Date(value).toLocaleDateString('en-GB') : '-');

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
  const [price, setPrice] = useState<string>();
  const [query, setQuery] = useState('');
  const account = data?.account;
  const monthly = account?.monthlyPrice;
  const priceText = price ?? String(monthly ?? '');
  const busy = saving || loading;
  const users = (data?.owners ?? []).filter(row =>
    [row.ownerName, row.ownerEmail, row.name].join(' ').toLowerCase().includes(query.trim().toLowerCase()));

  async function savePrice() {
    const monthlyPrice = Number(priceText);
    const ok = await submit(() => request('/subscriptions/price', {
      method: 'PUT', body: JSON.stringify({ monthlyPrice }),
    }), `Basic plan price set to ${rupees(monthlyPrice)} per month.`);
    if (ok) setPrice(undefined);
  }

  async function commit(owner: Owner) {
    const months = Number(term);
    const extra = action === 'ACTIVATE' ? { plan: 'BASIC', months } : action === 'RENEW' ? { months } : {};
    const ok = await submit(() => request('/subscriptions/' + owner._id, {
      method: 'PATCH', body: JSON.stringify({ action, revision: owner.revision, ...extra }),
    }), `Subscription updated for ${owner.name}.`);
    if (ok) setAction('');
  }

  function manage(owner: Owner) {
    const paid = !['LEGACY', 'TRIAL'].includes(owner.plan);
    return <>
      <Select label="Action" value={action} onChange={setAction} options={[
        'ACTIVATE',
        ...(paid && owner.status !== 'SUSPENDED' ? ['RENEW'] : []),
        ...(owner.status === 'ACTIVE' ? ['SUSPEND'] : []),
        ...(owner.status === 'SUSPENDED' ? ['RESUME'] : []),
        ...(owner.status !== 'EXPIRED' ? ['EXPIRE'] : []),
      ].map(option)} />
      {action === 'ACTIVATE' && <Text style={ui.note}>Basic plan. Activation replaces the current term immediately.</Text>}
      {['ACTIVATE', 'RENEW'].includes(action) && <Select label="Term" value={term} onChange={setTerm}
        options={[1, 12].map(n => ({
          value: String(n),
          label: (n === 1 ? '1 month' : '12 months') + (monthly ? ' · ' + rupees(monthly * n) : ''),
        }))} />}
      {!!action && <Button label={'Confirm ' + action.toLowerCase() + ' / ' + owner.name}
        disabled={busy} onPress={() => commit(owner)} />}
    </>;
  }

  return <WorkspacePage title="Subscription" control={control} footer={feedback && (
    <View style={{ padding: 12, backgroundColor: 'white' }}>{feedback}</View>
  )}>
    {account && <View style={ui.card}>
      <Text style={ui.title}>{planName(account.plan)} / {readable(account.status)}</Text>
      <Text>{account.expiresAt ? 'Expiry ' + new Date(account.expiresAt).toLocaleString() : 'No scheduled expiry'}</Text>
      <Text>{[account.school && 'School', account.gym && 'Gym', account.barber && 'Barber'].filter(Boolean).join(' + ') || 'Access paused. Contact your Super Admin.'}</Text>
      {!!monthly && <Text>Basic plan price: {rupees(monthly)} per month</Text>}
    </View>}
    {account?.superAdmin && <>
      <View style={ui.card}>
        <Text style={ui.title}>Basic plan price</Text>
        <Text>Price per month (PKR)</Text>
        <TextInput style={ui.input} accessibilityLabel="Price per month" keyboardType="number-pad" maxLength={8}
          value={priceText} onChangeText={value => setPrice(value.replace(/\D/g, ''))} />
        <Button label="Save price" disabled={busy || !Number(priceText)} onPress={savePrice} />
      </View>
      <View>
        <Text style={ui.title}>Users ({data?.owners.length})</Text>
        <Text style={ui.note}>People who created a workspace.</Text>
      </View>
      <TextInput style={ui.input} accessibilityLabel="Search users" placeholder="Search by name, email or workspace"
        value={query} onChangeText={setQuery} />
      {!users.length && <Text>No matching users.</Text>}
      {users.map(row => <View key={row._id} style={ui.card}>
        <View>
          <Text style={{ fontSize: 16, fontWeight: '700', color: '#16355e' }}>{row.ownerName || 'Unknown'}{row.own && ' (you)'}</Text>
          <Text style={ui.note}>{row.ownerEmail}</Text>
        </View>
        <Text>{row.name}</Text>
        <Text style={ui.note}>{planName(row.plan)} · {readable(row.status)} · Expiry {day(row.expiresAt)}{'\n'}Joined {day(row.createdAt)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={'Manage plan of ' + row.name} accessibilityState={{ expanded: id === row._id }}
          style={{ minHeight: 44, justifyContent: 'center' }} disabled={busy}
          onPress={() => { select(id === row._id ? '' : row._id); setAction(''); }}>
          <Text style={{ color: '#0755d7', fontWeight: '700' }}>{id === row._id ? 'Close' : 'Manage plan'}</Text>
        </Pressable>
        {id === row._id && manage(row)}
      </View>)}
    </>}
  </WorkspacePage>;
}
