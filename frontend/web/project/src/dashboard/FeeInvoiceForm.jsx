import { useState, useEffect } from 'react'
import { getInvoices, generateInvoices, recordPayment } from '../api/school.js'
import { useStudents } from './students-store'
import { studentGrades } from './student-fields'
import './alerts.css'

export default function FeeInvoiceForm() {
  const students = useStudents()
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [payNotice, setPayNotice] = useState('')

  // Generate & filter form state
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [filterGrade, setFilterGrade] = useState('')
  const [filterSection, setFilterSection] = useState('')
  const [filterStudentId, setFilterStudentId] = useState('')

  // Pay form state
  const [selectedInvoice, setSelectedInvoice] = useState('')
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('CASH')

  async function loadInvoices() {
    try {
      const data = await getInvoices()
      const list = Array.isArray(data) ? data : data.data || []
      setInvoices(list)
    } catch (err) {
      console.error('Failed to load invoices:', err)
    }
  }

  useEffect(() => {
    let mounted = true
    async function fetchData() {
      try {
        const data = await getInvoices()
        if (!mounted) return
        const list = Array.isArray(data) ? data : data.data || []
        setInvoices(list)
      } catch (err) {
        console.error('Failed to load invoices:', err)
      }
    }
    fetchData()
    return () => { mounted = false }
  }, [])

  const matchingStudents = students.filter(s =>
    (!filterGrade || s.grade === filterGrade) &&
    (!filterSection || s.section === filterSection)
  )

  const matchesInvoiceFilter = inv => {
    const sid = inv.studentId?._id || inv.studentId
    const student = students.find(s => s._id === sid || s.id === sid)
    if (filterGrade && student?.grade !== filterGrade) return false
    if (filterSection && student?.section !== filterSection) return false
    if (filterStudentId && sid !== filterStudentId && student?.id !== filterStudentId) return false
    return true
  }

  const filteredInvoices = invoices.filter(matchesInvoiceFilter)
  const pendingInvoices = filteredInvoices.filter(i => i.status !== 'PAID')

  async function handleGenerate(e) {
    e.preventDefault()
    setNotice('')
    setLoading(true)

    try {
      const result = await generateInvoices(Number(month), Number(year))
      const count = result?.invoicesCreated ?? (Array.isArray(result) ? result.length : 'all')
      const scopeParts = [
        filterGrade ? `Class ${filterGrade}` : '',
        filterSection ? `Section ${filterSection}` : '',
        filterStudentId ? `Student ${matchingStudents.find(s => (s._id || s.id) === filterStudentId)?.name || filterStudentId}` : '',
      ].filter(Boolean)
      const scopeText = scopeParts.length ? ` (filtered view: ${scopeParts.join(' · ')})` : ''
      setNotice(`Successfully generated fee invoices (${count} created/updated for ${month}/${year})${scopeText}.`)
      await loadInvoices()
    } catch (err) {
      setNotice(`Error generating invoices: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  async function handlePayment(e) {
    e.preventDefault()
    setPayNotice('')
    if (!selectedInvoice || !payAmount) {
      setPayNotice('Please select an invoice and enter amount.')
      return
    }

    try {
      await recordPayment({
        invoiceId: selectedInvoice,
        amount: Number(payAmount),
        method: payMethod,
      })
      setPayNotice('Payment recorded successfully!')
      setPayAmount('')
      setSelectedInvoice('')
      await loadInvoices()
    } catch (err) {
      setPayNotice(`Payment failed: ${err.message}`)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {/* 1. Generate Invoices Section */}
      <section className="g-panel">
        <h2>Generate Monthly Fee Invoices</h2>
        <p className="g-muted">
          Filter by class, section, or specific student, and generate monthly tuition fee invoices.
        </p>
        <form className="invoice-form" onSubmit={handleGenerate}>
          <label>
            Class Filter
            <select
              value={filterGrade}
              onChange={e => {
                setFilterGrade(e.target.value)
                setFilterStudentId('')
                setSelectedInvoice('')
              }}
            >
              <option value="">All Classes</option>
              {studentGrades.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Section Filter
            <select
              value={filterSection}
              onChange={e => {
                setFilterSection(e.target.value)
                setFilterStudentId('')
                setSelectedInvoice('')
              }}
            >
              <option value="">All Sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
            </select>
          </label>
          <label>
            Specific Student (Optional)
            <select
              value={filterStudentId}
              onChange={e => {
                setFilterStudentId(e.target.value)
                setSelectedInvoice('')
              }}
            >
              <option value="">All Pending / Matching Students</option>
              {matchingStudents.map(s => (
                <option key={s._id || s.id} value={s._id || s.id}>
                  {s.name} ({s.id}) · {s.grade}-{s.section} [{s.status}]
                </option>
              ))}
            </select>
          </label>
          <label>
            Billing Month
            <select value={month} onChange={e => setMonth(Number(e.target.value))}>
              {[
                [1, 'January'], [2, 'February'], [3, 'March'], [4, 'April'],
                [5, 'May'], [6, 'June'], [7, 'July'], [8, 'August'],
                [9, 'September'], [10, 'October'], [11, 'November'], [12, 'December']
              ].map(([num, name]) => (
                <option key={num} value={num}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Billing Year
            <input
              type="number"
              min="2024"
              max="2030"
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              required
            />
          </label>
          <button className="g-button" type="submit" disabled={loading}>
            {loading ? 'Generating...' : 'Generate Invoices'}
          </button>
          {notice && <p role="status" style={{ marginTop: 8 }}>{notice}</p>}
        </form>
      </section>

      {/* 2. Record Payment Section */}
      <section className="g-panel">
        <h2>Record Student Fee Payment</h2>
        <p className="g-muted">Record incoming cash or debit/credit card fee payment.</p>
        <form className="invoice-form" onSubmit={handlePayment}>
          <label>
            Select Pending / Overdue Invoice
            <select
              value={selectedInvoice}
              onChange={e => {
                const invId = e.target.value
                setSelectedInvoice(invId)
                const found = pendingInvoices.find(i => i._id === invId || i.invoiceNumber === invId)
                if (found) {
                  setPayAmount(String(found.amountDue - (found.amountPaid || 0)))
                }
              }}
              required
            >
              <option value="">Choose an invoice...</option>
              {pendingInvoices.map(i => (
                <option key={i._id} value={i._id}>
                  {i.invoiceNumber} · {i.studentId?.name || 'Student'} · Due: Rs. {(i.amountDue - (i.amountPaid || 0)).toLocaleString()} ({i.status})
                </option>
              ))}
            </select>
          </label>
          <label>
            Payment Amount (PKR)
            <input
              type="number"
              min="1"
              value={payAmount}
              onChange={e => setPayAmount(e.target.value)}
              required
            />
          </label>
          <label>
            Payment Method
            <select value={payMethod} onChange={e => setPayMethod(e.target.value)}>
              <option value="CASH">Cash</option>
              <option value="CARD">Debit / Credit Card</option>
            </select>
          </label>
          <button className="g-button" type="submit">Record Payment</button>
          {payNotice && <p role="status" style={{ marginTop: 8 }}>{payNotice}</p>}
        </form>
      </section>

      {/* 3. Invoices List Section */}
      {filteredInvoices.length > 0 && (
        <section className="g-panel">
          <div className="g-panel-head">
            <h2>School Invoices ({filteredInvoices.length})</h2>
          </div>
          <div className="g-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Student</th>
                  <th>Month</th>
                  <th>Amount Due</th>
                  <th>Amount Paid</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map(i => (
                  <tr key={i._id}>
                    <td><strong>{i.invoiceNumber}</strong></td>
                    <td>{i.studentId?.name || 'Student'}</td>
                    <td>{i.month}/{i.year}</td>
                    <td>Rs. {i.amountDue?.toLocaleString()}</td>
                    <td>Rs. {(i.amountPaid || 0).toLocaleString()}</td>
                    <td>
                      <span className={`g-badge ${i.status === 'PAID' ? 'good' : i.status === 'PARTIAL' ? 'warn' : 'bad'}`}>
                        {i.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
