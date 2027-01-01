import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import { getInvoices, getPayments } from '../api/school.js'
import { getSessions } from '../api/gym.js'
import { listVisits } from '../api/barber.js'
import {
  PERIODS, periodRange, periodText, label, schoolReport, visitReport, monthlyPayments, toCsv,
} from './report-data'
import './reports.css'

const PAGE_SIZE = 25
const money = value => `Rs. ${Number(value).toLocaleString('en-PK')}`

const loaders = {
  School: async () => {
    const [invoices, payments] = await Promise.all([getInvoices(), getPayments()])
    return { invoices, payments }
  },
  Gym: getSessions,
  Barber: listVisits,
}

const invoiceColumns = [
  { label: 'Student', type: 'strong' },
  { label: 'Class' },
  { label: 'Invoice' },
  { label: 'Due date' },
  { label: 'Billed', type: 'money' },
  { label: 'Paid', type: 'money' },
  { label: 'Balance', type: 'money' },
  { label: 'Status', type: 'status' },
]
const paymentColumns = [
  { label: 'Student', type: 'strong' },
  { label: 'Invoice' },
  { label: 'Receipt' },
  { label: 'Received' },
  { label: 'Amount', type: 'money' },
  { label: 'Method' },
]
const visitColumns = staff => [
  { label: 'Student', type: 'strong' },
  { label: 'Date and time (PKT)' },
  { label: staff },
  { label: 'Notes' },
  { label: 'Status', type: 'status' },
]

function Cell({ type, value }) {
  if (type === 'money') return money(value)
  if (type === 'status') return <StatusText status={value} />
  if (type === 'strong') return <strong>{value}</strong>
  return value || '—'
}

function Figures({ items }) {
  return (
    <div className="ws-kpi-grid">
      {items.map(([name, value, note, tone]) => (
        <article className="ws-kpi-card" key={name}>
          <span className="ws-kpi-label">{name}</span>
          <strong className={`ws-kpi-value${tone ? ` ${tone}` : ''}`}>{value}</strong>
          {note && <p className="ws-kpi-meta">{note}</p>}
        </article>
      ))}
    </div>
  )
}

