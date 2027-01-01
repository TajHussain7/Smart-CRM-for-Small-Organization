import Icon from './components/Icon'
import './landing.css'

// Screens of the real app, filled with a sample school.
const problems = [
  {
    image: 'fees',
    alt: 'Fee Management: invoices with amount due, paid, balance and status for each student',
    before: 'A parent asks what they owe, and someone searches the register.',
    title: 'Know who has paid and who has not',
    text: 'Invoices for all students are created on the 1st of every month. Record full or part payments and the balance updates. Filter by class or status to see what is still open.',
  },
  {
    image: 'attendance',
    alt: 'Attendance: class totals, a Mark all present button, and present, absent, late and leave for each student',
    before: 'Every name is ticked by hand, and parents hear about an absence late.',
    title: 'Mark a whole class in a few taps',
    text: 'Mark everyone present, then change only the students who are absent, late or on leave. After you save, the guardian of an absent student is sent a message.',
  },
  {
    image: 'alerts',
    alt: 'Alerts: fee reminders sent to guardians with the invoice, amount and due date',
    before: 'Somebody has to remember to call about each fee.',
    title: 'Reminders go out on their own',
    text: 'Guardians are reminded before a fee is due and again if it is overdue. Gym renewals and appointments get reminders too. You choose the timing, and WhatsApp, email or both.',
  },
  {
    image: 'reports',
    alt: 'Reports: collected, billed and outstanding amounts with fees by class',
    before: 'Totals are added up by hand at the end of the month.',
    title: 'See the month’s figures at any time',
    text: 'Check what was billed, collected and is still outstanding, class by class, for the period you pick. Print the report or export it to CSV.',
  },
]

const facilities = [
  {
    image: 'gym',
    alt: 'Gym Management: training sessions with student, trainer, time and status',
    title: 'Gym',
    text: 'Enrol students as members, book training sessions with a coach and renew memberships before they expire.',
  },
  {
    image: 'barber',
    alt: 'Barber Management: student appointments with time, barber and status',
    title: 'Barber',
    text: 'Book haircuts for students whose fee for that month is paid. You are warned if the student or the barber is already booked.',
  },
]

const extras = [
  ['students', 'Student records', 'Class, section, guardian contact, fee summary and notes on one profile.'],
  ['calendar', 'Teacher timetables', 'Plan the week. A class that clashes with another lesson is refused.'],
  ['tasks', 'Teacher attendance', 'Mark your staff present, absent, late or on leave each day.'],
  ['alerts', 'Message log', 'See which reminders were sent or failed, and retry the failed ones.'],
  ['search', 'Assistant', 'Ask “Which invoices are pending or overdue?” and get the answer from your records.'],
  ['lock', 'Separate workspaces', 'Your records stay in your workspace. Other schools cannot open them.'],
]

const steps = [
  ['Create your workspace', 'Sign up with your school name and email, then enter the code we send you.'],
  ['Add students and teachers', 'Choose a class and the monthly tuition is filled in. Add the guardian’s contact so reminders can reach them.'],
  ['Generate the first invoices', 'Open Fee Management and create this month’s invoices. From next month they are created for you on the 1st.'],
]

const questions = [
  ['Is this only for schools?', 'It is built around a school and its students. Gym and Barber are facilities for the same students, so they share one list of names and fees.'],
  ['Do the gym and barber need separate logins?', 'No. School, Gym and Barber open from the same menu in the same workspace.'],
  ['Who decides when reminders are sent?', 'The workspace owner, in Notification Settings. You can change the days or hours before, or turn WhatsApp or email off for each kind of reminder.'],
  ['What happens when the trial or plan ends?', 'The modules close, but your records are kept. They open again when the plan is activated or renewed.'],
  ['Can I use it on a phone?', 'Yes. The website adjusts to a phone screen, and the mobile app uses the same login and the same records.'],
]

const sections = [
  ['solves', 'What it solves'],
  ['included', 'What’s included'],
  ['plans', 'Plans'],
  ['faq', 'FAQs'],
]

const supportEmail = 'hello@smartcrmsolutions.tech'

function scrollTo(id) {
  document.getElementById(id).scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  })
}

function Screen({ image, alt }) {
  return (
    <picture>
      <source media="(max-width: 600px)" srcSet={`/landing/${image}-sm.webp`} width="780" height="860" />
      <img src={`/landing/${image}.webp`} width="1284" height="810" alt={alt} loading="lazy" />
    </picture>
  )
}

