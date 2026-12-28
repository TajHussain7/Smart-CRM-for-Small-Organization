import ThemePicker from './components/ThemePicker'
import Campus from './components/Campus'
import './landing.css'

const modules = [
  ['School', 'Keep guardian details with each student’s record. Mark attendance, plan classes and check which invoices still need payment.', 'M2 9 12 4l10 5-10 5L2 9Zm4 2v6q6 5 12 0v-6m4-2v8'],
  ['Gym', 'Choose a student, trainer and time for each session. Track completed sessions and check when memberships need renewal.', 'M2 10v4m3-7v10m3-7v4m0-2h8m0-2v4m3-7v10m3-7v4'],
  ['Barber', 'Check a returning client’s preferences before booking. Choose a service and barber, then mark the appointment complete after the visit.', 'M8 8l12 12M8 16 20 4M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
]

const questions = [
  ['Where can I check unpaid fees?', 'Open Fee Management to review invoices and outstanding balances. When a payment comes in, choose Record Payment and select the invoice it belongs to.'],
  ['Who can change reminder timings?', 'The workspace owner can change reminder timings in Notification Settings. Choose how many days before a fee or membership is due, or how many hours before an appointment, to send a reminder.'],
  ['How do I plan a teacher’s week?', 'Open Teacher Management and use the timetable to schedule classes. Check the teacher’s existing lessons before adding a new time slot.'],
  ['Do I need separate logins for the gym and barber?', 'No. Use Gym Management to schedule training and Barber Management to book appointments from the same school workspace.'],
]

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
          <ThemePicker />
          <a href="#login">Sign in</a>
          <a className="home-cta" href="#create-workspace">Sign up</a>
        </div>
      </header>
      <section className="home-hero">
        <div>
          <div className="home-kicker">School management</div>
          <h1>One campus.<br /><em>One workspace.</em></h1>
          <p>Manage student records, fees, gym sessions and barber appointments in one place with Smart CRM.</p>
          <a className="home-cta" href="#create-workspace">
            Sign up
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M3 12h17m-7-7 7 7-7 7" />
            </svg>
          </a>
        </div>
        <Campus />
      </section>
      <section id="about" aria-labelledby="about-heading">
        <h2 id="about-heading">About Smart CRM</h2>
        <p className="home-intro">
          Smart CRM helps small schools coordinate the front office and on-campus services.
          Start the day with the teacher timetable, check upcoming bookings and use reports
          to review fee collections and completed sessions. Workspace owners can also
          set reminder timings for fees, memberships and appointments.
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
            <p>Choose <strong>Add Student</strong> on the dashboard. Enter the student’s class, guardian details and monthly fee, then save the record.</p>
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