function Records({ title, fileName, columns, rows, filterName, children }) {
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)

  // Print every matching record, not only the ones shown so far.
  useEffect(() => {
    const showAll = () => flushSync(() => setLimit(Infinity))
    window.addEventListener('beforeprint', showAll)
    return () => window.removeEventListener('beforeprint', showAll)
  }, [])

  const tags = [...new Set(rows.map(r => r.tag))].sort()
  const selected = tags.includes(tag) ? tag : ''
  const term = query.trim().toLowerCase()
  const matches = rows.filter(r =>
    (!selected || r.tag === selected) && r.cells.join(' ').toLowerCase().includes(term))

  function download() {
    // The byte order mark lets Excel read Urdu names correctly.
    const url = URL.createObjectURL(new Blob(['\ufeff' + toCsv(columns, matches)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section className="g-panel">
      <div className="g-panel-head">
        <h2>{title} ({matches.length})</h2>
        <div className="report-controls">
          {children}
          <button type="button" className="g-button secondary" disabled={!matches.length} onClick={download}>
            <Icon name="download" size={16} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>
      {rows.length > 0 && (
        <div className="ws-toolbar report-controls">
          <div className="ws-search-field">
            <Icon name="search" size={17} />
            <input
              type="search"
              aria-label={`Search ${title.toLowerCase()}`}
              placeholder={`Search ${title.toLowerCase()}…`}
              value={query}
              onChange={e => { setQuery(e.target.value); setLimit(PAGE_SIZE) }}
            />
          </div>
          <select aria-label={filterName} value={selected} onChange={e => { setTag(e.target.value); setLimit(PAGE_SIZE) }}>
            <option value="">{filterName === 'Method' ? 'All methods' : 'All statuses'}</option>
            {tags.map(t => <option key={t} value={t}>{label(t)}</option>)}
          </select>
        </div>
      )}
      {matches.length === 0 ? (
        <EmptyState
          icon="reports"
          title={rows.length ? 'No matching records' : 'No records in this period'}
          description={rows.length ? 'Change your search or filter.' : 'Choose another period to see earlier records.'}
        />
      ) : (
        <div className="g-table-wrap">
          <table>
            <thead>
              <tr>{columns.map(c => <th key={c.label} className={c.type === 'money' ? 'report-number' : undefined}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {matches.slice(0, limit).map(row => (
                <tr key={row.id}>
                  {columns.map((c, i) => (
                    <td key={c.label} data-label={c.label} className={c.type === 'money' ? 'report-number' : undefined}>
                      <Cell type={c.type} value={row.cells[i]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {matches.length > limit && (
        <div className="report-more report-controls">
          <button type="button" className="g-button secondary" onClick={() => setLimit(limit + PAGE_SIZE)}>
            Show more ({matches.length - limit})
          </button>
        </div>
      )}
    </section>
  )
}

function SchoolReport({ data, range, suffix }) {
  const [view, setView] = useState('invoices')
  const report = schoolReport(data, range)
  const payments = view === 'payments'

  return (
    <>
      <Figures items={[
        ['Collected', money(report.collected), `${report.payments.length} payment${report.payments.length === 1 ? '' : 's'} received`],
        ['Billed', money(report.billed), `${report.invoices.length} invoice${report.invoices.length === 1 ? '' : 's'}`],
        ['Outstanding', money(report.outstanding), 'Still to be paid on these invoices'],
        ['Overdue invoices', report.overdue, 'Past the due date', report.overdue > 0 && 'danger'],
      ]} />

      <div className="report-columns">
        <section className="g-panel">
          <div className="g-panel-head"><h2>Fees by class</h2></div>
          {report.classes.length ? (
            <div className="g-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Class</th>
                    <th className="report-number">Invoices</th>
                    <th className="report-number">Billed</th>
                    <th className="report-number">Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {report.classes.map(row => (
                    <tr key={row.name}>
                      <td data-label="Class"><strong>{row.name}</strong></td>
                      <td data-label="Invoices" className="report-number">{row.invoices}</td>
                      <td data-label="Billed" className="report-number">{money(row.billed)}</td>
                      <td data-label="Outstanding" className="report-number">{money(row.billed - row.paid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="g-empty">No invoices in this period.</p>}
        </section>

        <section className="g-panel">
          <div className="g-panel-head"><h2>Collection, last 6 months</h2></div>
          <div className="g-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="report-number">Payments</th>
                  <th className="report-number">Collected</th>
                  <th className="report-number">Share</th>
                </tr>
              </thead>
              <tbody>
                {monthlyPayments(data.payments).map(row => (
                  <tr key={row.month}>
                    <td data-label="Month"><strong>{row.month}</strong></td>
                    <td data-label="Payments" className="report-number">{row.count}</td>
                    <td data-label="Collected" className="report-number">{money(row.amount)}</td>
                    <td data-label="Share" className="report-number">{row.share}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <Records
        key={view}
        title={payments ? 'Payments' : 'Invoices'}
        fileName={`school-${view}-${suffix}.csv`}
        columns={payments ? paymentColumns : invoiceColumns}
        rows={payments ? report.payments : report.invoices}
        filterName={payments ? 'Method' : 'Status'}
      >
        <select aria-label="Record type" value={view} onChange={e => setView(e.target.value)}>
          <option value="invoices">Invoices</option>
          <option value="payments">Payments</option>
        </select>
      </Records>
    </>
  )
}

function VisitReport({ data, range, suffix, gym }) {
  const report = visitReport(data, range)
  return (
    <>
      <Figures items={[
        [gym ? 'Training sessions' : 'Appointments', report.total],
        ['Completed', report.completed],
        ['Cancelled or no show', report.missed],
        ['Students', report.students],
      ]} />
      <Records
        title={gym ? 'Training sessions' : 'Appointments'}
        fileName={`${gym ? 'gym-sessions' : 'barber-appointments'}-${suffix}.csv`}
        columns={visitColumns(gym ? 'Trainer' : 'Barber')}
        rows={report.rows}
        filterName="Status"
      />
    </>
  )
}

function ReportSection({ section, period }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    loaders[section]()
      .then(result => { if (active) { setData(result); setError('') } })
      .catch(err => { if (active) setError(err.message || 'Unable to load this report.') })
    return () => { active = false }
  }, [section, version])

  if (error) return <ErrorState message={error} onRetry={() => { setError(''); setData(null); setVersion(v => v + 1) }} />
  if (!data) return <LoadingState message={`Loading ${section} report…`} />

  const range = periodRange(period)
  const suffix = periodText(range).toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return section === 'School'
    ? <SchoolReport key={period} data={data} range={range} suffix={suffix} />
    : <VisitReport key={period} data={data} range={range} suffix={suffix} gym={section === 'Gym'} />
}

export default function Reports({ initial, access }) {
  const [section, setSection] = useState(initial)
  const [period, setPeriod] = useState('month')
  const [version, setVersion] = useState(0)

  return (
    <div className="ws-section">
      <SectionHeader
        title="Workspace Reports"
        subtitle={`${section} report · ${periodText(periodRange(period))}`}
        tabs={[
          { id: 'School', label: 'School', icon: 'students' },
          { id: 'Gym', label: 'Gym', icon: 'gym' },
          { id: 'Barber', label: 'Barber', icon: 'scissors' },
        ].filter(tab => access[tab.id.toLowerCase()])}
        currentTab={section}
        onTabSelect={setSection}
        actions={
          <>
            <select className="report-period" aria-label="Report period" value={period} onChange={e => setPeriod(e.target.value)}>
              {PERIODS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
            <button type="button" className="g-button secondary" onClick={() => setVersion(v => v + 1)}>
              <Icon name="refresh" size={16} />
              <span>Refresh</span>
            </button>
            <button type="button" className="g-button secondary" onClick={() => window.print()}>
              <Icon name="print" size={16} />
              <span>Print</span>
            </button>
          </>
        }
      />
      <div>
        <ReportSection key={section + version} section={section} period={period} />
      </div>
    </div>
  )
}
