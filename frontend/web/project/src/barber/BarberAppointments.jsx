import { VisitActions } from './StudentVisits'
import { barberTabs as BARBER_TABS } from './tabs'
import { useState, useEffect, useCallback } from 'react'
import { useBarber, setClientsFromAPI, setServicesFromAPI, services as workspaceServices, visitLabel } from './barber-store'
import {
  useBookings,
  setBookingsFromAPI,
  dateKey,
  monthDays,
  timeSlots,
  timeLabel,
} from './barber-bookings-store'
import {
  getAppointments,
  createAppointment,
  updateAppointmentStatus,
  getClients,
  getServices,
  createCuttingService,
  getBarbers,
} from '../api/barber.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, StatusText } from '../components/WorkspaceUI'



// Booking dates are calendar dates in Pakistan, independent of the browser timezone.
function pakistanDate(now, nextOpen = false) {
  const local = new Date(now + 5 * 60 * 60 * 1000)
  const afterHours = local.getUTCHours() >= Number(timeSlots.at(-1).slice(0, 2))
  const day = local.getUTCDate() + (nextOpen && afterHours ? 1 : 0)
  return new Date(local.getUTCFullYear(), local.getUTCMonth(), day)
}

function slotOpen(date, slot, barberId, duration, bookings, now = Date.now()) {
  const start = Date.parse(date + 'T' + slot + ':00+05:00')
  if (!barberId || !Number.isFinite(start) || start <= now) return false
  const end = start + duration * 60000
  return !bookings.some(booking => {
    if (booking.barberId !== barberId || booking.date !== date) return false
    if (!['Confirmed', 'IN_PROGRESS'].includes(booking.status)) return false
    const otherStart = Date.parse(date + 'T' + booking.time + ':00+05:00')
    const otherEnd = otherStart + (booking.durationMinutes || 60) * 60000
    return start < otherEnd && end > otherStart
  })
}

export default function BarberAppointments() {
  const { clients } = useBarber()
  const bookings = useBookings()
  const [clientId, setClient] = useState('')
  const [clientQuery, setClientQuery] = useState('')
  const [services, setServices] = useState([])
  const [serviceId, setService] = useState('')
  const [now, setNow] = useState(Date.now)
  const [date, setDate] = useState(() => dateKey(pakistanDate(now, true)))
  const [month, setMonth] = useState(() => pakistanDate(now, true))

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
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
        const catalog = workspaceServices
        setServices(catalog)
        const cutting = catalog.find(item => item.name.trim().toLowerCase() === 'cutting')
        setService(current => {
          if (catalog.some(service => service.id === current)) return current
          return cutting?.id || ''
        })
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

  // Before a service is chosen, only check the start time. Then validate its full duration.
  const duration = services.find(item => item.id === serviceId)?.minutes || 1
  const available = timeSlots.filter(slot => slotOpen(date, slot, barber, duration, daily, now))
  const selectedTime = available.includes(time) ? time : ''

  function move(delta) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))
  }

  async function addCutting() {
    if (loading) return
    setLoading(true)
    setNotice('')
    try {
      const created = await createCuttingService()
      setService(created._id)
      await loadData()
      setIsError(false)
      setNotice('Cutting added.')
    } catch (error) {
      setIsError(true)
      setNotice(error.message || 'Could not add Cutting.')
    } finally {
      setLoading(false)
    }
  }

  async function handleBook() {
    if (
      loading ||
      fetching ||
      loadError ||
      !clientId ||
      !serviceId ||
      !selectedTime ||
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

      if (!slotOpen(date, time, barber, duration, daily)) {
        setTime('')
        setIsError(true)
        setNotice('That time is no longer available. Choose another slot.')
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

  async function changeStatus(id, next) {
    if (loading) return
    setLoading(true)
    try {
      await updateAppointmentStatus(id, next)
      setIsError(false)
      setNotice('Appointment updated.')
      await loadData()
    } catch (err) {
      setIsError(true)
      setNotice(err.message || 'Unable to update appointment.')
    } finally {
      setLoading(false)
    }
  }

  const canBook =
    Boolean(clientId) &&
    services.some(service => service.id === serviceId) &&
    Boolean(selectedTime) &&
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
                  onChange={e => setService(e.target.value)}
                >
                  <option value="">Choose service</option>
                  {services.map(s => (
                    <option value={s.id || s._id} key={s.id || s._id}>
                      {s.name} · Rs. {s.cents / 100} · {s.minutes} min
                    </option>
                  ))}
                </select>
              </label>
              {!services.some(item => item.name.trim().toLowerCase() === 'cutting') && (
                <div className="cutting-setup">
                  <button type="button" className="g-button" onClick={addCutting} disabled={loading}>
                    Add Cutting · Rs. 500 · 30 min
                  </button>
                </div>
              )}
            </section>

            <section className="g-panel">
              <div className="g-panel-head">
                <h2>Daily Overview</h2>
              </div>
              <div className="ba-statuses">
                {['Confirmed', 'IN_PROGRESS', 'Completed', 'NO_SHOW', 'Cancelled'].map(status => (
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
                <button type="button" onClick={() => { setMonth(pakistanDate(now)); setDate(dateKey(pakistanDate(now))); setTime('') }}>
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
                  className={selectedTime === slot ? 'selected' : ''}
                  disabled={loading || !available.includes(slot)}
                  aria-pressed={selectedTime === slot}
                  onClick={() => setTime(slot)}
                >
                  {timeLabel(slot)}
                </button>
              ))}
            </div>
            <p className="g-caption" style={{ marginBottom: 20 }}>
              {!barber ? 'Select a barber to see available times.'
                : !available.length ? 'No open times for this date. Choose another day.'
                : time && !selectedTime ? 'This time is unavailable. Choose another slot.'
                : !serviceId ? 'Choose a service before confirming your booking.'
                : selectedTime ? 'Selected time: ' + timeLabel(selectedTime)
                : 'Choose an available time.'}
              {' All times are in PKT.'}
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
                <VisitActions client status={b.status.toUpperCase()} busy={loading}
                  change={next => changeStatus(b._id || b.id, next)} />
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}
