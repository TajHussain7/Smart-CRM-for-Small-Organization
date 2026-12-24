import { useEffect, useRef, useState } from 'react'
import { createTeacher, updateTeacher, getTeacherById } from '../api/school.js'
import { addTeacher } from './teachers-store'
import { useAuth } from '../auth-store.js'
import { useWorkspace } from '../workspace-store'

function slugifySchoolDomain(schoolName) {
  const cleaned = (schoolName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
  return `${cleaned || 'school'}.edu.pk`
}

function buildTeacherEmail(teacherName, schoolName) {
  const localPart = (teacherName || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
  if (!localPart) return ''
  return `${localPart}@${slugifySchoolDomain(schoolName)}`
}

export default function AddTeacher({ onCreated, teacher }) {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState(null)
  const [opening, setOpening] = useState(false)
  const [openError, setOpenError] = useState('')
  return (
    <>
      <button type="button" className="g-button secondary" disabled={opening} onClick={async () => {
        setOpening(true); setOpenError('')
        try { if (teacher) setDetails(await getTeacherById(teacher._id)); setOpen(true) }
        catch (err) { setOpenError(err.message || 'Unable to load teacher.') }
        finally { setOpening(false) }
      }}>
        {teacher ? 'Edit Teacher' : '＋ Add Teacher'}
      </button>
      {openError && <p role="alert" className="student-error">{openError}</p>}
      {open && <TeacherDialog teacher={teacher ? details : null} close={() => setOpen(false)} onCreated={onCreated} />}
    </>
  )
}

function TeacherDialog({ close, onCreated, teacher }) {
  const ref = useRef(null)
  const auth = useAuth()
  const workspace = useWorkspace()
  const schoolName = auth.workspace?.name || workspace.name || 'school'
  const schoolDomain = slugifySchoolDomain(schoolName)

  const [name, setName] = useState(teacher?.name || '')
  const [email, setEmail] = useState(teacher?.email || '')
  const [emailManuallyEdited, setEmailManuallyEdited] = useState(Boolean(teacher))
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function handleNameChange(event) {
    const nextName = event.target.value
    setName(nextName)
    if (!teacher && !emailManuallyEdited) {
      setEmail(buildTeacherEmail(nextName, schoolName))
    }
  }

  function handleEmailChange(event) {
    const nextEmail = event.target.value
    setEmail(nextEmail)
    if (!teacher) {
      setEmailManuallyEdited(nextEmail.trim().length > 0)
    }
  }

  async function save(event) {
    event.preventDefault()
    if (loading) return
    setError('')
    setLoading(true)

    const form = new FormData(event.currentTarget)
    const cleanName = name.trim()
    const cleanEmail = email.trim().toLowerCase()
    const subject = form.get('subject')?.trim()
    const phone = form.get('phone')?.trim()

    if (cleanName.length < 2 || !cleanEmail || !subject) {
      setLoading(false)
      setError('Name, email and subject are required.')
      return
    }

    try {
      const input = { name: cleanName, email: cleanEmail, subject, phone }
      const created = teacher ? await updateTeacher(teacher._id, input) : await createTeacher(input)
      addTeacher(created)
      if (onCreated) onCreated(created)
      close()
      if (!teacher) location.hash = `#school-timetable/${created._id || created.id}`
    } catch (err) {
      setLoading(false)
      setError(err.message || 'Failed to add teacher.')
    }
  }

  return (
    <dialog ref={ref} className="school-dialog" aria-label={teacher ? "Edit Teacher" : "Add Teacher"} onCancel={close}>
      <div className="school-panel-heading">
        <h2>{teacher ? 'Edit Teacher' : 'Add Teacher'}</h2>
        <button className="school-icon-button" aria-label="Close" onClick={close}>×</button>
      </div>
      <form className="student-form" onSubmit={save}>
        <label>
          Full Name
          <input
            name="name"
            value={name}
            onChange={handleNameChange}
            minLength={2}
            required
            maxLength={100}
            placeholder="Tariq Mehmood"
          />
        </label>
        <label>
          Email Address
          <input
            name="email"
            value={email}
            onChange={handleEmailChange}
            required
            type="email"
            maxLength={100}
            placeholder={`name@${schoolDomain}`}
          />
        </label>
        <label>
          Subject / Speciality
          <input name="subject" defaultValue={teacher?.subject} required maxLength={100} placeholder="Mathematics" />
        </label>
        <label>
          Phone Number
          <input name="phone" defaultValue={teacher?.phone} type="tel" maxLength={20} placeholder="03001234567" />
        </label>
        {error && <p role="alert" className="student-error" style={{ color: '#d32f2f' }}>{error}</p>}
        <button className="student-submit" disabled={loading}>
          {loading ? 'Saving...' : teacher ? 'Save Teacher' : 'Add Teacher & Open Timetable'}
        </button>
      </form>
    </dialog>
  )
}
