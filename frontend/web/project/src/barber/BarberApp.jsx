import { getStudents } from '../api/school.js'
import Alerts from '../dashboard/Alerts'
import BarberAppointments from './BarberAppointments'
import ClientProfile from './ClientProfile'
import ClientList from './ClientList'
import { useState, useEffect } from 'react'
import { useWorkspace } from '../workspace-store'
import Icon from '../components/Icon'
import { SectionHeader, EmptyState } from '../components/WorkspaceUI'
import {
  services,
  useBarber,
  setClientsFromAPI,
  setServicesFromAPI,
  totals,
  money,
} from './barber-store'
import {
  getBarberDashboard,
  getClients,
  getServices,
  createClient,
  recordPayment,
} from '../api/barber.js'
import './barber.css'

const BARBER_TABS = [
  { id: '#barber-clients', href: '#barber-clients', label: 'Clients', icon: 'people' },
  { id: '#barber-appointments', href: '#barber-appointments', label: 'Appointments', icon: 'calendar' },
  { id: '#barber-payments', href: '#barber-payments', label: 'Record Service', icon: 'wallet' },
]

function ClientForm() {
  const [notice, setNotice] = useState(null)
  const [loading, setLoading] = useState(false)

  const [students, setStudents] = useState(null)
  const [studentId, setStudentId] = useState('')
  const [search, setSearch] = useState('')
  const [clients, setClients] = useState([])

  useEffect(() => {
    let active = true
    Promise.all([getStudents(), getClients()]).then(([result, existing]) => {
      if (!active) return
      setClients(Array.isArray(existing) ? existing : existing?.data || [])
      setStudents(Array.isArray(result) ? result : result?.data || [])
    }).catch(error => {
      if (active) setNotice({ tone: 'error', text: error.message || 'Could not load students.' })
    })
    return () => { active = false }
  }, [])

  const matches = (students || []).filter(student =>
    `${student.name} ${student.studentId}`.toLowerCase().includes(search.trim().toLowerCase())
  )
  const selected = matches.find(student => student._id === studentId)
  const duplicate = selected && clients.some(client =>
    client.phone === selected.guardianPhone ||
    (selected.guardianEmail && client.email?.toLowerCase() === selected.guardianEmail.toLowerCase())
  )

  async function submit(event) {
    event.preventDefault()
    if (!selected || duplicate || loading) return
    setNotice(null)
    setLoading(true)
    const data = new FormData(event.currentTarget)
    const loyaltyMember = data.get('loyalty') === 'on'
    const notes = data.get('notes')?.trim()

    try {
      await createClient({
        name: selected.name,
        phone: selected.guardianPhone,
        email: selected.guardianEmail || undefined,
        loyaltyMember,
        style: 'Cutting',
        preferences: ['Cutting'],
        notes: notes || undefined,
      })
      window.location.assign('#barber-clients')
    } catch (err) {
      setLoading(false)
      setNotice({
        tone: 'error',
        text: err.message || 'Unable to save this client profile.',
      })
    }
  }

  return (
    <form className="b-form" onSubmit={submit}>
      <div>
        <section className="g-panel">
          <h2>Registered student</h2>
          <label>
            Search by name or student ID
            <input type="search" value={search} onChange={event => {
              setSearch(event.target.value)
              setStudentId('')
              setNotice(null)
            }} />
          </label>
          <label>
            <span>Student<span className="required-mark" aria-hidden="true">*</span></span>
            <select required disabled={!students} value={studentId} onChange={event => {
              setStudentId(event.target.value)
              setNotice(null)
            }}>
              <option value="">{students ? 'Select student' : 'Loading students…'}</option>
              {matches.map(student => (
                <option key={student._id} value={student._id}>
                  {student.name} · {student.studentId} · {student.grade} {student.section}
                </option>
              ))}
            </select>
          </label>
          {students && !matches.length && <p role="status">No matching students. <a href="#school-admission">Add a student</a></p>}
          {selected && <p className="g-caption">Guardian contact: {selected.guardianPhone} {selected.guardianEmail}</p>}
          {duplicate && <p role="alert">This guardian phone or email is already in use. Each barber client needs unique contact details.</p>}
        </section>
        <section className="g-panel">
          <h2>Service preference</h2>
          <p>Cutting</p>
          <label className="b-check">
            <input name="loyalty" type="checkbox" defaultChecked />
            Enroll in Loyalty Program
          </label>
        </section>
      </div>
      <div>
        <section className="g-panel">
          <h2>Style Notes</h2>
          <label>
            Preferences &amp; Instructions
            <textarea name="notes" rows={7} placeholder="Cut preferences, skin sensitivity, parting style…" />
          </label>
        </section>
        <div className="g-form-footer" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
          <a className="g-button secondary" href="#barber-clients">Cancel</a>
          <button className="g-button" type="submit" disabled={loading || !selected || duplicate}>
            {loading ? 'Saving Client…' : 'Save Client Profile'}
          </button>
        </div>
        {notice && (
          <p role={notice.tone === 'error' ? 'alert' : 'status'} className={`msg-banner msg-${notice.tone}`}>
            {notice.text}
          </p>
        )}
      </div>
    </form>
  )
}

