import ThemePicker from './components/ThemePicker'
import Campus from './components/Campus'
import './landing.css'

const modules = [
  ['School', 'Admit students, mark attendance and follow up on unpaid fees.', 'M2 9 12 4l10 5-10 5L2 9Zm4 2v6q6 5 12 0v-6m4-2v8'],
  ['Gym', 'Schedule training with a member of staff and track each session.', 'M2 10v4m3-7v10m3-7v4m0-2h8m0-2v4m3-7v10m3-7v4'],
  ['Barber', 'Keep client preferences handy, book appointments and record completed services.', 'M8 8l12 12M8 16 20 4M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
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
          <ThemePicker />
          <a href="#login">Sign in</a>
          <a className="home-cta" href="#create-workspace">Sign up</a>
        </nav>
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
    </main>
  )
}
