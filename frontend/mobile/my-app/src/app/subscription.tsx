import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { request } from '@/api/client';
import { management, type Access, type School } from '@/api/subscription';
import { DateField } from '@/components/date-picker';
import { Text, TextInput } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';

const option = (value: string) => ({ value, label: value[0] + value.slice(1).toLowerCase() });

function Info({ item }: { item: Access }) {
  return <View style={ui.card}>
    <Text style={ui.title}>{item.plan} / {item.status}</Text>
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

type Register = {
  teachers: { _id: string; name: string; subject: string }[];
  records: { _id: string; teacherId: string; status: string; notes?: string }[];
};

function RegisterDay({ path, date }: { path: string; date: string }) {
  const load = useCallback(() => request<Register>(path + '?date=' + date), [date, path]);
  const { data, loading, saving, feedback, submit, refresh } = useLive(load);
  const [teacherId, choose] = useState('');
  const [status, mark] = useState('');
  const [notes, edit] = useState('');
  const [confirm, ask] = useState(false);
  const record = data?.records.find(r => r.teacherId === teacherId);
  const busy = loading || saving;

  function select(id: string) {
    const row = data?.records.find(r => r.teacherId === id);
    choose(id);
    mark(row?.status || '');
    edit(row?.notes || '');
    ask(false);
  }
  async function save(remove = false) {
    const url = record ? path + '/' + record._id : path;
    const payload = record ? { status, notes } : { teacherId, date, status, notes };
    const ok = await submit(() => request(url, {
      method: remove ? 'DELETE' : record ? 'PATCH' : 'POST',
      body: remove ? undefined : JSON.stringify(payload),
    }), remove ? 'Attendance removed.' : 'Attendance saved.');
    if (ok) select('');
  }
  return <View style={ui.card}>
    {feedback}
    <Button label="Refresh register" disabled={busy} onPress={() => { select(''); void refresh(); }} />
    {data && <>
      <Text>{data.teachers.length ? data.records.length + ' attendance entries' : 'No teachers registered.'}</Text>
      <Select label="Teacher" value={teacherId} onChange={select}
        options={data.teachers.map(t => ({
          value: t._id,
          label: [t.name, t.subject, data.records.find(r => r.teacherId === t._id)?.status || 'Unmarked'].join(' / '),
        }))} />
      {!!teacherId && <>
        <Select label="Status" options={['PRESENT','ABSENT','LATE','LEAVE'].map(option)} value={status} onChange={mark} />
        <TextInput style={ui.input} placeholder="Notes (optional)" value={notes} onChangeText={edit} maxLength={500} />
        <Button label={record ? 'Update attendance' : 'Mark attendance'} disabled={busy || !status} onPress={() => save()} />
        {record && <Button label={confirm ? 'Confirm deletion of this entry' : 'Delete entry'} disabled={busy}
          onPress={() => confirm ? save(true) : ask(true)} />}
        {confirm && <Button label="Keep entry" onPress={() => ask(false)} />}
      </>}
    </>}
  </View>;
}

function Attendance({ school }: { school: School }) {
  const [date, setDate] = useState(() => new Date(Date.now() + 18000000).toISOString().slice(0,10));
  return <>
    <DateField label="Attendance date" value={date} onChange={setDate} />
    {!!date && <RegisterDay key={date} path={'/subscriptions/' + school._id + '/teacher-attendance'} date={date} />}
  </>;
}

export default function SubscriptionPage() {
  const { data, control, feedback, submit, saving, loading } = useLive(management);
  const [id, select] = useState('');
  const [mode, setMode] = useState('SUBSCRIPTION');
  const [plan, setPlan] = useState('BASIC');
  const [term, setTerm] = useState('1');
  const [action, setAction] = useState('');
  const school = data?.schools.find(w => w._id === id);
  const paid = school && !['LEGACY','TRIAL'].includes(school.plan);
  async function commit() {
    if (!school || !action) return;
    const months = Number(term);
    const extra = action === 'ACTIVATE' ? { plan, months } : action === 'RENEW' ? { months } : {};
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
        <Select label="Manage" value={mode} onChange={v => { setMode(v); setAction(''); }}
          options={[option('SUBSCRIPTION'), { value: 'ATTENDANCE', label: 'Teacher attendance' }]} />
      </View>
      {school && <Info item={school} />}
      {school && mode === 'ATTENDANCE' && school.school && <Attendance key={id} school={school} />}
      {school && mode === 'SUBSCRIPTION' && <View style={ui.card}>
        <Select label="Action" value={action} onChange={setAction} options={[
          'ACTIVATE',
          ...(paid && school.status !== 'SUSPENDED' ? ['RENEW'] : []),
          ...(school.status === 'ACTIVE' ? ['SUSPEND'] : []),
          ...(school.status === 'SUSPENDED' ? ['RESUME'] : []),
          ...(school.status !== 'EXPIRED' ? ['EXPIRE'] : []),
        ].map(option)} />
        {action === 'ACTIVATE' && <>
          <Select label="New plan" value={plan} onChange={setPlan} options={[
            { value: 'BASIC', label: 'Basic / School' },
            { value: 'STANDARD', label: 'Standard / School + Gym' },
            { value: 'PREMIUM', label: 'Premium / School + Gym + Barber' },
          ]} />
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