export default function Landing() {
  return (
    <div className="crm-home">
      <header>
        <a className="home-brand" href="#" onClick={event => { event.preventDefault(); window.scrollTo(0, 0) }}>
          <img src="/logo.png" width="42" height="42" alt="" />
          Smart CRM
        </a>
        <nav aria-label="Main">
          {sections.map(([id, label]) => <button type="button" key={id} onClick={() => scrollTo(id)}>{label}</button>)}
        </nav>
        <div className="home-actions">
          <a href="#login">Sign in</a>
          <a className="home-cta" href="#create-workspace">Sign up</a>
        </div>
      </header>

      <main>
        <section className="home-hero">
          <h1>Your school’s fees, attendance and classes in one place</h1>
          <div>
            <p>
              Smart CRM replaces the fee register, the attendance sheet and the appointment diary.
              Open it and see who has paid, who is absent and what is booked today.
            </p>
            <div className="home-hero-actions">
              <a className="home-cta" href="#create-workspace">Start 14-day free trial</a>
              <button type="button" onClick={() => scrollTo('solves')}>See what it solves</button>
            </div>
          </div>
          <img className="home-overview" src="/landing/overview.webp" width="1920" height="1185" fetchPriority="high"
            alt="Workspace Overview: total students, monthly collection, pending invoices, today’s classes, fee revenue and student growth" />
        </section>

        <section id="solves" aria-labelledby="solves-heading">
          <h2 id="solves-heading">What it solves at the front desk</h2>
          {problems.map(({ image, alt, before, title, text }) => (
            <article className="home-problem" key={image}>
              <div>
                <p className="home-before"><strong>Without it</strong> {before}</p>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <Screen image={image} alt={alt} />
            </article>
          ))}
        </section>

        <section id="included" aria-labelledby="included-heading">
          <h2 id="included-heading">Gym and barber, for the same students</h2>
          <div className="home-facilities">
            {facilities.map(({ image, alt, title, text }) => (
              <article key={image}>
                <Screen image={image} alt={alt} />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
          <h2>Also in every workspace</h2>
          <ul className="home-extras">
            {extras.map(([icon, title, text]) => (
              <li key={title}>
                <Icon name={icon} size={24} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-mobile" aria-labelledby="mobile-heading">
          <div>
            <h2 id="mobile-heading">Use it away from the desk</h2>
            <p>
              The mobile app opens the same workspace. Mark attendance in the classroom,
              check a fee at the gate and see today’s classes on your way in.
            </p>
          </div>
          <div className="home-phones">
            <img src="/landing/phone-home.webp" width="624" height="1280" loading="lazy"
              alt="Mobile app home: revenue this month, pending fees, classes today and quick actions" />
            <img src="/landing/phone-attendance.webp" width="624" height="1280" loading="lazy"
              alt="Mobile app teacher attendance with every teacher marked present" />
          </div>
        </section>

        <section className="home-start" aria-labelledby="start-heading">
          <h2 id="start-heading">From sign up to your first invoice</h2>
          <ol>
            {steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </section>

        <section id="plans" aria-labelledby="plans-heading">
          <h2 id="plans-heading">Try everything first, then pay by the month</h2>
          <div className="home-plans">
            <article>
              <h3>Free trial</h3>
              <strong>14 days</strong>
              <p>School, Gym and Barber are all open from the day you sign up.</p>
              <a className="home-cta" href="#create-workspace">Start free trial</a>
            </article>
            <article>
              <h3>Basic</h3>
              <strong>Monthly</strong>
              <p>
                The same modules, from the 1st to the last day of each month. We remind you before it ends.
                The current price is shown under Subscription once you sign in.
              </p>
            </article>
          </div>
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

      <footer>
        <div className="home-footer">
          <section aria-labelledby="help-heading">
            <h2 id="help-heading">Need help getting started?</h2>
            <p>Write to us about setting up your school, your plan or a problem you have run into.</p>
            <a href={'mailto:' + supportEmail}>{supportEmail}</a>
          </section>
          <nav aria-label="Footer">
            <h3>On this page</h3>
            {sections.map(([id, label]) => <button type="button" key={id} onClick={() => scrollTo(id)}>{label}</button>)}
          </nav>
          <section aria-labelledby="modules-heading">
            <h3 id="modules-heading">In the CRM</h3>
            <ul>
              {['Students and teachers', 'Attendance and timetables', 'Fees and reports', 'Gym and barber', 'WhatsApp and email reminders']
                .map(item => <li key={item}>{item}</li>)}
            </ul>
          </section>
        </div>
        <div className="home-legal">
          <p>© {new Date().getFullYear()} Smart CRM</p>
        </div>
      </footer>
    </div>
  )
}
