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

  const todayRevenue = report?.todayRevenue || 0
  const todayTransactions = report?.todayTransactions || 0
  const avgTicket = todayTransactions ? Math.round(todayRevenue / todayTransactions) : 0
  const trend = report?.sevenDayRevenueTrend || []
  const topServices = report?.topServices || []
  const totalClients = report?.totalClients || 0
  const loyaltyCount = report?.loyaltyMembersCount || 0

  const maxRevenue = Math.max(...trend.map(t => t.revenue), 1)

  function exportCsv() {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Metric,Value\n' +
      `Today Revenue,Rs. ${todayRevenue}\n` +
      `Today Appointments,${todayTransactions}\n` +
      `Total Clients,${totalClients}\n` +
      `Loyalty Clients,${loyaltyCount}\n\n` +
      'Date,Daily Revenue (PKR),Transactions\n' +
      trend.map(t => `${t.date},${t.revenue},${t.transactions}`).join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `barber_report_${new Date().toISOString().split('T')[0]}.csv`)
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
            <span className="ws-kpi-label">Today&apos;s Revenue</span>
            <Icon name="wallet" size={18} />
          </div>
          <strong className="ws-kpi-value">Rs. {todayRevenue.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Appointments Today</span>
            <Icon name="calendar" size={18} />
          </div>
          <strong className="ws-kpi-value">{todayTransactions}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Avg Ticket Value</span>
            <Icon name="chart" size={18} />
          </div>
          <strong className="ws-kpi-value">Rs. {avgTicket.toLocaleString()}</strong>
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
            <h2>Revenue Trend</h2>
            <span className="g-caption">Last 7 days (PKR)</span>
          </div>
          {trend.length > 0 ? (
            <div className="br-bars" role="img" aria-label="7 day revenue trend">
              {trend.map((item, i) => (
                <div key={item.date || i}>
                  <span
                    style={{ height: `${Math.max(6, (item.revenue / maxRevenue) * 100)}%` }}
                    title={`${item.date}: Rs. ${item.revenue}`}
                  />
                  <small>{item.date.slice(5)}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="g-empty">No payments recorded in the last 7 days.</p>
          )}
        </section>

        <section className="g-panel">
          <div className="g-panel-head">
            <h2>Popular Services</h2>
          </div>
          {topServices.length > 0 ? (
            topServices.map(item => (
              <div className="g-growth" key={item.name}>
                <div>
                  <span>{item.name} (Rs. {((item.priceInPaisas || 0) / 100).toLocaleString()})</span>
                  <strong>{item.bookingsCount || 0} Bookings</strong>
                </div>
                <div className="g-track">
                  <span
                    style={{
                      width: `${Math.min(100, (item.bookingsCount || 0) * 10)}%`,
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

  if (embedded) return body

  return (
    <div className="ws-section barber">
      <SectionHeader
        title="Barber Reports"
        subtitle="Track daily revenue, client volume, and top-performing services."
        tabs={BARBER_TABS}
        currentTab="#barber-reports"
        actions={headerActions}
      />
      {body}
    </div>
  )
}
