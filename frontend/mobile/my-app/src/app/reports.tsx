import { Advice, PdfButton } from '@/components/api-actions';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { overview, visitTime } from '@/api/workspace';
import { Text, useCompactLayout } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { WorkspacePage } from '@/components/workspace-ui';
import BarberReports from '@/components/barber-reports';
import { blue, ink, u, Search, Filter, Empty } from '@/components/mobile-ui';

const modules = {
  School: 'school-outline',
  Gym: 'barbell-outline',
  Barber: 'cut-outline',
} as const;
type Module = keyof typeof modules;
type Data = Awaited<ReturnType<typeof overview>>;
const money = (value: number) => 'Rs. ' + value.toLocaleString('en-PK');
const date = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const label = (value: string) =>
  value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

function records(data: Data, section: Module, payments: boolean, clients: boolean) {
  if (section === 'Gym')
    return data.training.map((t) => ({
      id: t._id,
      title: t.studentId?.name || 'Training session',
      tag: t.status,
      time: Date.parse(t.scheduledAt),
      when: new Date(t.scheduledAt).toLocaleString('en-GB'),
      detail: [t.staffName, t.notes].filter(Boolean).join(' · '),
    }));
  if (section === 'Barber' && !clients)
    return data.visits.map(v => ({
      id: v._id,
      title: v.studentId?.name || 'Student unavailable',
      tag: v.status,
      time: Date.parse(v.scheduledAt),
      when: visitTime(v.scheduledAt),
      detail: v.staffName || 'Unassigned',
    }));
  if (section === 'Barber')
    return data.appointments.map((b) => ({
      id: b._id,
      title: b.clientId?.name || 'Appointment',
      tag: b.status,
      time: Date.parse(b.date + 'T' + b.time),
      when: b.date + ' · ' + b.time,
      detail: [b.serviceId?.name, b.barberId?.name].filter(Boolean).join(' · '),
    }));
  if (payments)
    return data.received.map((p) => ({
      id: p._id,
      title: money(p.amount),
      tag: p.method,
      time: Date.parse(p.paidAt),
      when: date(p.paidAt),
      detail: '',
    }));
  return data.bills.map((i) => ({
    id: i._id,
    title: i.studentId?.name || 'Student invoice',
    tag: i.status,
    time: Date.parse(i.dueDate),
    when: i.invoiceNumber + ' · Due ' + date(i.dueDate),
    detail: money(i.amountPaid) + ' paid of ' + money(i.amountDue),
  }));
}

