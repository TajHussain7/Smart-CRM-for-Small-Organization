import { useState } from 'react'
import { SectionHeader } from '../components/WorkspaceUI'
import { createStudent } from '../api/school.js'
import { addStudent } from './students-store'
import { studentGrades, studentClassLevel, monthlyTuition } from './student-fields'

const GYM_PLANS = [
  { value: 'STANDARD', label: 'Standard — Rs. 5,000' },
  { value: 'PREMIUM', label: 'Premium — Rs. 8,000' },
  { value: 'ANNUAL', label: 'Annual Pass — Rs. 60,000' },
]

export default function Admission({ gym }) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedGrade, setSelectedGrade] = useState('')
  const [kinship, setKinship] = useState(false)
  const [enrollGym, setEnrollGym] = useState(false)
  const [gymPlan, setGymPlan] = useState('STANDARD')
  const [gymNotes, setGymNotes] = useState('')

  const [customFee, setCustomFee] = useState(null)
  const { feeDetails, baseTuition, discountAmount, fixedFee } = monthlyTuition(selectedGrade, kinship)

  const overridden = customFee !== null && Number(customFee) !== Number(fixedFee)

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

    if (!value.fee || !Number.isFinite(fee) || fee < 0) {
      setLoading(false)
      setError("Enter a monthly fee of zero or more.")
      return
    }

    if (!name || !grade || !guardian || !phone) {
      setLoading(false)
      setError('Please fill in all required fields.')
      return
    }

    try {
      const payload = {
        name,
        grade,
        classLevel: studentClassLevel(grade),
        section: value.section,
        guardianName: guardian,
        guardianPhone: phone,
        guardianEmail: email || undefined,
        monthlyFee: fee,
        notes: [
          address,
          kinship && overridden
            ? 'Kinship (custom monthly fee)'
            : kinship
              ? 'Kinship (10% annual sibling discount applied)'
              : '',
        ]
          .filter(Boolean)
          .join(' · '),
        ...(gym && enrollGym
          ? {
              gymMembership: {
                enabled: true,
                plan: gymPlan,
                notes: gymNotes.trim() || undefined,
              },
            }
          : {}),
      }

      const created = await createStudent(payload)

      addStudent(created)
      const assignedId = created.studentId || created.id || created._id
      location.hash = `#student/${encodeURIComponent(assignedId)}`
    } catch (err) {
      setLoading(false)
      setError(err.message || 'Failed to admit student. Please try again.')
    }
  }

  return (
    <div className="ws-section">
      <SectionHeader
        title="Add Student"
        subtitle="Register a new student with academic, guardian, tuition fee, and optional gym membership details."
        tabs={[
          { id: '#students', href: '#students', label: 'Directory', icon: 'students' },
          { id: '#school-admission', href: '#school-admission', label: 'Add Student', icon: 'addPerson' },
          { id: '#school-attendance', href: '#school-attendance', label: 'Attendance', icon: 'checkCircle' },
        ]}
        currentTab="#school-admission"
      />

      <section className="g-panel">
        <form className="g-form" onSubmit={handleSubmit}>
          <div className="g-form-grid">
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
              Residential Address
              <input name="address" placeholder="House 14, Street 3, Lahore" />
            </label>
            <label>
              Class / Grade<span className="required-mark" aria-hidden="true">*</span>
              <select
                name="grade"
                required
                value={selectedGrade}
                onChange={e => {
                  setSelectedGrade(e.target.value)
                  setCustomFee(null)
                }}
              >
                <option value="" disabled>Select class</option>
                {studentGrades.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
            <label>
              Section<span className="required-mark" aria-hidden="true">*</span>
              <select name="section" defaultValue="A" required>
                <option>A</option>
                <option>B</option>
              </select>
            </label>
            <label>
              Monthly Tuition Fee<span className="required-mark" aria-hidden="true">*</span>
              <input
                name="fee"
                type="number"
                value={customFee ?? fixedFee}
                min="0"
                step="any"
                disabled={!feeDetails}
                onChange={e => setCustomFee(e.target.value)}
                placeholder="Select a class to calculate fee"
                required
              />
              {feeDetails && (
                <small className="g-caption" style={{ display: 'block', marginTop: 6 }}>
                  {overridden ? `Custom monthly fee. Suggested fee: Rs. ${Number(fixedFee).toLocaleString()}` : kinship
                    ? `Base: Rs. ${baseTuition.toLocaleString()} · Discount (10%): -Rs. ${discountAmount.toLocaleString()} · Final: Rs. ${Number(fixedFee).toLocaleString()}`
                    : `Tuition: Rs. ${feeDetails.tuition.toLocaleString()} · Admission: Rs. ${feeDetails.admission.toLocaleString()} · Term: Rs. ${feeDetails.term.toLocaleString()} · Annual package: Rs. ${feeDetails.total.toLocaleString()}`}
                </small>
              )}
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', alignSelf: 'end', paddingBottom: 10 }}>
              <input
                type="checkbox"
                checked={kinship}
                onChange={e => {
                  setKinship(e.target.checked)
                  setCustomFee(null)
                }}
              />
              <span>Kinship / sibling discount (10% off)</span>
            </label>
          </div>

          {gym && <div
            style={{
              marginTop: 20,
              padding: 16,
              borderRadius: 10,
              border: '1px solid var(--g-border, #d7dfec)',
              background: '#f8fbff',
              display: 'grid',
              gap: 12,
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={enrollGym}
                onChange={e => setEnrollGym(e.target.checked)}
              />
              <span>Enroll student in Gym Membership</span>
            </label>
            <p className="g-caption" style={{ margin: 0 }}>
              Gym membership is available exclusively to registered school students and will be linked directly to this student record.
            </p>
            {enrollGym && (
              <div className="g-form-grid">
                <label>
                  Gym Membership Plan<span className="required-mark" aria-hidden="true">*</span>
                  <select value={gymPlan} onChange={e => setGymPlan(e.target.value)} required={enrollGym}>
                    {GYM_PLANS.map(p => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Membership Notes (Optional)
                  <input
                    type="text"
                    value={gymNotes}
                    onChange={e => setGymNotes(e.target.value)}
                    placeholder="Preferred slot or fitness notes"
                  />
                </label>
              </div>
            )}
          </div>}

          {error && <p className="msg-banner msg-error" role="alert">{error}</p>}

          <div className="g-form-footer">
            <a className="g-button secondary" href="#students">Cancel</a>
            <button className="g-button" type="submit" disabled={loading}>
              {loading ? 'Admitting Student…' : 'Admit Student'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
