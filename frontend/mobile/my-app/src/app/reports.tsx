import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { overview, revenue } from '@/api/workspace';
import {
  columns,
  label,
  money,
  periodRange,
  periods,
  periodText,
  schoolReport,
  visitReport,
  type Period,
  type Range,
  type ReportRow,
} from '@/api/reports';
import { Advice, PdfButton } from '@/components/api-actions';
import { Text, useCompactLayout } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { WorkspacePage } from '@/components/workspace-ui';
import ReportExport from '@/components/report-export';
import { RevenueChart } from '@/components/school/school-analytics';
import { blue, ink, u, Search, Filter, Empty } from '@/components/mobile-ui';

type Module = 'School' | 'Gym' | 'Barber';
type Data = Awaited<ReturnType<typeof overview>>;
type Tab = 'first' | 'second';
const icons = { School: 'wallet-outline', Gym: 'barbell-outline', Barber: 'cut-outline' } as const;

function Choices<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  // Four choices become two even rows on very small screens.
  const compact = useCompactLayout() && options.length > 3;
  return (
    <View style={s.choices}>
      {options.map(([id, name]) => {
        const active = id === value;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[s.choice, compact && { flexBasis: '45%' }, active && u.active]}
            onPress={() => onChange(id)}
          >
            <Text style={active ? u.link : u.option}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Figures({ items }: { items: [string, string | number][] }) {
  return (
    <View style={[u.card, s.figures]}>
      {items.map(([name, value]) => (
        <View key={name} style={s.figure}>
          <Text style={u.note}>{name}</Text>
          <Text style={s.value}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

function Records({
  title,
  exportTitle,
  head,
  rows,
  section,
  payments = false,
}: {
  title: string;
  exportTitle: string;
  head: string[];
  rows: ReportRow[];
  section: Module;
  payments?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [limit, setLimit] = useState(10);
  const options = Array.from(new Set(rows.map((r) => label(r.tag)))).sort();
  const selected = options.includes(filter) ? filter : 'All';
  const term = query.trim().toLowerCase();
  const matches = rows.filter(
    (r) =>
      (selected === 'All' || label(r.tag) === selected) &&
      r.cells.join(' ').toLowerCase().includes(term),
  );

  return (
    <>
      {rows.length > 0 && (
        <Search
          placeholder={'Search ' + title.toLowerCase()}
          value={query}
          change={(v) => {
            setQuery(v);
            setLimit(10);
          }}
        />
      )}
      <View style={u.row}>
        <Text accessibilityRole="header" style={[u.title, { flex: 1 }]}>
          {title} ({matches.length})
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
      {matches.length === 0 ? (
        <Empty
          icon="file-tray-outline"
          title={rows.length ? 'No matching records' : 'No records in this period'}
        />
      ) : (
        <>
          <ReportExport title={exportTitle} head={head} rows={matches} />
          <View style={{ gap: 12 }}>
            {matches.slice(0, limit).map((r) => {
              const done = ['PAID', 'COMPLETED'].includes(r.tag);
              const warning = ['OVERDUE', 'CANCELLED', 'NO_SHOW'].includes(r.tag);
              const followUp = !payments && !done;
              return (
                <View key={r.id} style={[u.card, { gap: 10 }]}>
                  <View style={u.row}>
                    <View style={s.icon}>
                      <Ionicons
                        name={payments ? 'cash-outline' : icons[section]}
                        size={20}
                        color={blue}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[u.title, { fontSize: 16 }]}>{r.title}</Text>
                      <Text style={u.note}>{r.when}</Text>
                    </View>
                    <Text style={[u.badge, done ? s.good : warning ? s.bad : s.open]}>
                      {label(r.tag)}
                    </Text>
                  </View>
                  {!!r.detail && <Text style={s.detail}>{r.detail}</Text>}
                  {(section === 'School' || followUp) && (
                    <View style={s.actions}>
                      {section === 'School' && <PdfButton id={r.id} receipt={payments} />}
                      {followUp && <Advice key={r.tag} moduleName={section} status={r.tag} />}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </>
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

function Collection({ data }: { data: Data }) {
  const [period, setPeriod] = useState<'monthly' | 'weekly'>('monthly');
  const [selected, setSelected] = useState(5);
  return (
    <RevenueChart
      series={revenue(data.received, period)}
      period={period}
      selected={selected}
      onSelect={setSelected}
      onPeriod={() => {
        const monthly = period === 'weekly';
        setPeriod(monthly ? 'monthly' : 'weekly');
        setSelected(monthly ? 5 : (new Date().getDay() + 6) % 7);
      }}
    />
  );
}

function SchoolBody({ data, range }: { data: Data; range: Range }) {
  const [view, setView] = useState<Tab>('first');
  const report = schoolReport(data.bills, data.received, range);
  const payments = view === 'second';
  const title = payments ? 'Payments' : 'Invoices';
  return (
    <>
      <Figures
        items={[
          ['Collected', money(report.collected)],
          ['Billed', money(report.billed)],
          ['Outstanding', money(report.outstanding)],
          ['Overdue invoices', report.overdue],
        ]}
      />
      <Advice
        moduleName="School"
        stats={{
          students: data.summary.totalStudents,
          collected: report.collected,
          billed: report.billed,
          outstanding: report.outstanding,
          overdueInvoices: report.overdue,
        }}
      />
      <Collection data={data} />
      {report.classes.length > 0 && (
        <View style={[u.card, { paddingBottom: 4 }]}>
          <Text accessibilityRole="header" style={u.title}>
            Fees by class
          </Text>
          {report.classes.map((c, index) => (
            <View key={c.name} style={[s.classRow, index > 0 && s.divider]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.className}>{c.name}</Text>
                <Text style={u.note}>
                  {c.invoices} {c.invoices === 1 ? 'invoice' : 'invoices'}, {money(c.billed)} billed
                </Text>
              </View>
              <View style={s.balance}>
                <Text style={s.className}>{money(c.billed - c.paid)}</Text>
                <Text style={u.note}>outstanding</Text>
              </View>
            </View>
          ))}
        </View>
      )}
      <Choices
        options={[['first', 'Invoices'], ['second', 'Payments']]}
        value={view}
        onChange={setView}
      />
      <Records
        key={view}
        title={title}
        exportTitle={'School ' + title + ' ' + periodText(range)}
        head={payments ? columns.payments : columns.invoices}
        rows={payments ? report.payments : report.invoices}
        section="School"
        payments={payments}
      />
    </>
  );
}

function VisitBody({ data, range, section }: { data: Data; range: Range; section: 'Gym' | 'Barber' }) {
  const gym = section === 'Gym';
  const report = visitReport(gym ? data.training : data.visits, range);
  const title = gym ? 'Training sessions' : 'Student visits';
  return (
    <>
      <Figures
        items={[
          [title, report.total],
          ['Completed', report.completed],
          ['Cancelled or no show', report.missed],
          ['Students', report.people],
        ]}
      />
      <Advice
        moduleName={section}
        stats={{ total: report.total, completed: report.completed, cancelledOrNoShow: report.missed }}
      />
      <Records
        title={title}
        exportTitle={section + ' ' + title + ' ' + periodText(range)}
        head={gym ? columns.sessions : columns.visits}
        rows={report.rows}
        section={section}
      />
    </>
  );
}

export default function Reports() {
  const [section, setSection] = useState<Module>('School');
  const [period, setPeriod] = useState<Period>('month');
  const { data, feedback, control, loading } = useLive(overview);
  const range = periodRange(period);
  const modules = (['School', 'Gym', 'Barber'] as const).filter(
    (name) =>
      name === 'School' || (name === 'Gym' ? data?.access.gym : data?.access.barber),
  );
  return (
    <WorkspacePage title="Reports" control={control}>
      <Choices
        options={modules.map((name) => [name, name] as const)}
        value={section}
        onChange={setSection}
      />
      <View style={{ gap: 8 }}>
        <Choices options={periods} value={period} onChange={setPeriod} />
        <Text style={u.note}>{periodText(range)}</Text>
      </View>
      {feedback}
      {!data && loading && <Text style={u.note}>Loading reports…</Text>}
      {data &&
        (section === 'School' ? (
          <SchoolBody key={period} data={data} range={range} />
        ) : (
          <VisitBody key={section + period} section={section} data={data} range={range} />
        ))}
    </WorkspacePage>
  );
}

const s = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d9e3f1',
    backgroundColor: 'white',
  },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, columnGap: 12 },
  figure: { flexGrow: 1, flexBasis: '45%', gap: 2 },
  value: { color: ink, fontSize: 20, fontWeight: '700' },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  className: { color: ink, fontSize: 15, fontWeight: '600' },
  balance: { alignItems: 'flex-end', gap: 2 },
  icon: { backgroundColor: '#eaf2ff', borderRadius: 12, padding: 10 },
  good: { color: '#106845', backgroundColor: '#e2f6ef' },
  bad: { color: '#b12737', backgroundColor: '#ffebee' },
  open: { color: blue, backgroundColor: '#eaf2ff' },
  detail: { color: '#344c67', fontSize: 15, lineHeight: 22 },
  divider: { borderTopWidth: 1, borderColor: '#e5edf9' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 20,
    borderTopWidth: 1,
    borderColor: '#edf1f7',
    paddingTop: 8,
  },
  more: { alignItems: 'center', padding: 14 },
});