function ReportBody({ data, section }: { data: Data; section: Module }) {
  const [payments, setPayments] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [limit, setLimit] = useState(10);
  const school = section === 'School';
  const [clients, setClients] = useState(false);
  const rows = records(data, section, payments, clients);
  const options = Array.from(new Set(rows.map((r) => r.tag)));
  const selected = options.includes(filter) ? filter : 'All';
  const term = query.trim().toLowerCase();
  const matches = rows
    .filter(
      (r) =>
        (selected === 'All' || r.tag === selected) &&
        [r.title, r.when, r.detail, label(r.tag)]
          .join(' ')
          .toLowerCase()
          .includes(term),
    )
    .sort((a, b) => b.time - a.time);
  const completed = rows.filter((r) => r.tag === 'COMPLETED').length;
  const balance = data.bills.reduce(
    (sum, i) => sum + i.amountDue - i.amountPaid,
    0,
  );
  const heading = school
    ? 'Collected this month'
    : section === 'Gym'
      ? 'Training sessions'
      : 'Barber appointments';

  return (
    <>
      <Advice
        key={[section, rows.length, completed, balance, payments, data.summary.totalStudents, data.summary.fees.monthlyCollection].join("-")}
        moduleName={section}
        stats={school
          ? { students: data.summary.totalStudents, outstanding: balance, monthlyCollection: data.summary.fees.monthlyCollection }
          : { total: rows.length, completed }}
      />
      <View style={s.hero}>
        <Text style={s.light}>{heading}</Text>
        <Text style={s.total}>
          {school ? money(data.summary.fees.monthlyCollection) : rows.length}
        </Text>
        <View style={s.metrics}>
          {[
            [
              school ? 'Students' : 'Completed',
              school ? data.summary.totalStudents : completed,
            ],
            [
              school ? 'Outstanding' : 'Other statuses',
              school ? money(balance) : rows.length - completed,
            ],
          ].map(([name, value]) => (
            <View key={name} style={{ flexGrow: 1, flexBasis: 110, gap: 4 }}>
              <Text style={s.light}>{name}</Text>
              <Text style={s.value}>{value}</Text>
            </View>
          ))}
        </View>
      </View>
      {(school || section === 'Barber') && (
        <View style={u.row}>
          {(school ? ['Invoices', 'Payments'] : ['Student visits', 'Client bookings']).map((name, index) => {
            const active = (school ? payments : clients) === (index === 1);
            return (
              <Pressable
                key={name}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  u.filter,
                  { justifyContent: 'center' },
                  active && u.active,
                ]}
                onPress={() => {
                  if (school) setPayments(index === 1);
                  else setClients(index === 1);
                  setQuery('');
                  setFilter('All');
                  setLimit(10);
                }}
              >
                <Text style={active ? u.link : u.option}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Search
        placeholder={
          school
            ? payments
              ? 'Search payments'
              : 'Student or invoice'
            : section === 'Gym'
              ? 'Student or trainer'
              : clients ? 'Client, barber or service' : 'Student or barber'
        }
        value={query}
        change={(v) => {
          setQuery(v);
          setLimit(10);
        }}
      />
      <View style={u.row}>
        <Text style={u.title}>
          {matches.length} {matches.length === 1 ? 'record' : 'records'}
        </Text>
        {options.length > 0 && (
          <Filter
            label={payments ? 'Method' : 'Status'}
            icon="options-outline"
            options={options}
            value={selected}
            change={(v) => {
              setFilter(v);
              setLimit(10);
            }}
          />
        )}
      </View>
      {section === 'Barber' && matches.length > 0 && (
        <BarberReports
          items={matches} clients={clients}
        />
      )}
      {matches.length === 0 ? (
        <Empty
          icon="file-tray-outline"
          title={rows.length ? 'No matching records' : 'No records yet'}
        />
      ) : (
        <View style={[u.card, { paddingVertical: 0 }]}>
          {matches.slice(0, limit).map((r, index) => {
            const done = ['PAID', 'COMPLETED'].includes(r.tag);
            const warning = ['OVERDUE', 'CANCELLED'].includes(r.tag);
            return (
              <View key={r.id} style={[s.entry, index > 0 && s.divider]}>
                <View style={s.line}>
                  <Text style={s.name}>{r.title}</Text>
                  <View
                    style={[
                      s.pill,
                      {
                        backgroundColor: done
                          ? '#dcf7ee'
                          : warning
                            ? '#ffebeb'
                            : '#eaf2ff',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        u.link,
                        {
                          color: done ? '#076749' : warning ? '#aa3434' : blue,
                        },
                      ]}
                    >
                      {label(r.tag)}
                    </Text>
                  </View>
                </View>
                <Text style={u.note}>{r.when}</Text>
                {school && <PdfButton id={r.id} receipt={payments} />}
                {!payments && !done && (
                  <Advice key={r.tag} moduleName={section} status={r.tag} />
                )}
                {!!r.detail && <Text style={{ color: ink }}>{r.detail}</Text>}
              </View>
            );
          })}
        </View>
      )}
      {matches.length > limit && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setLimit(limit + 10)}
          style={s.more}
        >
          <Text style={u.link}>Show more ({matches.length - limit})</Text>
        </Pressable>
      )}
    </>
  );
}

export default function Reports() {
  const [section, setSection] = useState<Module>('School');
  const compact = useCompactLayout();
  const { data, feedback, control, refresh } = useLive(overview);
  return (
    <WorkspacePage title="Reports" control={control}>
      <View style={s.tabs}>
        {(Object.keys(modules) as Module[]).filter(name =>
          name === 'School' || (name === 'Gym' ? data?.access.gym : data?.access.barber)).map((name) => {
          const active = section === name;
          return (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                s.tab,
                compact && { flexDirection: 'column' },
                active && { backgroundColor: 'white' },
              ]}
              onPress={() => {
                if (!active) {
                  setSection(name);
                  void refresh();
                }
              }}
            >
              <Ionicons
                name={modules[name]}
                size={18}
                color={active ? blue : ink}
              />
              <Text style={active ? u.link : u.option}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      {feedback}
      {data && <ReportBody key={section} section={section} data={data} />}
    </WorkspacePage>
  );
}

const s = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    backgroundColor: '#e5edf9',
  },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingVertical: 8,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  hero: { backgroundColor: '#074ab9', borderRadius: 20, padding: 18, gap: 6 },
  total: { color: 'white', fontWeight: '700', fontSize: 30 },
  light: { color: '#dfedff', fontSize: 14 },
  value: { color: 'white', fontSize: 17, fontWeight: '700' },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: '#5081cf',
  },
  entry: { gap: 6, paddingVertical: 16 },
  divider: { borderTopWidth: 1, borderColor: '#e5edf9' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  name: {
    flexGrow: 1,
    flexBasis: 126,
    fontSize: 16,
    fontWeight: '700',
    color: ink,
  },
  pill: {
    maxWidth: '100%',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  more: { alignItems: 'center', padding: 14 },
});
