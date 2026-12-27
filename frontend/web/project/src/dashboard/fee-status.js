const labels = { PAID: 'Paid', PARTIAL: 'Partial', PENDING: 'Pending', OVERDUE: 'Overdue' }

export function outstandingInvoices(invoices) {
  return invoices.filter(invoice => invoice.status !== 'PAID')
}

export function withInvoiceStatus(students, invoices) {
  const latest = new Map()
  for (const invoice of invoices) {
    const id = invoice.studentId?._id ?? invoice.studentId
    if (!id) continue
    const period = Number(invoice.year) * 100 + Number(invoice.month)
    if (latest.has(id) && latest.get(id).period >= period) continue
    latest.set(id, { period, invoice })
  }
  return students.map(student => {
    const invoice = latest.get(student._id)?.invoice
    if (!invoice) return student
    const status = labels[invoice.status] ?? invoice.status
    const feePeriod = new Date(invoice.year, invoice.month - 1, 1)
      .toLocaleDateString('en', { month: 'short', year: 'numeric' })
    return { ...student, status, feeStatus: status, feePeriod }
  })
}
