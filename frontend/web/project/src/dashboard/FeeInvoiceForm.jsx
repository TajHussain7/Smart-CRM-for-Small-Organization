import { useState, useEffect, useCallback } from 'react'
import { getInvoices, generateInvoices, recordPayment, searchStudents } from '../api/school.js'
import { studentGrades } from './student-fields'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import './alerts.css'

const MONTHS = [
  [1, 'January'], [2, 'February'], [3, 'March'], [4, 'April'],
  [5, 'May'], [6, 'June'], [7, 'July'], [8, 'August'],
  [9, 'September'], [10, 'October'], [11, 'November'], [12, 'December'],
]

export default function FeeInvoiceForm() {
  const [students, setStudents] = useState([])
  const [studentsTotal, setStudentsTotal] = useState(0)
  const [studentsLoading, setStudentsLoading] = useState(false)
  const [studentsPage, setStudentsPage] = useState(1)
  const [studentsTotalPages, setStudentsTotalPages] = useState(1)
  const [invoices, setInvoices] = useState([])
  const [fetching, setFetching] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState('invoices') // 'invoices' | 'students'
  const [activePanel, setActivePanel] = useState(null) // null | 'generate' | 'pay'

  const [generating, setGenerating] = useState(false)
  const [paying, setPaying] = useState(false)
  const [notice, setNotice] = useState(null)
  const [payNotice, setPayNotice] = useState(null)

  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())

  // Unified filters (no duplicate filter controls!)
  const [filterGrade, setFilterGrade] = useState('')
  const [filterSection, setFilterSection] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [query, setQuery] = useState('')

  // Payment form state
  const [selectedInvoice, setSelectedInvoice] = useState('')
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('CASH')

  const loadInvoices = useCallback(async () => {
    setFetching(true)
    setLoadError('')
    try {
      const data = await getInvoices()
      const list = Array.isArray(data) ? data : data.data || []
      setInvoices(list)
    } catch (err) {
      setLoadError(err.message || 'Unable to load invoices.')
    } finally {
      setFetching(false)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    getInvoices()
      .then(data => {
        if (!mounted) return
        const list = Array.isArray(data) ? data : data.data || []
        setInvoices(list)
        setLoadError('')
      })
      .catch(err => {
        if (mounted) setLoadError(err.message || 'Unable to load invoices.')
      })
      .finally(() => {
        if (mounted) setFetching(false)
      })
    return () => { mounted = false }
  }, [])

  const trimmed = query.trim().toLowerCase()

  useEffect(() => {
    if (activeTab !== 'students') return undefined
    let active = true
    const timer = setTimeout(() => {
      setStudentsLoading(true)
      searchStudents({
        search: query.trim() || undefined,
        grade: filterGrade || undefined,
        section: filterSection || undefined,
        feeStatus:
          filterStatus === 'PAID'
            ? 'Paid'
            : filterStatus === 'PENDING'
              ? 'Pending'
              : filterStatus === 'OVERDUE'
                ? 'Overdue'
                : undefined,
        page: studentsPage,
        limit: 25,
      })
        .then(res => {
          if (!active) return
          const items = Array.isArray(res?.items) ? res.items : []
          setStudents(items)
          setStudentsTotal(Number(res?.total ?? items.length))
          setStudentsTotalPages(Math.max(1, Number(res?.totalPages ?? 1)))
        })
        .catch(() => {
          if (active) setStudents([])
        })
        .finally(() => {
          if (active) setStudentsLoading(false)
        })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [activeTab, filterGrade, filterSection, filterStatus, query, studentsPage])

  const filteredStudents = students

  const filteredInvoices = invoices.filter(inv => {
    const studentObj = inv.studentId && typeof inv.studentId === 'object' ? inv.studentId : null
    if (filterGrade && studentObj?.grade && studentObj.grade !== filterGrade) return false
    if (filterSection && studentObj?.section && studentObj.section !== filterSection) return false
    if (filterStatus && String(inv.status || '').toUpperCase() !== filterStatus) return false
    if (trimmed) {
      const haystack = `${inv.invoiceNumber || ''} ${studentObj?.name || ''} ${studentObj?.studentId || ''}`.toLowerCase()
      if (!haystack.includes(trimmed)) return false
    }
    return true
  })

  const pendingInvoices = invoices.filter(i => i.status !== 'PAID')

  const totalBilled = invoices.reduce((sum, i) => sum + (Number(i.amountDue) || 0), 0)
  const totalCollected = invoices.reduce((sum, i) => sum + (Number(i.amountPaid) || 0), 0)
  const pendingBalance = Math.max(0, totalBilled - totalCollected)
  const overdueCount = invoices.filter(i => i.status === 'OVERDUE').length

  function openPanel(panelName) {
    setActivePanel(prev => (prev === panelName ? null : panelName))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function startPaymentForInvoice(invoice) {
    const balance = Math.max(0, (invoice.amountDue || 0) - (invoice.amountPaid || 0))
    setSelectedInvoice(invoice._id)
    setPayAmount(String(balance))
    setPayNotice(null)
    setActivePanel('pay')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleGenerate(e) {
    e.preventDefault()
    setNotice(null)
    setGenerating(true)

    const monthLabel = MONTHS.find(([m]) => m === Number(month))?.[1] || `Month ${month}`

    try {
      const result = await generateInvoices(Number(month), Number(year))
      const created = Number(result?.created ?? 0)
      const skipped = Number(result?.skipped ?? 0)
      const total = Number(result?.totalStudents ?? created + skipped)

      if (total === 0) {
        setNotice({
          tone: 'info',
          text: 'No students found yet. Add a student before generating monthly invoices.',
        })
      } else if (created === 0 && skipped > 0) {
        setNotice({
          tone: 'warning',
          text: `All ${skipped} student${skipped === 1 ? '' : 's'} already have invoices for ${monthLabel} ${year}. No duplicates were created.`,
        })
      } else if (created > 0 && skipped > 0) {
        setNotice({
          tone: 'success',
          text: `Generated ${created} new invoice${created === 1 ? '' : 's'} for ${monthLabel} ${year}. ${skipped} already existed.`,
        })
      } else {
        setNotice({
          tone: 'success',
          text: `Generated ${created} invoice${created === 1 ? '' : 's'} for ${monthLabel} ${year}.`,
        })
      }
      await loadInvoices()
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err.message || 'Unable to generate invoices right now.',
      })
    } finally {
      setGenerating(false)
    }
  }

  async function handlePayment(e) {
    e.preventDefault()
    setPayNotice(null)
    if (!selectedInvoice || !payAmount) {
      setPayNotice({
        tone: 'warning',
        text: 'Select an invoice and enter a payment amount.',
      })
      return
    }

    setPaying(true)
    try {
      await recordPayment({
        invoiceId: selectedInvoice,
        amount: Number(payAmount),
        method: payMethod,
      })
      setPayNotice({
        tone: 'success',
        text: 'Payment recorded successfully. Invoice balance updated.',
      })
      setPayAmount('')
      setSelectedInvoice('')
      await loadInvoices()
    } catch (err) {
      setPayNotice({
        tone: 'error',
        text: err.message || 'Unable to record this payment.',
      })
    } finally {
      setPaying(false)
    }
  }

  const hasFilter = Boolean(filterGrade || filterSection || filterStatus || trimmed)

  return (
    <div className="ws-section">
      <SectionHeader
        title="Fee Management"
        subtitle="Generate monthly tuition invoices, record payments, and monitor student fee balances."
        tabs={[
          { id: 'invoices', label: 'Invoices', icon: 'fees' },
          { id: 'students', label: 'Student Fee Status', icon: 'students' },
        ]}
        currentTab={activeTab}
        onTabSelect={setActiveTab}
        actions={
          <>
            <button
              type="button"
              className="g-button secondary"
              onClick={() => openPanel('pay')}
            >
              <Icon name="wallet" size={16} />
              <span>Record Payment</span>
            </button>
            <button
              type="button"
              className="g-button"
              onClick={() => openPanel('generate')}
            >
              <Icon name="plus" size={16} />
              <span>Generate Invoices</span>
            </button>
          </>
        }
      />

      {activePanel === 'generate' && (
        <section className="g-panel ws-slide-in" aria-label="Generate monthly fee invoices">
          <div className="g-panel-head">
            <div>
              <h2>Generate Monthly Fee Invoices</h2>
              <p className="g-caption">Creates invoices for all students who do not yet have one for the selected month.</p>
            </div>
            <button
              type="button"
              className="ws-icon-only-btn"
              aria-label="Close generate invoices form"
              onClick={() => setActivePanel(null)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
          <form className="invoice-form" onSubmit={handleGenerate}>
            <label>
              Billing Month<span className="required-mark" aria-hidden="true">*</span>
              <select value={month} onChange={e => setMonth(Number(e.target.value))} required>
                {MONTHS.map(([num, name]) => (
                  <option key={num} value={num}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Billing Year<span className="required-mark" aria-hidden="true">*</span>
              <input
                type="number"
                min="2024"
                max="2030"
                value={year}
                onChange={e => setYear(Number(e.target.value))}
                required
              />
            </label>
            <div className="invoice-form-actions">
              <button className="g-button" type="submit" disabled={generating}>
                {generating ? 'Generating…' : 'Generate Invoices'}
              </button>
              <button type="button" className="g-button secondary" onClick={() => setActivePanel(null)}>
                Cancel
              </button>
            </div>
            {notice && (
              <p role={notice.tone === 'error' ? 'alert' : 'status'} className={`msg-banner msg-${notice.tone}`}>
                {notice.text}
              </p>
            )}
          </form>
        </section>
      )}

      {activePanel === 'pay' && (
        <section className="g-panel ws-slide-in" aria-label="Record student fee payment">
          <div className="g-panel-head">
            <div>
              <h2>Record Fee Payment</h2>
              <p className="g-caption">Apply a cash or card payment against an open student invoice.</p>
            </div>
            <button
              type="button"
              className="ws-icon-only-btn"
              aria-label="Close record payment form"
              onClick={() => setActivePanel(null)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
          <form className="invoice-form" onSubmit={handlePayment}>
            <label style={{ gridColumn: '1 / -1' }}>
              Select Invoice<span className="required-mark" aria-hidden="true">*</span>
              <select
                value={selectedInvoice}
                onChange={e => {
                  const invId = e.target.value
                  setSelectedInvoice(invId)
                  const found = pendingInvoices.find(i => i._id === invId)
                  if (found) setPayAmount(String(Math.max(0, found.amountDue - (found.amountPaid || 0))))
                }}
                required
              >
                <option value="">Choose a pending or overdue invoice…</option>
                {pendingInvoices.map(i => (
                  <option key={i._id} value={i._id}>
                    {i.invoiceNumber} · {i.studentId?.name || 'Student'} · Due Rs. {(i.amountDue - (i.amountPaid || 0)).toLocaleString()} ({i.status})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Payment Amount (PKR)<span className="required-mark" aria-hidden="true">*</span>
              <input
                type="number"
                min="1"
                value={payAmount}
                onChange={e => setPayAmount(e.target.value)}
                required
              />
            </label>
            <label>
              Payment Method<span className="required-mark" aria-hidden="true">*</span>
              <select value={payMethod} onChange={e => setPayMethod(e.target.value)} required>
                <option value="CASH">Cash</option>
                <option value="CARD">Debit / Credit Card</option>
              </select>
            </label>
            <div className="invoice-form-actions">
              <button className="g-button" type="submit" disabled={paying || !pendingInvoices.length}>
                {paying ? 'Recording…' : 'Record Payment'}
              </button>
              <button type="button" className="g-button secondary" onClick={() => setActivePanel(null)}>
                Cancel
              </button>
            </div>
            {payNotice && (
              <p role={payNotice.tone === 'error' ? 'alert' : 'status'} className={`msg-banner msg-${payNotice.tone}`}>
                {payNotice.text}
              </p>
            )}
          </form>
        </section>
      )}

      <section className="ws-kpi-grid" aria-label="Fee summary">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Total Billed</span>
            <Icon name="fees" size={18} />
          </div>
          <strong className="ws-kpi-value">Rs. {totalBilled.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Total Collected</span>
            <Icon name="checkCircle" size={18} />
          </div>
          <strong className="ws-kpi-value">Rs. {totalCollected.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Pending Balance</span>
            <Icon name="wallet" size={18} />
          </div>
          <strong className="ws-kpi-value">Rs. {pendingBalance.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Overdue Invoices</span>
            <Icon name="alertCircle" size={18} />
          </div>
          <strong className={`ws-kpi-value${overdueCount > 0 ? ' danger' : ''}`}>{overdueCount}</strong>
        </article>
      </section>

      <section className="g-panel">
        <div className="ws-toolbar">
          <div className="ws-search-field">
            <Icon name="search" size={17} />
            <input
              type="search"
              aria-label="Search invoices or students"
              placeholder={activeTab === 'invoices' ? 'Search by invoice # or student…' : 'Search students by name or ID…'}
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <select aria-label="Filter by class" value={filterGrade} onChange={e => setFilterGrade(e.target.value)}>
            <option value="">All classes</option>
            {studentGrades.map(g => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <select aria-label="Filter by section" value={filterSection} onChange={e => setFilterSection(e.target.value)}>
            <option value="">All sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
          </select>
          <select aria-label="Filter by status" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="PAID">Paid</option>
            <option value="PARTIAL">Partial</option>
            <option value="PENDING">Pending</option>
            <option value="OVERDUE">Overdue</option>
          </select>
        </div>

        <div className="ws-toolbar-meta" role="status">
          <span>
            {activeTab === 'invoices'
              ? `${filteredInvoices.length} invoice${filteredInvoices.length === 1 ? '' : 's'}`
              : studentsLoading
                ? 'Searching students…'
                : `${studentsTotal.toLocaleString()} student${studentsTotal === 1 ? '' : 's'} (Page ${studentsPage} of ${studentsTotalPages})`}
          </span>
          {hasFilter && (
            <button
              type="button"
              className="ws-text-btn"
              onClick={() => { setFilterGrade(''); setFilterSection(''); setFilterStatus(''); setQuery(''); setStudentsPage(1) }}
            >
              Clear filters
            </button>
          )}
        </div>

        {activeTab === 'invoices' ? (
          fetching ? (
            <LoadingState compact message="Loading invoices…" />
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={loadInvoices} />
          ) : filteredInvoices.length === 0 ? (
            <EmptyState
              icon="fees"
              title="No invoices found"
              description={
                invoices.length === 0
                  ? 'Generate monthly invoices to start tracking student tuition fees.'
                  : 'Try adjusting your search or filter selections.'
              }
              action={
                invoices.length === 0 ? (
                  <button type="button" className="g-button" onClick={() => openPanel('generate')}>
                    <Icon name="plus" size={16} />
                    <span>Generate Invoices</span>
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="g-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Student</th>
                    <th>Period</th>
                    <th>Amount Due</th>
                    <th>Paid</th>
                    <th>Balance</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map(inv => {
                    const balance = Math.max(0, (inv.amountDue || 0) - (inv.amountPaid || 0))
                    return (
                      <tr key={inv._id}>
                        <td><strong>{inv.invoiceNumber}</strong></td>
                        <td>{inv.studentId?.name || 'Student'}</td>
                        <td>{inv.month}/{inv.year}</td>
                        <td>Rs. {(inv.amountDue || 0).toLocaleString()}</td>
                        <td>Rs. {(inv.amountPaid || 0).toLocaleString()}</td>
                        <td>Rs. {balance.toLocaleString()}</td>
                        <td><StatusText status={inv.status} /></td>
                        <td>
                          {inv.status !== 'PAID' ? (
                            <button
                              type="button"
                              className="ws-text-btn"
                              onClick={() => startPaymentForInvoice(inv)}
                            >
                              Record payment →
                            </button>
                          ) : (
                            <span className="g-muted" style={{ fontSize: 12 }}>Settled</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : studentsLoading ? (
          <LoadingState compact message="Loading students…" />
        ) : filteredStudents.length === 0 ? (
          <EmptyState
            icon="students"
            title="No students match your filters"
            description="Adjust the class, section, or status selection to see student records."
          />
        ) : (
          <>
            <div className="g-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>ID</th>
                    <th>Grade</th>
                    <th>Section</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map(student => (
                    <tr key={student._id || student.studentId}>
                      <td><strong>{student.name}</strong></td>
                      <td>{student.studentId || student.id}</td>
                      <td>{student.grade}</td>
                      <td>{student.section || 'A'}</td>
                      <td><StatusText status={student.feeStatus || student.status || 'Pending'} /></td>
                      <td>
                        <a className="ws-text-btn" href={`#student/${encodeURIComponent(student._id || student.studentId)}`}>
                          View profile →
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {studentsTotalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, gap: 12 }}>
                <span className="g-caption">Page {studentsPage} of {studentsTotalPages}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="g-button secondary"
                    disabled={studentsPage <= 1 || studentsLoading}
                    onClick={() => setStudentsPage(p => Math.max(1, p - 1))}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="g-button secondary"
                    disabled={studentsPage >= studentsTotalPages || studentsLoading}
                    onClick={() => setStudentsPage(p => Math.min(studentsTotalPages, p + 1))}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
