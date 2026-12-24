import { useState } from 'react'
import { createStudent } from '../api/school.js'
import { addStudent } from './students-store'

import { studentGrades, studentClassLevel, classFeeStructure } from './student-fields'

export default function Admission() {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedGrade, setSelectedGrade] = useState('')
  const [kinship, setKinship] = useState(false)

  const feeDetails = selectedGrade ? classFeeStructure[selectedGrade] : null
  const baseTuition = feeDetails ? feeDetails.tuition : 0
  const discountAmount = kinship && feeDetails ? Math.round(baseTuition * 0.10) : 0
  const fixedFee = feeDetails ? String(baseTuition - discountAmount) : ''

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const value = Object.fromEntries(formData.entries())
    const name = value.name?.trim()
    const grade = value.grade?.trim()
    const guardian = value.guardian?.trim()
    const phone = value.phone?.trim()
    const email = value.email?.trim()
    const fee = Number(value.fee)
    const address = value.address?.trim()

    if (!name || !grade || !guardian || !phone) {
      setLoading(false)
      setError('Please fill in all required fields.')
      return
    }

    try {
      const created = await createStudent({
        name,
        grade,
        classLevel: studentClassLevel(grade),
        section: value.section,
        guardianName: guardian,
        guardianPhone: phone,
        guardianEmail: email || undefined,
        monthlyFee: fee,
        notes: [address, kinship ? 'Kinship (10% annual sibling discount applied)' : ''].filter(Boolean).join(' · '),
      })

      addStudent(created)
      const assignedId = created.studentId || created.id || created._id
      location.hash = `#student/${encodeURIComponent(assignedId)}`
    } catch (err) {
      setLoading(false)
      setError(err.message || 'Failed to admit student. Please try again.')
    }
  }

  return (
    <section className="g-panel">
      <h2>Student Admission</h2>
      <p className="g-muted">Register a new student with complete academic and guardian details.</p>
      <form className="g-form" onSubmit={handleSubmit}>
        <div className="g-form-grid">
          <label>
            Student ID (Auto-generated)
            <input name="id" readOnly disabled placeholder="Generated automatically on admission" />
          </label>
          <label>
            Full Name<span className="required-mark" aria-hidden="true">*</span>
            <input name="name" minLength={2} required placeholder="Ali Raza" />
          </label>
          <label>
            Parent / Guardian<span className="required-mark" aria-hidden="true">*</span>
            <input name="guardian" minLength={2} required placeholder="Muhammad Raza" />
          </label>
          <label>
            Guardian Phone<span className="required-mark" aria-hidden="true">*</span>
            <input name="phone" type="tel" minLength={10} required placeholder="03001234567" />
          </label>
          <label>
            Guardian Email (Optional)
            <input name="email" type="email" placeholder="parent@example.com" />
          </label>
          <label>
            Monthly Tuition Fee (Fixed by Class)<span className="required-mark" aria-hidden="true">*</span>
            <input
              name="fee"
              type="number"
              value={fixedFee}
              readOnly
              placeholder="Select a class to view fixed fee"
              required
            />
            {feeDetails && (
              <small className="g-muted" style={{ display: 'block', marginTop: 4 }}>
                {kinship
                  ? `Base Tuition: Rs. ${baseTuition.toLocaleString()} · Kinship (10% off): -Rs. ${discountAmount.toLocaleString()} · Final Tuition: Rs. ${Number(fixedFee).toLocaleString()}`
                  : `Tuition: Rs. ${feeDetails.tuition.toLocaleString()} · Admission: Rs. ${feeDetails.admission.toLocaleString()} · Term: Rs. ${feeDetails.term.toLocaleString()} · Total Annual Package: Rs. ${feeDetails.total.toLocaleString()}`}
              </small>
            )}
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', alignSelf: 'end', paddingBottom: 8 }}>
            <input
              type="checkbox"
              checked={kinship}
              onChange={e => setKinship(e.target.checked)}
              style={{ width: 18, height: 18 }}
            />
            <span>Kinship / Sibling Discount (10% off for year)</span>
          </label>
          <label>
            Residential Address
            <input name="address" placeholder="House 14, Street 3, Lahore" />
          </label>
          <label>
            Class / Grade<span className="required-mark" aria-hidden="true">*</span>
            <select
              name="grade"
              required
              value={selectedGrade}
              onChange={e => setSelectedGrade(e.target.value)}
            >
              <option value="" disabled>Select class</option>
              {studentGrades.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>Section<span className="required-mark" aria-hidden="true">*</span><select name="section" defaultValue="A" required><option>A</option><option>B</option></select></label>
        </div>
        {error && <p className="msg-banner msg-error" role="alert">{error}</p>}
        <button className="g-button" disabled={loading} style={{ marginTop: 16 }}>
          {loading ? 'Admitting Student...' : 'Admit Student'}
        </button>
      </form>
    </section>
  )
}
