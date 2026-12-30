import { useState, useEffect, useRef, useCallback } from 'react'
import { searchStudents } from '../api/school.js'
import { getEligibleStudents } from '../api/gym.js'
import Icon from './Icon'
import { StatusText } from './WorkspaceUI'
import './student-search-select.css'

const PAGE_SIZE = 15

export default function StudentSearchSelect({
  value = null,
  onSelect,
  mode = 'all',
  grade = '',
  section = '',
  label = 'Student',
  placeholder = 'Search by name, student ID, or guardian phone…',
  required = false,
  disabled = false,
  emptyTitle = 'No matching students found',
  emptyDescription = 'Try searching with a different student name, registration ID, or phone number.',
}) {
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [items, setItems] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const requestIdRef = useRef(0)

  const runSearch = useCallback(
    async ({ searchText, nextPage, append }) => {
      const reqId = ++requestIdRef.current
      if (append) setLoadingMore(true)
      else setLoading(true)
      setError('')

      try {
        const params = {
          search: searchText || undefined,
          grade: grade || undefined,
          section: section || undefined,
          page: nextPage,
          limit: PAGE_SIZE,
        }

        const res =
          mode === 'eligible-gym'
            ? await getEligibleStudents(params)
            : await searchStudents({
                ...params,
                gymMembersOnly: mode === 'gym-members-only',
                excludeGymMembers: mode === 'exclude-gym',
              })

        if (reqId !== requestIdRef.current) return

        const fetched = Array.isArray(res?.items) ? res.items : []
        setItems(prev => (append ? [...prev, ...fetched] : fetched))
        setPage(res?.page || nextPage)
        setTotal(Number(res?.total ?? fetched.length))
        setHasMore(Boolean(res?.hasMore))
      } catch (err) {
        if (reqId !== requestIdRef.current) return
        setError(err?.message || 'Unable to search students. Please try again.')
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [grade, mode, section]
  )

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = query.trim()
      setDebouncedQuery(trimmed)
      runSearch({ searchText: trimmed, nextPage: 1, append: false })
    }, query ? 280 : 0)
    return () => clearTimeout(timer)
  }, [query, runSearch])

  const fetchPage = (nextPage, append = false) =>
    runSearch({ searchText: debouncedQuery, nextPage, append })

  const selectedId = value?._id || value?.id || ''

  return (
    <div className="sss-root">
      {label && (
        <span className="sss-label">
          {label}
          {required && <span className="required-mark" aria-hidden="true">*</span>}
        </span>
      )}

      {value && (
        <div className="sss-selected-card" role="status" aria-live="polite">
          <div className="sss-selected-main">
            <span className="sss-avatar">
              {(value.name || 'S').slice(0, 1).toUpperCase()}
            </span>
            <div className="sss-meta">
              <strong>{value.name}</strong>
              <small>
                ID: {value.studentId || value.id} · Class {value.grade}-{value.section || 'A'}
                {value.guardianPhone ? ` · ${value.guardianPhone}` : ''}
              </small>
            </div>
          </div>
          <div className="sss-selected-actions">
            {value.isGymMember && (
              <StatusText status={`Gym ${value.gymMembership?.plan || 'Member'}`} tone="good" />
            )}
            <button
              type="button"
              className="ws-text-btn"
              disabled={disabled}
              onClick={() => onSelect(null)}
            >
              Change
            </button>
          </div>
        </div>
      )}

      <div className="sss-search-box">
        <Icon name="search" size={17} />
        <input
          type="search"
          aria-label={label ? `Search ${label}` : 'Search students'}
          placeholder={placeholder}
          value={query}
          disabled={disabled}
          onChange={e => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="sss-clear-btn"
            aria-label="Clear search"
            onClick={() => setQuery('')}
          >
            <Icon name="close" size={14} />
          </button>
        )}
      </div>

      <div className="sss-status-bar">
        <span>
          {loading
            ? 'Searching student records…'
            : `${total.toLocaleString()} student${total === 1 ? '' : 's'} found${debouncedQuery ? ` for “${debouncedQuery}”` : ''}`}
        </span>
        {error && (
          <button type="button" className="ws-text-btn" onClick={() => fetchPage(1, false)}>
            Retry
          </button>
        )}
      </div>

      {error ? (
        <div className="sss-state sss-error" role="alert">
          <Icon name="alertCircle" size={18} />
          <span>{error}</span>
        </div>
      ) : loading ? (
        <div className="sss-state" role="status">
          <span>Loading matching students…</span>
        </div>
      ) : items.length === 0 ? (
        <div className="sss-state sss-empty">
          <strong>{emptyTitle}</strong>
          <p>{emptyDescription}</p>
        </div>
      ) : (
        <div className="sss-results" role="listbox" aria-label="Matching students">
          {items.map(student => {
            const id = student._id || student.id
            const isSelected = Boolean(selectedId && selectedId === id)
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={disabled}
                className={`sss-item${isSelected ? ' is-selected' : ''}`}
                onClick={() => onSelect(student)}
              >
                <span className="sss-avatar">
                  {(student.name || 'S').slice(0, 1).toUpperCase()}
                </span>
                <span className="sss-item-body">
                  <span className="sss-item-top">
                    <strong>{student.name}</strong>
                    <span className="sss-id-pill">{student.studentId || student.id}</span>
                  </span>
                  <small>
                    Class {student.grade}-{student.section || 'A'}
                    {student.guardianName ? ` · Guardian: ${student.guardianName}` : ''}
                    {student.guardianPhone ? ` (${student.guardianPhone})` : ''}
                  </small>
                </span>
                <span className="sss-item-badges">
                  {student.feeStatus && <StatusText status={student.feeStatus} />}
                  {student.isGymMember && (
                    <span className="sss-gym-badge">
                      Gym {student.gymMembership?.plan || ''}
                    </span>
                  )}
                </span>
              </button>
            )
          })}

          {hasMore && (
            <button
              type="button"
              className="g-button secondary sss-load-more"
              disabled={loadingMore}
              onClick={() => fetchPage(page + 1, true)}
            >
              {loadingMore ? 'Loading more…' : `Load more (${items.length} of ${total})`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
