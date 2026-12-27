import { useState, useEffect } from 'react'
import { getBarberReports } from '../api/barber.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState } from '../components/WorkspaceUI'

const BARBER_TABS = [
  { id: '#barber-clients', href: '#barber-clients', label: 'Clients', icon: 'people' },
  { id: '#barber-appointments', href: '#barber-appointments', label: 'Appointments', icon: 'calendar' },
  { id: '#barber-payments', href: '#barber-payments', label: 'Record Service', icon: 'wallet' },
  { id: '#barber-reports', href: '#barber-reports', label: 'Reports', icon: 'reports' },
]

export default function BarberReports({ embedded = false }) {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let mounted = true
    getBarberReports()
      .then(res => {
        if (!mounted) return
        setReport(res)
        setError('')
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Unable to load barber reports.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [reload])

  const trend = report?.trend || []
  const today = trend.at(-1)
  const topServices = report?.topServices || []
  const totalClients = report?.totalClients || 0
  const loyaltyCount = report?.loyaltyMembersCount || 0

  const maxBookings = Math.max(...trend.map(t => t.appointments), 1)

  function exportCsv() {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Metric,Value\n' +
      `Completed Today,${today.completed}\n` +
      `Cancelled Today,${today.cancelled}\n` +
      `Today Appointments,${today.appointments}\n` +
      `Total Clients,${totalClients}\n` +
      `Loyalty Clients,${loyaltyCount}\n\n` +
      'Date,Non-cancelled appointments,Completed,Cancelled\n' +
      trend.map(t => `${t.date},${t.appointments},${t.completed},${t.cancelled}`).join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `barber_report_${today.date}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const headerActions = (
    <>
      <button type="button" className="g-button secondary" onClick={() => window.print()}>
        <Icon name="print" size={16} />
        <span>Print / PDF</span>
      </button>
      <button type="button" className="g-button" disabled={!report} onClick={exportCsv}>
        <Icon name="download" size={16} />
        <span>Export CSV</span>
      </button>
    </>
  )

  const body = loading ? (
    <LoadingState message="Loading barber reports…" />
  ) : error ? (
    <ErrorState
      message={error}
      onRetry={() => { setError(''); setLoading(true); setReload(v => v + 1) }}
    />
  ) : (
    <>
      <div className="ws-kpi-grid">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Completed Today</span>
            <Icon name="checkCircle" size={18} />
          </div>
          <strong className="ws-kpi-value">{today.completed.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Appointments Today</span>
            <Icon name="calendar" size={18} />
          </div>
          <strong className="ws-kpi-value">{today.appointments}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Cancelled Today</span>
            <Icon name="chart" size={18} />
          </div>
          <strong className="ws-kpi-value">{today.cancelled.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Total Clients</span>
            <Icon name="people" size={18} />
          </div>
          <strong className="ws-kpi-value">{totalClients}</strong>
          <p className="ws-kpi-meta">{loyaltyCount} loyalty enrolled</p>
        </article>
      </div>

      <div className="b-form">
        <section className="g-panel">
          <div className="g-panel-head">
            <div>
              <h2>Appointment Trend</h2>
              <p className="g-caption">Last 7 days · Excludes cancellations</p>
            </div>
          </div>
          {trend.some(day => day.appointments > 0) ? (
            <div className="br-bars" role="img" aria-label="7 day appointment trend">
              {trend.map((item, i) => (
                <div key={item.date || i}>
                  <span
                    style={{ height: `${(item.appointments / maxBookings) * 100}%` }}
                    title={`${item.date}: ${item.appointments} appointments`}
                  />
                  <small>{item.date.slice(5)}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="g-empty">No active or completed bookings in the last 7 days.</p>
          )}
        </section>

        <section className="g-panel">
          <div className="g-panel-head">
            <div>
              <h2>Popular Services</h2>
              <p className="g-caption">All time</p>
            </div>
          </div>
          {topServices.length > 0 ? (
            topServices.map(item => (
              <div className="g-growth" key={item._id}>
                <div>
                  <span>{item.name} (Rs. {((item.priceInPaisas || 0) / 100).toLocaleString()})</span>
                  <strong>{item.bookingsCount || 0} Bookings</strong>
                </div>
                <div className="g-track">
                  <span
                    style={{
                      width: `${item.bookingsCount / topServices[0].bookingsCount * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="g-empty">No service booking data yet.</p>
          )}
        </section>
      </div>
    </>
  )

  if (embedded) return <>{body}{report && <div className="br-export"><button className="g-button" onClick={exportCsv}>Export CSV</button></div>}</>

  return (
    <div className="ws-section barber">
      <SectionHeader
        title="Barber Reports"
        subtitle="Track daily appointments, client volume, and top-performing services."
        tabs={BARBER_TABS}
        currentTab="#barber-reports"
        actions={headerActions}
      />
      {body}
    </div>
  )
}
