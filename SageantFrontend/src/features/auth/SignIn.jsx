import { useEffect, useMemo, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import AuthShell from './AuthShell.jsx'
import Tips from './Tips.jsx'
import { Field, Notice, PasswordInput } from '@/shared/components/form/FormParts.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import OrgAvatar from '@/shared/components/OrgAvatar.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { SignInPanel } from './AuthPanels.jsx'
import { Link, navigate, preload } from '@/shared/lib/nav.jsx'
import { listOrganisations, login, loginUser } from './api.js'
import { getSession } from '@/shared/lib/session.js'

// The last organisation a team member picked, so they don't search every time.
const LAST_ORG_KEY = 'sageant.lastOrg'

function readLastOrg() {
  try {
    return localStorage.getItem(LAST_ORG_KEY) ?? ''
  } catch {
    return ''
  }
}

function rememberOrg(orgId) {
  try {
    localStorage.setItem(LAST_ORG_KEY, String(orgId))
  } catch {
    /* storage blocked: they pick again next time */
  }
}

const MODES = [
  { id: 'owner', label: 'Organisation owner', icon: 'organisation' },
  { id: 'team', label: 'Team member', icon: 'team' },
]

const TIPS = {
  owner: [
    'Use the email you registered your organisation with.',
    'Passwords are case-sensitive.',
    'On a shared device? Sign out when you are done.',
  ],
  team: [
    'Pick the organisation you work for, then use the email your owner added you with.',
    'What you can see depends on your role.',
    'Forgot your password? Ask your organisation owner to reset it.',
  ],
}

export default function SignIn() {
  const params = new URLSearchParams(window.location.search)
  const justCreated = params.get('created') === '1'
  const logoFailed = params.get('note') === 'logo'

  const [mode, setMode] = useState(params.get('as') === 'team' ? 'team' : 'owner')
  const [orgId, setOrgId] = useState(readLastOrg)
  const [orgs, setOrgs] = useState(null) // null = not loaded yet
  const [orgsError, setOrgsError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Already signed in: go straight to the dashboard. Otherwise fetch the dashboard's code
  // while the person types, so it opens instantly after signing in.
  useEffect(() => {
    if (getSession()) navigate('/dashboard', { replace: true })
    else preload('/dashboard')
  }, [])

  // Load the organisation list the first time "Team member" is chosen.
  useEffect(() => {
    if (mode !== 'team' || orgs) return
    let live = true
    listOrganisations()
      .then((list) => live && setOrgs(list))
      .catch((err) => {
        if (!live) return
        setOrgs([])
        setOrgsError(
          err.status === 404 || err.status === 405 ?"Team sign-in isn't switched on yet. Ask your organisation owner." : err.message,
        )
      })
    return () => {
      live = false
    }
  }, [mode, orgs])

  const orgOptions = useMemo(
    () =>
      (orgs ?? []).map((o) => ({
        value: String(o.orgId),
        label: o.name,
        media: <OrgAvatar name={o.name} logoUrl={o.logoUrl} size="sm" />,
      })),
    [orgs],
  )
  // Forget a remembered organisation that is no longer listed.
  const chosenOrg = orgOptions.some((o) => o.value === orgId) ? orgId : ''

  function switchMode(next) {
    setMode(next)
    setError('')
    const url = next === 'team' ? '/signin?as=team' : '/signin'
    window.history.replaceState({}, '', url)
  }

  // Arrow keys move between the two choices (radio-group behaviour).
  function onModeKey(e) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const next = mode === 'owner' ? 'team' : 'owner'
    switchMode(next)
    document.getElementById(`signin-mode-${next}`)?.focus()
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (mode === 'team' && !chosenOrg) return setError('Choose your organisation.')
    if (!email.trim() || !password) return setError('Enter your email and password.')
    setLoading(true)
    try {
      if (mode === 'team') {
        await loginUser(Number(chosenOrg), email.trim(), password)
        rememberOrg(chosenOrg)
      } else {
        await login(email.trim(), password)
      }
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const team = mode === 'team'

  return (
    <AuthShell panel={<SignInPanel />} note="The example run above is a sample, not your data.">
      <h1>Welcome back</h1>
      <p className="form-sub form-sub--note">
        {team ? 'Sign in to the organisation you work for.' : 'Sign in to your organisation.'}
      </p>

      {justCreated && (
        <Notice kind="success">
          Your organisation is created. Sign in to continue.
          {logoFailed && ' The logo upload failed, so you can add it later.'}
        </Notice>
      )}

      <div className="signin-modes" role="radiogroup" aria-label="Sign in as" onKeyDown={onModeKey}>
        {MODES.map((m) => (
          <button
            key={m.id}
            id={`signin-mode-${m.id}`}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            tabIndex={mode === m.id ? 0 : -1}
            className="signin-mode"
            onClick={() => switchMode(m.id)}
          >
            <Icon name={m.icon} />
            {m.label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} noValidate key={mode}>
        {team && (
          <Field label="Organisation">
            {(id) => (
              <>
                <SearchSelect
                  id={id}
                  value={chosenOrg}
                  options={orgOptions}
                  onChange={setOrgId}
                  disabled={!orgs || !!orgsError}
                  chooseText={orgs ? 'Choose your organisation' : 'Loading organisations…'}
                  placeholder="Search organisations"
                  emptyText="No organisation matches that."
                />
                {orgsError && <p className="field-hint signin-org-error">{orgsError}</p>}
              </>
            )}
          </Field>
        )}

        <Field label={team ? 'Your email' : 'Email'}>
          {(id) => (
            <input
              id={id}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              placeholder={team ? 'you@example.com' : 'you@yourshop.com'}
              autoFocus={!team}
              required
            />
          )}
        </Field>

        <Field label="Password">
          {(id) => (
            <PasswordInput
              id={id}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          )}
        </Field>

        <Notice kind="error">{error}</Notice>

        <button
          type="submit"
          className="btn btn-primary btn-large form-submit"
          disabled={loading || (team && !!orgsError)}
        >
          {loading ? <Busy>Signing in</Busy> : 'Sign in'}
        </button>
      </form>

      <p className="form-switch">
        {team ? (
          <>Not on a team yet? Your organisation owner adds you.</>
        ) : (
          <>
            New to Sageant? <Link to="/create-organisation">Create your organisation</Link>
          </>
        )}
      </p>

      <Tips items={TIPS[mode]} />
    </AuthShell>
  )
}
