import { useState } from 'react'
import { monthlyTuition, studentGrades } from './dashboard/student-fields'
import './landing.css'

const modules = [
  ['School', 'Keep guardian details with each student’s record. Mark attendance, plan classes and check which invoices still need payment.', 'M2 9 12 4l10 5-10 5L2 9Zm4 2v6q6 5 12 0v-6m4-2v8'],
  ['Gym', 'Choose a student, trainer and time for each session. Track completed sessions and check when memberships need renewal.', 'M2 10v4m3-7v10m3-7v4m0-2h8m0-2v4m3-7v10m3-7v4'],
  ['Barber', 'Find a student by name or ID, set up their cutting profile and book a time with the barber.', 'M8 8l12 12M8 16 20 4M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
]

const questions = [
  ['Where can I check unpaid fees?', 'Open Fee Management to review invoices and outstanding balances. When a payment comes in, choose Record Payment and select the invoice it belongs to.'],
  ['Who can change reminder timings?', 'The workspace owner can change reminder timings in Notification Settings. Choose how many days before a fee or membership is due, or how many hours before an appointment, to send a reminder.'],
  ['How do I plan a teacher’s week?', 'Open Teacher Management and use the timetable to schedule classes. Check the teacher’s existing lessons before adding a new time slot.'],
  ['Do I need separate logins for the gym and barber?', 'No. Use Gym Management to schedule training and Barber Management to book appointments from the same school workspace.'],
]

function rupees(amount) {
  return 'Rs. ' + Number(amount).toLocaleString('en-PK')
}

function FeeExample() {
  const [grade, setGrade] = useState('1st')
  const [kinship, setKinship] = useState(false)
  const { baseTuition, discountAmount, fixedFee } = monthlyTuition(grade, kinship)

  return (
    <section className="fee-sheet" aria-labelledby="fee-heading">
      <h2 id="fee-heading">Monthly fee calculator</h2>
      <p>Choose a class to see what a family would pay.</p>
      <label className="fee-grade">
        Class
        <select value={grade} onChange={event => setGrade(event.target.value)}>
          {studentGrades.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label className="fee-kinship">
        <input type="checkbox" checked={kinship} onChange={event => setKinship(event.target.checked)} />
        Sibling discount (10%)
      </label>
      <dl aria-live="polite">
        <div><dt>Tuition</dt><dd>{rupees(baseTuition)}</dd></div>
        <div><dt>Discount</dt><dd>{discountAmount > 0 && '− '}{rupees(discountAmount)}</dd></div>
        <div><dt>Monthly total</dt><dd>{rupees(fixedFee)}</dd></div>
      </dl>
      <small>Tuition only. Admission and term fees are separate.</small>
    </section>
  )
}

export default function Landing() {
  return (
    <main className="crm-home">
      <header>
        <div className="home-brand">
          <img src="/crm-logo.png" width="42" height="42" alt="" />
          Smart CRM
        </div>
        <nav aria-label="Main">
          <button type="button" onClick={() => document.getElementById('about').scrollIntoView()}>About</button>
          <button type="button" onClick={() => document.getElementById('guide').scrollIntoView()}>Getting started</button>
          <button type="button" onClick={() => document.getElementById('faq').scrollIntoView()}>FAQs</button>
        </nav>
        <div className="home-actions">
          <a href="#login">Sign in</a>
          <a className="home-cta" href="#create-workspace">Sign up</a>
        </div>
      </header>
      <section className="home-hero">
        <div>
          <div className="home-kicker">For school administrators</div>
          <h1>Keep track of the<br /><em>school day.</em></h1>
          <p>When a parent asks about a fee, find the invoice while they’re still at the desk. Smart CRM keeps student records, payments and class schedules together.</p>
          <a className="home-cta" href="#create-workspace">
            Set up your school
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M3 12h17m-7-7 7 7-7 7" />
            </svg>
          </a>
        </div>
        <FeeExample />
      </section>
      <section id="about" aria-labelledby="about-heading">
        <h2 id="about-heading">About Smart CRM</h2>
        <p className="home-intro">
          Start with a student’s admission. Their class sets the tuition amount,
          and their details are ready when you need to arrange a gym session or a haircut.
        </p>
        <div className="home-modules">
          {modules.map(([title, description, path]) => (
            <article key={title}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={path} />
              </svg>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="guide" className="home-guide" aria-labelledby="guide-heading">
        <div>
          <div className="home-kicker">Getting started</div>
          <h2 id="guide-heading">From sign up to your first invoice</h2>
          <a className="home-cta" href="#create-workspace">Create your workspace</a>
        </div>
        <ol>
          <li>
            <h3>Set up your school</h3>
            <p>Sign up with your school name and account details. Enter the code sent to your email to verify your account.</p>
          </li>
          <li>
            <h3>Add your first student</h3>
            <p>Choose <strong>Add Student</strong> on the dashboard. Choose a class to see the monthly tuition. Enter the guardian’s details and tick the sibling discount if it applies.</p>
          </li>
          <li>
            <h3>Generate the invoice</h3>
            <p>Open <strong>Fee Management</strong> and choose <strong>Generate Invoices</strong>. Select the month and year. This creates an invoice for every student who doesn’t already have one for that month.</p>
          </li>
        </ol>
      </section>

      <section id="faq" className="home-faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading">Frequently asked questions</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  )
}
