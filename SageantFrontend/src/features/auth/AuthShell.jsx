// form.css must load before AuthSplit.css, which refines some of its rules.
import '@/shared/components/form/form.css'
import './AuthSplit.css'
import { Link } from '@/shared/lib/nav.jsx'
import logoApp2x from '@/shared/assets/logo/logo-app-h2x.png'
import logoApp3x from '@/shared/assets/logo/logo-app-h3x.png'

// Soft leaf shapes, echoing the leaf in the Sageant logo. Decoration only.
function Leaves() {
  return (
    <svg className="split-leaves" viewBox="0 0 480 420" aria-hidden="true">
      <path className="leaf-a" d="M-20 420 C 20 220, 170 60, 420 40 C 430 250, 300 400, -20 420 Z" />
      <path className="leaf-b" d="M180 440 C 200 320, 300 230, 500 220 C 500 340, 400 430, 180 440 Z" />
    </svg>
  )
}

function Brand() {
  return (
    <Link to="/" className="split-brand" aria-label="Sageant home">
      <img
        src={logoApp2x}
        srcSet={`${logoApp2x} 2x, ${logoApp3x} 3x`}
        height="48"
        alt="Sageant"
      />
    </Link>
  )
}

// Two columns: a warm brand panel (left) and the form (right).
// On phones the panel shrinks to just the brand bar.
export default function AuthShell({ panel, note, children }) {
  return (
    <div className="auth-split">
      <aside className="split-panel">
        <Leaves />
        <Brand />
        <Link to="/" className="split-back-mobile">
          Home
        </Link>
        <div className="split-panel-body">{panel}</div>
        {note && <p className="split-note">{note}</p>}
      </aside>

      <main className="split-main">
        <Link to="/" className="split-back">
          <span aria-hidden="true">←</span> Back to home
        </Link>
        <div className="split-form">{children}</div>
      </main>
    </div>
  )
}
