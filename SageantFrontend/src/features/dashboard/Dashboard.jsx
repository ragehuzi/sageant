import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can, isOwner, whoIs } from '@/shared/lib/access.js'
import './Dashboard.css'

// First signed-in screen. Empty for now, with a short getting-started list.
// (The app shell checks the session and refreshes the account details.)
export default function Dashboard() {
  const session = useSession()
  const owner = isOwner(session)
  const canManage = can(session, 'organisation')
  const welcome = session ? `Welcome back, ${owner ? session.name : whoIs(session).name}.` : undefined

  return (
    <AppShell title="Dashboard" description={welcome}>
      <section className="dash-empty">
        <span className="dash-empty-mark" aria-hidden="true">
          <Icon name="dashboard" />
        </span>
        <h2>Nothing to show yet</h2>
        <p>
          {owner
            ? 'Your orders, stock and agent runs will appear here once your tools are connected. Connecting tools is coming soon.'
            : `The parts of ${session?.name ?? 'your organisation'} your role can see will appear here once tools are connected.`}
        </p>
      </section>

      {owner && (
        <section className="dash-start" aria-labelledby="dash-start-title">
          <h2 id="dash-start-title">Getting started</h2>
          <ol>
            <li className="dash-step--done">
              <span className="dash-step-mark">
                <Icon name="check" />
              </span>
              <span className="dash-step-text">
                <strong>Create your organisation</strong>
                <span>Done. Your workspace is ready.</span>
              </span>
            </li>
            <li>
              <span className="dash-step-mark">2</span>
              <span className="dash-step-text">
                <strong>Check your organisation details</strong>
                <span>Name, logo, website, timezone and currency.</span>
              </span>
              {canManage && (
                <Link to="/organisation" className="btn btn-outline btn-small dash-step-action">
                  Open
                </Link>
              )}
            </li>
            <li className="dash-step--later">
              <span className="dash-step-mark">
                <Icon name="plug" />
              </span>
              <span className="dash-step-text">
                <strong>Connect Shopify, WhatsApp and email</strong>
                <span>So the agents can start working for you.</span>
              </span>
              <span className="dash-badge">Coming soon</span>
            </li>
          </ol>
        </section>
      )}
    </AppShell>
  )
}
