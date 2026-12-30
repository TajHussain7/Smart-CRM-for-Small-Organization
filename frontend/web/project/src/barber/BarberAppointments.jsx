import { useState, useEffect, useCallback } from 'react'
import { useBarber, setClientsFromAPI, setServicesFromAPI, services, visitLabel } from './barber-store'
import {
  useBookings,
  setBookingsFromAPI,
  dateKey,
  monthDays,
  timeSlots,
  timeLabel,
  slotAvailable,
  cancelBooking,
} from './barber-bookings-store'
import {
  getAppointments,
  createAppointment,
  updateAppointmentStatus,
  getClients,
  getServices,
  getBarbers,
} from '../api/barber.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, StatusText } from '../components/WorkspaceUI'

const BARBER_TABS = [
  { id: '#barber-clients', href: '#barber-clients', label: 'Clients', icon: 'people' },
  { id: '#barber-appointments', href: '#barber-appointments', label: 'Appointments', icon: 'calendar' },
  { id: '#barber-payments', href: '#barber-payments', label: 'Record Service', icon: 'wallet' },
  { id: '#barber-reports', href: '#barber-reports', label: 'Reports', icon: 'reports' },
]

export default function BarberAppointments() {
  const { clients } = useBarber()
  const bookings = useBookings()
  const [clientId, setClient] = useState('')
  const [clientQuery, setClientQuery] = useState('')
  const [serviceId, setService] = useState('')
  const [date, setDate] = useState(dateKey())
  const [month, setMonth] = useState(new Date())
  const [time, setTime] = useState('')
  const [notice, setNotice] = useState('')
  const [isError, setIsError] = useState(false)
  const [loading, setLoading] = useState(false)
  const [barbers, setBarbers] = useState([])
  const [barber, setBarber] = useState('')
  const [fetching, setFetching] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadData = useCallback(() => {
    return Promise.all([getClients(), getServices(), getAppointments(), getBarbers()])
      .then(([clientRes, serviceRes, apptRes, users]) => {
        const cList = Array.isArray(clientRes) ? clientRes : clientRes?.data || []
        const sList = Array.isArray(serviceRes) ? serviceRes : serviceRes?.data || []
        const aList = Array.isArray(apptRes) ? apptRes : apptRes?.data || []
        const uList = Array.isArray(users) ? users : users?.data || []

        setClientsFromAPI(cList)
        setServicesFromAPI(sList)
        setService(current => (services.some(service => service.id === current) ? current : ''))
        setBookingsFromAPI(aList)
        setLoadError('')
        const staff = uList.filter(user => ['ADMIN', 'STAFF'].includes(user.role))
        setBarbers(staff)
        setBarber(current =>
          staff.some(user => (user._id || user.id) === current) ? current : staff[0]?._id || staff[0]?.id || ''
        )
      })
      .catch(err => {
        setLoadError(err.message || 'Failed to load appointment data.')
      })
      .finally(() => {
        setFetching(false)
      })
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredClients = clients.filter(c => {
    const q = clientQuery.trim().toLowerCase()
    if (!q) return true
    return `${c.name || ''} ${c.phone || ''} ${c.email || ''}`.toLowerCase().includes(q)
  })

  const daily = bookings.filter(b => b.date === date)

  function move(delta) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))
  }

  async function handleBook() {
    if (
      loading ||
      fetching ||
      loadError ||
      !clientId ||
      !serviceId ||
      !time ||
      !barbers.some(user => (user._id || user.id) === barber)
    ) {
      return
    }
    setNotice('')
    setIsError(false)
    setLoading(true)

    try {
      const selectedClient = clients.find(c => c.id === clientId || c._id === clientId)
      const selectedService = services.find(s => s.id === serviceId || s._id === serviceId)

      if (!selectedService || !/^[a-f0-9]{24}$/i.test(selectedService._id || '')) {
        setIsError(true)
        setNotice('Select an available service from the list.')
        return
      }

      await createAppointment({
        clientId: selectedClient?._id || selectedClient?.id || clientId,
        serviceId: selectedService._id,
        barberId: barber,
        date,
        time,
      })

      setNotice('Appointment booked and confirmed.')
      setTime('')
      await loadData()
    } catch (err) {
      setIsError(true)
      setNotice(err.message || 'Failed to book appointment.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCancel(id) {
    try {
      await updateAppointmentStatus(id, 'CANCELLED')
      cancelBooking(id)
      setIsError(false)
      setNotice('Appointment cancelled.')
      await loadData()
    } catch (err) {
      setIsError(true)
      setNotice(err.message || 'Failed to cancel appointment.')
    }
  }

  const canBook =
    Boolean(clientId) &&
    services.some(service => service.id === serviceId) &&
    Boolean(time) &&
    Boolean(barber) &&
    !loading &&
    !fetching &&
    !loadError

  return (
    <div className="ws-section barber">
      <SectionHeader
        title="Barber Appointments"
        subtitle="Select a date, choose an open time slot, and confirm client bookings."
        tabs={BARBER_TABS}
        currentTab="#barber-appointments"
        actions={
          <>
            <button
              type="button"
              className="g-button secondary"
              disabled={fetching}
              onClick={() => { setFetching(true); loadData() }}
            >
              <Icon name="refresh" size={16} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="g-button"
              disabled={!canBook}
              onClick={handleBook}
            >
              <Icon name="check" size={16} />
              <span>{loading ? 'Booking…' : 'Confirm Appointment'}</span>
            </button>
          </>
        }
      />

      {notice && (
        <p role={isError ? 'alert' : 'status'} className={`msg-banner ${isError ? 'msg-error' : 'msg-success'}`}>
          {notice}
        </p>
      )}

      {fetching ? (
        <LoadingState message="Loading appointments and calendar…" />
      ) : loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => { setFetching(true); loadData() }}
        />
      ) : (
        <div className="ba-layout">
          <div>
            <section className="g-panel">
              <h2>Booking Details</h2>
              <label>
                <span>Search Client</span>
                <input
                  type="search"
                  placeholder="Filter by client name, phone, or email…"
                  value={clientQuery}
                  onChange={e => setClientQuery(e.target.value)}
                />
              </label>
              <label>
                <span>Client Name<span className="required-mark" aria-hidden="true">*</span></span>
                <select required value={clientId} onChange={e => setClient(e.target.value)}>
                  <option value="">
                    {filteredClients.length ? `Select client (${filteredClients.length} matching)` : 'No matching clients'}
                  </option>
                  {filteredClients.map(c => (
                    <option value={c.id || c._id} key={c.id || c._id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Assigned Barber<span className="required-mark" aria-hidden="true">*</span></span>
                <select
                  name="barberId"
                  value={barber}
                  onChange={e => { setBarber(e.target.value); setTime('') }}
                >
                  <option value="" disabled>Select barber</option>
                  {barbers.map(user => (
                    <option key={user._id || user.id} value={user._id || user.id}>{user.name}</option>
                  ))}
                </select>
                {!barbers.length && <p className="g-caption">No workspace staff available for booking.</p>}
              </label>
              <label>
                <span>Service Type<span className="required-mark" aria-hidden="true">*</span></span>
                <select
                  required
                  disabled={!services.length}
                  value={serviceId}
                  onChange={e => { setService(e.target.value); setTime('') }}
                >
                  <option value="">Choose service</option>
                  {services.map(s => (
                    <option value={s.id || s._id} key={s.id || s._id}>
                      {s.name} · {s.minutes} min
                    </option>
                  ))}
                </select>
                {!services.length && <p className="g-caption">No services available in this workspace yet.</p>}
              </label>
            </section>

            <section className="g-panel">
              <div className="g-panel-head">
                <h2>Daily Overview</h2>
              </div>
              <div className="ba-statuses">
                {['Confirmed', 'Completed', 'Cancelled'].map(status => (
                  <span className={`ba-status ${status.toLowerCase()}`} key={status}>
                    {daily.filter(b => b.status === status).length} {status}
                  </span>
                ))}
              </div>
            </section>
          </div>

          <section className="g-panel">
            <div className="g-panel-head">
              <div>
                <h2>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
                <p className="g-caption">Select a date to view or book time slots</p>
              </div>
              <div className="ba-controls">
                <button type="button" aria-label="Previous month" onClick={() => move(-1)}>
                  <Icon name="chevronLeft" size={16} />
                </button>
                <button type="button" onClick={() => { setMonth(new Date()); setDate(dateKey()); setTime('') }}>
                  Today
                </button>
                <button type="button" aria-label="Next month" onClick={() => move(1)}>
                  <Icon name="chevronRight" size={16} />
                </button>
              </div>
            </div>

            <div className="ba-calendar">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <strong key={d}>{d}</strong>
              ))}
              {monthDays(month).map(day => {
                const key = dateKey(day)
                const items = bookings.filter(b => b.date === key && b.status !== 'Cancelled')
                return (
                  <button
                    type="button"
                    key={key}
                    className={`${key === date ? 'selected' : ''}${day.getMonth() !== month.getMonth() ? ' outside' : ''}`}
                    aria-label={`${visitLabel(key)}, ${items.length} appointments`}
                    aria-pressed={key === date}
                    onClick={() => { setDate(key); setTime('') }}
                  >
                    <span>{day.getDate()}</span>
                    {items.slice(0, 2).map(b => (
                      <small className={`ba-status ${b.status.replaceAll(' ', '').toLowerCase()}`} key={b.id}>
                        {timeLabel(b.time)} {b.clientName || 'Client'}
                      </small>
                    ))}
                    {items.length > 2 && <small>+{items.length - 2} more</small>}
                  </button>
                )
              })}
            </div>

            <h3>Available Slots · {visitLabel(date)}</h3>
            <div className="ba-slots">
              {timeSlots.map(slot => (
                <button
                  type="button"
                  key={slot}
                  className={time === slot ? 'selected' : ''}
                  disabled={!slotAvailable(date, slot, serviceId)}
                  aria-pressed={time === slot}
                  onClick={() => setTime(slot)}
                >
                  {timeLabel(slot)}
                </button>
              ))}
            </div>
            <p className="g-caption" style={{ marginBottom: 20 }}>
              {!serviceId ? 'Choose a service to inspect available times.' : 'Times are in Pakistan Standard Time (PKT).'}
            </p>

            <h3>Appointments on {visitLabel(date)}</h3>
            {!daily.length && <p className="g-empty">No appointments scheduled for this day.</p>}
            {daily.map(b => (
              <div className="b-service" key={b.id || b._id}>
                <span>
                  <strong>{b.clientName || clients.find(c => c.id === b.clientId || c._id === b.clientId)?.name || 'Client'}</strong>
                  <small>{timeLabel(b.time)} · {b.serviceName || services.find(s => s.id === b.serviceId || s._id === b.serviceId)?.name || 'Service'}</small>
                </span>
                <StatusText status={b.status} />
                {b.status !== 'Cancelled' && (
                  <button type="button" className="ws-text-btn danger" onClick={() => handleCancel(b._id || b.id)}>
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}