function Payment() {
  const { clients } = useBarber()
  const [search, setSearch] = useState('')
  const [clientId, setClient] = useState('')
  const [selected, setSelected] = useState([])
  const [redeem, setRedeem] = useState(false)
  const [method, setMethod] = useState('CASH')
  const [notice, setNotice] = useState('')
  const [isError, setIsError] = useState(false)
  const [done, setDone] = useState(false)
  const [receiptAmount, setReceiptAmount] = useState(null)
  const [loading, setLoading] = useState(false)

  const client = clients.find(c => c.id === clientId || c._id === clientId)
  const amount = done && receiptAmount ? receiptAmount : totals(selected, client, redeem)

  async function handleRecordPayment() {
    if (!clientId || !selected.length) return
    setNotice('')
    setIsError(false)
    setLoading(true)

    try {
      await recordPayment({
        clientId: client?._id || client?.id || clientId,
        amount: amount.total ? Math.round(amount.total / 100) : 1000,
        method: method === 'Cash' || method === 'CASH' ? 'CASH' : method === 'Card' ? 'CARD' : method,
      })
      setReceiptAmount(amount)
      setDone(true)
      setNotice('Payment recorded successfully.')
    } catch (err) {
      setIsError(true)
      setNotice(err.message || 'Payment recording failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="b-form">
      <div>
        <section className="g-panel">
          <h2>Client Selection</h2>
          <div className="ws-search-field" style={{ marginTop: 12 }}>
            <Icon name="search" size={17} />
            <input
              type="search"
              aria-label="Search clients"
              placeholder="Search by name or phone…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="b-client-list">
            {clients
              .filter(c => `${c.name} ${c.phone}`.toLowerCase().includes(search.toLowerCase()))
              .map(c => (
                <button
                  type="button"
                  key={c.id || c._id}
                  className={(c.id === clientId || c._id === clientId) ? 'selected' : ''}
                  disabled={done}
                  onClick={() => { setClient(c.id || c._id); setRedeem(false) }}
                >
                  <span className="g-avatar">{c.name.split(' ').slice(0, 2).map(n => n[0]).join('')}</span>
                  <span>
                    <strong>{c.name}</strong>
                    <small>{c.phone}</small>
                  </span>
                  {(c.id === clientId || c._id === clientId) && <Icon name="check" size={16} />}
                </button>
              ))}
            {!clients.length && <p className="g-empty">No barber clients found.</p>}
          </div>
        </section>

        <section className="g-panel">
          <h2>Services Rendered</h2>
          <p className="g-caption">Select services included in this ticket.</p>
          {services.map(s => (
            <label className="b-service" key={s.id}>
              <input
                type="checkbox"
                disabled={done}
                checked={selected.includes(s.id)}
                onChange={e =>
                  setSelected(old => (e.target.checked ? [...old, s.id] : old.filter(id => id !== s.id)))
                }
              />
              <span>
                <strong>{s.name}</strong>
                <small>{s.minutes} mins</small>
              </span>
              <strong>{money(s.cents)}</strong>
            </label>
          ))}
          {!services.length && <p className="g-empty">No services configured yet.</p>}
        </section>
      </div>

      <div>
        <section className="g-panel">
          <h2>Loyalty Program</h2>
          <div className="b-loyalty" style={{ marginTop: 14 }}>
            <div>Current Balance<strong>{client?.points || 0} pts</strong></div>
            <div>Earning Today<strong>+{amount.earned} pts</strong></div>
          </div>
          <label className="b-check">
            <input
              type="checkbox"
              disabled={done || !client?.loyalty || client.points < 500}
              checked={redeem}
              onChange={e => setRedeem(e.target.checked)}
            />
            Redeem 500 points for Rs. 500 discount
          </label>
        </section>

        <section className="g-panel">
          <h2>Payment Method</h2>
          <div className="b-methods" style={{ marginTop: 14 }}>
            {['CASH', 'CARD', 'JAZZCASH', 'EASYPAISA'].map(value => (
              <button
                type="button"
                key={value}
                disabled={done}
                className={method === value ? 'selected' : ''}
                aria-pressed={method === value}
                onClick={() => setMethod(value)}
              >
                {value}
              </button>
            ))}
          </div>
          <dl>
            {[
              ['Subtotal', amount.subtotal],
              ['Tax (8%)', amount.tax],
              ['Loyalty Discount', -amount.discount],
              ['Total Amount', amount.total],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{money(value)}</dd>
              </div>
            ))}
          </dl>

          <button
            type="button"
            className="g-button"
            style={{ width: '100%' }}
            disabled={done || !selected.length || !clientId || loading}
            onClick={handleRecordPayment}
          >
            {done ? 'Payment Recorded' : loading ? 'Recording…' : 'Record Payment'}
          </button>

          {notice && (
            <p role={isError ? 'alert' : 'status'} className={`msg-banner ${isError ? 'msg-error' : 'msg-success'}`}>
              {notice}
            </p>
          )}
          {done && (
            <button
              type="button"
              className="g-button secondary"
              style={{ width: '100%', marginTop: 10 }}
              onClick={() => {
                setDone(false)
                setSelected([])
                setRedeem(false)
                setNotice('')
              }}
            >
              New Service
            </button>
          )}
        </section>
      </div>
    </div>
  )
}

export default function BarberApp({ page }) {
  const workspace = useWorkspace()
  const [dashboard, setDashboard] = useState(null)

  useEffect(() => {
    let mounted = true
    if (!['dashboard', 'clients', 'add-client', 'payments'].includes(page)) return
    Promise.allSettled([page === 'dashboard' ? getBarberDashboard() : null, page === 'payments' ? getClients() : null, getServices()])
      .then(([dashResult, clientsResult, servicesResult]) => {
        if (!mounted) return
        if (dashResult.status === 'fulfilled') setDashboard(dashResult.value)
        if (clientsResult.status === 'fulfilled' && clientsResult.value) {
          const clientsRes = clientsResult.value
          setClientsFromAPI(Array.isArray(clientsRes) ? clientsRes : clientsRes?.data || [])
        }
        if (servicesResult.status === 'fulfilled') {
          const servicesRes = servicesResult.value
          setServicesFromAPI(Array.isArray(servicesRes) ? servicesRes : servicesRes?.data || [])
        }
      })
    return () => { mounted = false }
  }, [page])

  const feature = page === 'add-client' || page.startsWith('client/') ? 'clients' : page

  if (!workspace.barber || (page !== 'dashboard' && page !== 'alerts' && !workspace.barberFeatures.includes(feature))) {
    return (
      <div className="ws-section">
        <SectionHeader title="Barber Management" />
        <EmptyState
          icon="scissors"
          title="Feature not enabled"
          description="Enable this Barber feature in workspace configuration to access it."
          action={<a className="g-button" href="#school-dashboard">Back to Overview</a>}
        />
      </div>
    )
  }

  if (page === 'alerts') return <Alerts module="barber" />
  if (page === 'appointments') return <BarberAppointments />
  if (page.startsWith('client/')) return <ClientProfile key={page} clientId={page.slice(7)} />

  const pageMeta = {
    clients: {
      title: 'Barber Management',
      subtitle: 'Manage barber clients, loyalty points, appointments, and service payments.',
      tab: '#barber-clients',
      actions: (
        <>
          <a href="#barber-appointments" className="g-button secondary">
            <Icon name="calendar" size={16} />
            <span>Book Appointment</span>
          </a>
          <a href="#barber-add-client" className="g-button">
            <Icon name="plus" size={16} />
            <span>Add Client</span>
          </a>
        </>
      ),
    },
    'add-client': {
      title: 'Add Barber Client',
      subtitle: 'Choose a registered student to create a cutting profile.',
      tab: '#barber-clients',
      actions: (
        <a href="#barber-clients" className="g-button secondary">
          <Icon name="back" size={16} />
          <span>Back to Clients</span>
        </a>
      ),
    },
    payments: {
      title: 'Record Service & Payment',
      subtitle: 'Log services rendered, loyalty redemptions, and incoming payment.',
      tab: '#barber-payments',
      actions: (
        <a href="#barber-clients" className="g-button secondary">
          <Icon name="back" size={16} />
          <span>Back to Clients</span>
        </a>
      ),
    },
    dashboard: {
      title: 'Barber Management',
      subtitle: 'Daily appointments, completed appointments, and available services.',
      tab: '#barber-clients',
      actions: (
        <>
          <a href="#barber-appointments" className="g-button secondary">
            <Icon name="calendar" size={16} />
            <span>Book Appointment</span>
          </a>
          <a href="#barber-add-client" className="g-button">
            <Icon name="plus" size={16} />
            <span>Add Client</span>
          </a>
        </>
      ),
    },
  }

  const meta = pageMeta[page] || pageMeta.dashboard
  const todayAppts = dashboard?.appointments ?? '—'
  const cancelled = dashboard?.cancelled ?? '—'
  const todayCompleted = dashboard?.completed ?? '—'

  return (
    <div className="ws-section barber">
      <SectionHeader
        title={meta.title}
        subtitle={meta.subtitle}
        tabs={BARBER_TABS}
        currentTab={meta.tab}
        actions={meta.actions}
      />

      {page === 'add-client' ? (
        <ClientForm />
      ) : page === 'payments' ? (
        <Payment />
      ) : page === 'clients' ? (
        <ClientList />
      ) : (
        <>
          <div className="ws-kpi-grid cols-3">
            <article className="ws-kpi-card">
              <div className="ws-kpi-top">
                <span className="ws-kpi-label">Appointments Today</span>
                <Icon name="calendar" size={18} />
              </div>
              <strong className="ws-kpi-value">{todayAppts}</strong>
            </article>
            <article className="ws-kpi-card">
              <div className="ws-kpi-top">
                <span className="ws-kpi-label">Cancelled Today</span>
                <Icon name="wallet" size={18} />
              </div>
              <strong className="ws-kpi-value">{cancelled}</strong>
            </article>
            <article className="ws-kpi-card">
              <div className="ws-kpi-top">
                <span className="ws-kpi-label">Completed Appointments</span>
                <Icon name="checkCircle" size={18} />
              </div>
              <strong className="ws-kpi-value">{todayCompleted}</strong>
            </article>
          </div>

          <section className="g-panel">
            <div className="g-panel-head">
              <h2>Available Services</h2>
            </div>
            {services.length > 0 ? (
              services.map(s => (
                <div className="b-service" key={s.id}>
                  <span className="b-scissors"><Icon name="scissors" size={18} /></span>
                  <span>
                    <strong>{s.name}</strong>
                    <small>{s.minutes} min · {money(s.cents)}</small>
                  </span>
                  <span>
                    <strong>{s.bookings} Bookings</strong>
                    <small>{s.bookings >= 30 ? 'High Demand' : 'Standard'}</small>
                  </span>
                </div>
              ))
            ) : (
              <p className="g-empty">No barber services configured yet.</p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
