import { useEffect, useRef, useState } from 'react'
import { readStudentNotes, updateStudentAddress } from './student-notes'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, StatusText } from '../components/WorkspaceUI'
import { getStudentById, updateStudent, deleteStudent, getInvoices } from '../api/school.js'
import { withInvoiceStatus } from './fee-status'
import { updateStudent as updateStoreStudent, removeStudent } from './students-store'
import { studentGrades, studentClassLevel } from './student-fields'
import './dashboard.css'
import './students.css'
import './profile.css'

const fields = [
  ['name', 'Student Name'],
  ['grade', 'Grade'],
  ['notes', 'Address / Notes'],
  ['guardianName', 'Guardian Name'],
  ['guardianPhone', 'Guardian Phone'],
  ['guardianEmail', 'Guardian Email'],
]

function EditDialog({ student, close, onSaved }) {
  const ref = useRef(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const values = Object.fromEntries(
      [...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()])
    )

    if (!values.name || !values.grade) {
      setLoading(false)
      setError('Student name and grade are required.')
      return
    }

    try {
      values.notes = updateStudentAddress(student.notes, values.notes)
      values.monthlyFee = Number(values.monthlyFee)
      values.classLevel = studentClassLevel(values.grade)
      if (!values.guardianEmail) delete values.guardianEmail
      const updated = await updateStudent(student._id || student.studentId || student.id, values)
      updateStoreStudent(student.studentId || student.id, updated)
      onSaved(updated)
    } catch (err) {
      setLoading(false)
      setError(err.message || 'Failed to update student.')
    }
  }

  return (
    <dialog ref={ref} className="school-dialog" aria-label="Edit student" onCancel={close}>
      <div className="school-panel-heading">
        <h2>Edit Student</h2>
        <button type="button" className="school-icon-button" aria-label="Close edit" onClick={close}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <form className="student-form" onSubmit={submit}>
        {fields.map(([key, label]) => {
          const isRequired =
            ['name', 'grade', 'guardianName', 'guardianPhone'].includes(key) ||
            (key === 'guardianEmail' && Boolean(student.guardianEmail))
          return (
            <label key={key}>
              <span>
                {label}
                {isRequired && <span className="required-mark" aria-hidden="true">*</span>}
              </span>
              {key === 'grade' ? (
                <select name="grade" required defaultValue={student.grade}>
                  {!studentGrades.includes(student.grade) && (
                    <option value={student.grade} disabled>{student.grade} (unsupported)</option>
                  )}
                  {studentGrades.map(grade => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
              ) : (
                <input
                  name={key}
                  defaultValue={
                    key === 'notes'
                      ? readStudentNotes(student.notes).address
                      : student[key] ||
                        student[
                          key === 'guardianName'
                            ? 'guardian'
                            : key === 'guardianPhone'
                              ? 'phone'
                              : key === 'guardianEmail'
                                ? 'email'
                                : ''
                        ] ||
                        ''
                  }
                  required={isRequired}
                  minLength={
                    key === 'guardianPhone' ? 10 : ['name', 'guardianName'].includes(key) ? 2 : undefined
                  }
                  maxLength={120}
                  type={key.includes('Email') ? 'email' : key.includes('Phone') ? 'tel' : 'text'}
                />
              )}
            </label>
          )
        })}
        <label>
          <span>Section<span className="required-mark" aria-hidden="true">*</span></span>
          <select name="section" required defaultValue={student.section}>
            <option>A</option>
            <option>B</option>
          </select>
        </label>
        <label>
          <span>Monthly Fee<span className="required-mark" aria-hidden="true">*</span></span>
          <input name="monthlyFee" type="number" min="0" required defaultValue={student.monthlyFee} />
        </label>
        {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
        <button className="student-submit" disabled={loading}>
          {loading ? 'Saving…' : 'Save Changes'}
        </button>
      </form>
    </dialog>
  )
}

export default function StudentProfile({ studentId }) {
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let mounted = true
    Promise.all([getStudentById(studentId), getInvoices()])
      .then(([res, invoices]) => {
        if (!mounted) return
        setStudent(withInvoiceStatus([res], invoices)[0])
        setError('')
        setLoading(false)
      })
      .catch(err => {
        if (!mounted) return
        setStudent(null)
        setError(err.message || 'Unable to load student.')
        setLoading(false)
      })
    return () => { mounted = false }
  }, [studentId, reload])

  if (loading) {
    return (
      <div className="ws-section">
        <SectionHeader
          title="Student Profile"
          actions={
            <a className="g-button secondary" href="#students">
              <Icon name="back" size={16} />
              <span>Back to Students</span>
            </a>
          }
        />
        <LoadingState message="Loading student profile…" />
      </div>
    )
  }

  if (!student) {
    return (
      <div className="ws-section">
        <SectionHeader
          title="Student Profile"
          actions={
            <a className="g-button secondary" href="#students">
              <Icon name="back" size={16} />
              <span>Back to Students</span>
            </a>
          }
        />
        <ErrorState
          title="Unable to load student"
          message={error || 'Student not found.'}
          onRetry={() => { setLoading(true); setError(''); setReload(value => value + 1) }}
        />
      </div>
    )
  }

  const id = student.studentId || student.id || student._id
  const guardian = student.guardianName || student.guardian || 'Not provided'
  const phone = student.guardianPhone || student.phone || 'Not provided'
  const email = student.guardianEmail || student.email || 'Not provided'
  const address = readStudentNotes(student.notes).address || 'Not provided'
  const feeStatus = student.feeStatus || student.status || 'Pending'
  const initials = (student.name || 'S').split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()

  async function handleDelete() {
    if (!window.confirm(`Delete ${student.name} (${id})? This cannot be undone.`)) return
    setDeleting(true)
    setError('')
    try {
      await deleteStudent(student._id || id)
      removeStudent(id)
      location.hash = '#students'
    } catch (err) {
      setError(err.message || 'Unable to delete student.')
      setDeleting(false)
    }
  }

  return (
    <div className="ws-section">
      <SectionHeader
        title="Student Profile"
        subtitle={`Record ${id} · Class ${student.grade}-${student.section || 'A'}`}
        tabs={[
          { id: '#students', href: '#students', label: 'Directory', icon: 'students' },
          { id: '#school-admission', href: '#school-admission', label: 'Add Student', icon: 'addPerson' },
        ]}
        currentTab="#students"
        actions={
          <>
            <a className="g-button secondary" href="#students">
              <Icon name="back" size={16} />
              <span>Back to Students</span>
            </a>
            <button type="button" className="g-button danger" disabled={deleting} onClick={handleDelete}>
              <Icon name="trash" size={16} />
              <span>{deleting ? 'Deleting…' : 'Delete'}</span>
            </button>
            <button type="button" className="g-button" onClick={() => setEditing(true)}>
              <Icon name="edit" size={16} />
              <span>Edit Student</span>
            </button>
          </>
        }
      />

      {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
      {notice && <p className="msg-banner msg-success" role="status">{notice}</p>}

      <div className="profile-main">
        <section className="profile-card profile-hero">
          <div className="selected-student-avatar" aria-hidden="true">{initials}</div>
          <h2>{student.name}</h2>
          <span className="profile-id">{id}</span>
        </section>

        <div className="profile-details">
          <section className="profile-card">
            <h2 className="profile-section-label">ACADEMIC DETAILS</h2>
            <dl className="profile-description">
              {[
                ['Grade', student.grade],
                ['Section', student.section || 'A'],
                ['Monthly Fee', `Rs. ${(student.monthlyFee ?? 0).toLocaleString()}`],
                ['Address', address],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="profile-card">
            <h2 className="profile-section-label">GUARDIAN CONTACT</h2>
            <dl className="profile-description">
              {[
                ['Guardian', guardian],
                ['Phone', phone],
                ['Email', email],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="profile-card">
          <div className="school-panel-heading">
            <h2>Fee Summary {student.feePeriod}</h2>
            <StatusText status={feeStatus} />
          </div>
          <p className="school-detail-note" style={{ marginBottom: 0 }}>
            Monthly tuition fee: Rs. {(student.monthlyFee ?? 0).toLocaleString()}.
          </p>
        </section>
      </div>

      {editing && (
        <EditDialog
          student={student}
          close={() => setEditing(false)}
          onSaved={updated => {
            setStudent(student.feePeriod
              ? { ...updated, feePeriod: student.feePeriod, feeStatus }
              : updated)
            setEditing(false)
            setNotice('Student details updated successfully.')
          }}
        />
      )}
    </div>
  )
}
