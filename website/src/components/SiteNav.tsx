import { Link, NavLink } from 'react-router-dom'
import './site.css'

export function SiteNav({ onInk = false }: { onInk?: boolean }) {
  return (
    <header className={`sitenav ${onInk ? 'sitenav-ink' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      <Link to="/" className="sitenav-mark" aria-label="Who should the bank call? Home">
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><g fill="currentColor" opacity=".55"><circle cx="6" cy="6" r="2.4"/><circle cx="16" cy="6" r="2.4"/><circle cx="26" cy="6" r="2.4"/><circle cx="6" cy="16" r="2.4"/><circle cx="26" cy="16" r="2.4"/><circle cx="6" cy="26" r="2.4"/><circle cx="16" cy="26" r="2.4"/><circle cx="26" cy="26" r="2.4"/></g><circle cx="16" cy="16" r="3.8" fill="var(--yellow)"/></svg>
        <span>Who should the bank call?</span>
      </Link>
      <nav aria-label="Main">
        <NavLink to="/explore">Explore</NavLink>
        <NavLink to="/learn">Learn</NavLink>
        <a href="/present" className="sitenav-present">Present</a>
      </nav>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="sitefoot on-ink">
      <div className="page sitefoot-in">
        <p><strong>BA810 Supervised Machine Learning, Team B1-09.</strong> Adham Elkhouly, Juan Duque, Pushan Parihar. Boston University Questrom School of Business, Fall 2026.</p>
        <p className="soft">Data: Moro, Cortez &amp; Rita (2014), UCI Bank Marketing. Every figure comes from the team's Phase II notebook and deck; nothing on this site was re-run or estimated.</p>
        <nav aria-label="Footer"><Link to="/explore">Explore the project</Link><Link to="/learn">Learn the project</Link><a href="/present">Start presentation</a><Link to="/credits">Sources and credits</Link></nav>
      </div>
    </footer>
  )
}
