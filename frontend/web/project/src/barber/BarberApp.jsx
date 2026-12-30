import StudentVisits from './StudentVisits'
import { getClients, createClient } from '../api/barber'
import { barberTabs as BARBER_TABS } from './tabs'
import { getStudents } from '../api/school.js'
import Alerts from '../dashboard/Alerts'
import BarberAppointments from './BarberAppointments'
import ClientProfile from './ClientProfile'
import ClientList from './ClientList'
import { useState, useEffect } from 'react'
import { useWorkspace } from '../workspace-store'
import Icon from '../components/Icon'
import { SectionHeader, EmptyState } from '../components/WorkspaceUI'
import './barber.css'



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

export default function BarberApp({ page }) {
  const workspace = useWorkspace()
  const feature = ['students', 'payments'].includes(page)
    ? 'appointments'
    : page === 'add-client' || page.startsWith('client/') ? 'clients' : page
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
  if (page === 'students') return <StudentVisits />
  if (page === 'appointments' || page === 'payments') return <BarberAppointments />
  if (page.startsWith('client/')) return <ClientProfile key={page} clientId={page.slice(7)} />

  const pageMeta = {
    clients: {
      title: 'Barber Management',
      subtitle: 'Manage client profiles and preferences separately from school appointments.',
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
  }
  const meta = pageMeta[page] || pageMeta.clients
  return (
    <div className="ws-section barber">
      <SectionHeader title={meta.title} subtitle={meta.subtitle} tabs={BARBER_TABS}
        currentTab={meta.tab} actions={meta.actions} />
      {page === 'add-client' ? <ClientForm /> : <ClientList />}
    </div>
  )
}
