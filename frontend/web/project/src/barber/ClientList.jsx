import { useState, useEffect, useCallback } from 'react'
import { useBarber, setClientsFromAPI, services, clientStyle, filterClients } from './barber-store'
import { getClients } from '../api/barber.js'
import Icon from '../components/Icon'
import { LoadingState, ErrorState, EmptyState } from '../components/WorkspaceUI'

export default function ClientList() {
  const { clients } = useBarber()
  const [query, setQuery] = useState('')
  const [service, setService] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadClients = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getClients()
      const list = Array.isArray(res) ? res : res?.data || []
      setClientsFromAPI(list)
    } catch (err) {
      setError(err.message || 'Unable to load barber clients.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    getClients()
      .then(res => {
        if (!mounted) return
        const list = Array.isArray(res) ? res : res?.data || []
        setClientsFromAPI(list)
        setError('')
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Unable to load barber clients.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [])

  const visible = filterClients(clients, query, service)

  return (
    <section className="g-panel">
      <div className="ws-toolbar">
        <div className="ws-search-field">
          <Icon name="search" size={17} />
          <input
            type="search"
            aria-label="Search clients by name or phone"
            placeholder="Search by name, phone, or style…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter clients by primary service"
          value={service}
          onChange={e => setService(e.target.value)}
        >
          <option value="all">All services</option>
          {services.map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      <div className="ws-toolbar-meta" role="status">
        <span>{visible.length} client{visible.length === 1 ? '' : 's'}</span>
        {(query.trim() || service !== 'all') && (
          <button
            type="button"
            className="ws-text-btn"
            onClick={() => { setQuery(''); setService('all') }}
          >
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState compact message="Loading clients…" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadClients} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="people"
          title="No clients found"
          description={
            clients.length === 0
              ? 'Add your first barber client to track preferences and loyalty points.'
              : 'No clients match your search or service selection.'
          }
          action={
            clients.length === 0 ? (
              <a href="#barber-add-client" className="g-button">
                <Icon name="plus" size={16} />
                <span>Add Client</span>
              </a>
            ) : undefined
          }
        />
      ) : (
        <div className="bc-grid">
          {visible.map(c => (
            <a
              className="bc-card"
              key={c.id || c._id}
              href={`#barber-client/${c.id || c._id}`}
              aria-label={`View ${c.name} profile`}
            >
              <span className="bc-avatar">
                {c.name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()}
              </span>
              <div className="bc-identity">
                <h3>{c.name}</h3>
                <p>{c.phone} · {clientStyle(c)}</p>
              </div>
              <div className="bc-visit">
                <small>LOYALTY</small>
                <span>{c.points} pts</span>
              </div>
            </a>
          ))}
        </div>
      )}
    </section>
  )
}
