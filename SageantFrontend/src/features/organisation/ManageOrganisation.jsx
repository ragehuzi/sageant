import { useEffect, useMemo, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import { Field, Notice, PasswordInput } from '@/shared/components/form/FormParts.jsx'
import { navigate } from '@/shared/lib/nav.jsx'
import { clearSession, updateSession, useSession } from '@/shared/lib/session.js'
import OrgAvatar from '@/shared/components/OrgAvatar.jsx'
import Leaves from '@/shared/components/Leaves.jsx'
import Icon from '@/shared/components/Icon.jsx'
import ImageCropper from '@/shared/components/ImageCropper.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import { can, isOwner } from '@/shared/lib/access.js'
import LogoMenu from './LogoMenu.jsx'

import {
  cleanWebsite,
  isValidEmail,
  isValidWebsite,
  LOGO_TYPES,
  MAX_LOGO_BYTES,
} from '@/shared/lib/validate.js'
import { updateOrganisation } from './api.js'

// Source images can be big; the cropped square that is uploaded stays under 2 MB.
const MAX_SOURCE_BYTES = 10 * 1024 * 1024
import './ManageOrganisation.css'

// ---------- Small helpers ----------

// A 401 means the session ended: sign out and go to sign in. Otherwise return the message.
function messageOrSignOut(err) {
  if (err.status === 401) {
    clearSession()
    navigate('/signin', { replace: true })
    return ''
  }
  return err.message
}

// Every IANA timezone the browser knows, with the current one always included.
// Each option shows the zone's current UTC offset, e.g. "GMT+5".
function timezoneOptions(current) {
  const all = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['Asia/Karachi', 'UTC']
  const list = current && !all.includes(current) ? [current, ...all] : all
  const now = new Date()
  return list.map((zone) => {
    let hint = ''
    try {
      hint =
        new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'shortOffset' })
          .formatToParts(now)
          .find((p) => p.type === 'timeZoneName')?.value ?? ''
    } catch {
      /* unknown zone or old browser: no offset */
    }
    return { value: zone, label: zone.replace(/_/g, ' ').replace(/\//g, ' / '), hint }
  })
}

// Every currency code the browser knows, with names, and the current one always included.
function currencyOptions(current) {
  const codes = Intl.supportedValuesOf ? Intl.supportedValuesOf('currency') : ['PKR', 'USD', 'EUR', 'GBP', 'AED']
  const list = current && !codes.includes(current) ? [current, ...codes] : codes
  let names
  try {
    names = new Intl.DisplayNames(['en'], { type: 'currency' })
  } catch {
    names = null
  }
  return list.map((code) => ({ value: code, label: names ? `${code} · ${names.of(code)}` : code }))
}

// One settings block: title and help on the left, the form on the right.
function Section({ id, title, description, children }) {
  return (
    <section className="org-section" aria-labelledby={id}>
      <div className="org-section-head">
        <h2 id={id}>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="org-section-body">{children}</div>
    </section>
  )
}

// Save / reset buttons plus the result message for one section.
function Actions({ dirty, saving, onReset, saveLabel = 'Save changes', status }) {
  return (
    <>
      <Notice kind={status?.kind}>{status?.text}</Notice>
      <div className="org-actions">
        {onReset && (
          <button type="button" className="btn btn-quiet" onClick={onReset} disabled={!dirty || saving}>
            Reset
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={!dirty || saving}>
          {saving ? <Busy>Saving</Busy> : saveLabel}
        </button>
      </div>
    </>
  )
}

// ---------- Sections ----------

function ProfileForm({ org, save }) {
  const websiteKnown = org.website !== undefined
  const [name, setName] = useState(org.name ?? '')
  const [website, setWebsite] = useState(org.website ?? '')
  const [removeWebsite, setRemoveWebsite] = useState(false)
  const [logo, setLogo] = useState(null)
  const [logoUrl, setLogoUrl] = useState('')
  const [removeLogo, setRemoveLogo] = useState(false)
  const [rawLogo, setRawLogo] = useState(null) // picked image waiting in the cropper
  const [source, setSource] = useState(null) // the uncropped original, so "Adjust" can re-crop it
  const [adjusting, setAdjusting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null)
  const fileRef = useRef(null)

  // Show the picked file, and free the memory when it changes.
  useEffect(() => {
    if (!logo) return setLogoUrl('')
    const url = URL.createObjectURL(logo)
    setLogoUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [logo])

  const cleaned = cleanWebsite(website)
  const nameChanged = name.trim() !== (org.name ?? '')
  const websiteChanged = websiteKnown ? cleaned !== (org.website ?? '') : cleaned !== ''
  const dirty = nameChanged || websiteChanged || removeWebsite || !!logo || removeLogo
  const hasSavedLogo = !!org.logoStorageKey && !removeLogo

  // A picked image opens the cropper first; the cropped square is what gets uploaded.
  function pickLogo(e) {
    const file = e.target.files?.[0] ?? null
    e.target.value = ''
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) return setStatus({ kind: 'error', text: 'The logo must be a png, jpg or webp image.' })
    if (file.size > MAX_SOURCE_BYTES) return setStatus({ kind: 'error', text: 'That image is too large. Pick one under 10 MB.' })
    setStatus(null)
    setSource(file)
    setRawLogo(file)
  }

  function onCropped(file) {
    setRawLogo(null)
    if (file.size > MAX_LOGO_BYTES) return setStatus({ kind: 'error', text: 'The cropped logo is over 2 MB. Try a simpler image.' })
    setRemoveLogo(false)
    setLogo(file)
  }

  // Re-crop the picked original, or download the saved logo and crop that.
  // The saved logo lives in blob storage, so this needs CORS (GET) allowed there.
  async function adjustLogo() {
    setStatus(null)
    if (source) return setRawLogo(source)
    if (!org.logoUrl) return
    setAdjusting(true)
    try {
      const res = await fetch(org.logoUrl, { mode: 'cors', cache: 'no-store' })
      if (!res.ok) throw new Error()
      const blob = await res.blob()
      const type = LOGO_TYPES.includes(blob.type) ? blob.type : 'image/png'
      const ext = type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png'
      setRawLogo(new File([blob], `logo.${ext}`, { type }))
    } catch {
      setStatus({
        kind: 'error',
        text: "Your saved logo couldn't be opened for editing. Choose it from your files to crop it.",
      })
    } finally {
      setAdjusting(false)
    }
  }

  function clearPicked() {
    setLogo(null)
    setSource(null)
  }

  function reset() {
    setName(org.name ?? '')
    setWebsite(org.website ?? '')
    setRemoveWebsite(false)
    clearPicked()
    setRemoveLogo(false)
    setStatus(null)
  }

  async function onSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return setStatus({ kind: 'error', text: 'Enter your organisation name.' })
    if (!isValidWebsite(cleaned)) return setStatus({ kind: 'error', text: 'Enter a valid website, like myshop.com.' })

    const fields = {}
    if (nameChanged) fields.name = name.trim()
    if (websiteChanged && cleaned) fields.website = cleaned
    if ((websiteChanged && !cleaned && websiteKnown) || removeWebsite) fields.removeWebsite = true
    if (logo) fields.logo = logo
    if (removeLogo) fields.removeLogo = true

    setSaving(true)
    setStatus(null)
    try {
      const result = await save(fields)
      setName(result.name ?? '')
      setWebsite(result.website ?? '')
      setRemoveWebsite(false)
      clearPicked()
      setRemoveLogo(false)
      setStatus({ kind: 'success', text: 'Profile saved.' })
    } catch (err) {
      const text = messageOrSignOut(err)
      if (text) setStatus({ kind: 'error', text })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {rawLogo && <ImageCropper file={rawLogo} onCancel={() => setRawLogo(null)} onDone={onCropped} />}
      <div className="field">
        <span className="field-label-static">Logo</span>
        <div className="org-logo">
          {logoUrl ? (
            <span className="org-logo-tile has-image" aria-hidden="true">
              <img src={logoUrl} alt="" />
            </span>
          ) : (
            <OrgAvatar name={name} logoUrl={removeLogo ? null : org.logoUrl} size="lg" />
          )}
          <div className="org-logo-meta">
            <p className="org-logo-status">
              {logo
                ? `New logo: ${logo.name}`
                : removeLogo
                  ? 'Your logo will be removed when you save.'
                  : hasSavedLogo
                    ? org.logoUrl
                      ? 'This is your current logo.'
                      : 'A logo is saved. The preview appears once the server sends an image link.'
                    : 'No logo yet. Your initials are shown instead.'}
            </p>
            <div className="org-logo-actions">
              <input
                ref={fileRef}
                id="org-logo-input"
                className="sr-only"
                tabIndex={-1}
                aria-label="Logo file"
                type="file"
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                onChange={pickLogo}
              />
              <LogoMenu
                label={logo || hasSavedLogo ? 'Update logo' : 'Add logo'}
                canAdjust={!!logo || (hasSavedLogo && !!org.logoUrl)}
                adjusting={adjusting}
                canRemove={!!logo || hasSavedLogo}
                onChoose={() => fileRef.current?.click()}
                onAdjust={adjustLogo}
                onRemove={() => {
                  clearPicked()
                  if (org.logoStorageKey) setRemoveLogo(true)
                }}
              />
              {logo && (
                <button type="button" className="org-link-btn" onClick={clearPicked}>
                  Undo
                </button>
              )}
              {!logo && removeLogo && (
                <button type="button" className="org-link-btn" onClick={() => setRemoveLogo(false)}>
                  Keep logo
                </button>
              )}
            </div>
            <p className="field-hint">PNG, JPG or WebP, up to 2 MB. Square works best.</p>
          </div>
        </div>
      </div>

      <div className="org-grid">
      <Field label="Organisation name">
        {(id) => (
          <input
            id={id}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="organization"
            maxLength={150}
            required
          />
        )}
      </Field>

      <Field
        label="Website"
        optional
        hint={
          websiteKnown
            ? 'Clear the field and save to remove it.'
            : 'Your saved website is not shown here yet. Type a new one to replace it.'
        }
      >
        {(id) => (
          <input
            id={id}
            type="text"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            autoComplete="url"
            inputMode="url"
            placeholder="yourshop.com"
            maxLength={255}
            disabled={removeWebsite}
          />
        )}
      </Field>
      </div>

      {!websiteKnown && (
        <label className="org-check">
          <input
            type="checkbox"
            checked={removeWebsite}
            onChange={(e) => {
              setRemoveWebsite(e.target.checked)
              if (e.target.checked) setWebsite('')
            }}
          />
          Remove the saved website
        </label>
      )}

      <Actions dirty={dirty} saving={saving} onReset={reset} status={status} />
    </form>
  )
}

function RegionForm({ org, save }) {
  const [timezone, setTimezone] = useState(org.timezone ?? '')
  const [currency, setCurrency] = useState(org.currency ?? '')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null)
  const zones = useMemo(() => timezoneOptions(org.timezone), [org.timezone])
  const currencies = useMemo(() => currencyOptions(org.currency), [org.currency])

  const dirty = timezone !== (org.timezone ?? '') || currency !== (org.currency ?? '')

  async function onSubmit(e) {
    e.preventDefault()
    const fields = {}
    if (timezone !== org.timezone) fields.timezone = timezone
    if (currency !== org.currency) fields.currency = currency
    setSaving(true)
    setStatus(null)
    try {
      const result = await save(fields)
      setTimezone(result.timezone ?? timezone)
      setCurrency(result.currency ?? currency)
      setStatus({ kind: 'success', text: 'Regional settings saved.' })
    } catch (err) {
      const text = messageOrSignOut(err)
      if (text) setStatus({ kind: 'error', text })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="org-grid">
        <Field label="Timezone" hint="Used for order times and reports.">
          {(id) => (
            <SearchSelect
              id={id}
              value={timezone}
              options={zones}
              onChange={setTimezone}
              placeholder="Search city or region"
              emptyText="No timezone matches that."
            />
          )}
        </Field>
        <Field label="Currency" hint="Used for prices and totals.">
          {(id) => (
            <SearchSelect
              id={id}
              value={currency}
              options={currencies}
              onChange={setCurrency}
              placeholder="Search code or name"
              emptyText="No currency matches that."
            />
          )}
        </Field>
      </div>
      <Actions
        dirty={dirty}
        saving={saving}
        status={status}
        onReset={() => {
          setTimezone(org.timezone ?? '')
          setCurrency(org.currency ?? '')
          setStatus(null)
        }}
      />
    </form>
  )
}

function EmailForm({ org, save }) {
  const [email, setEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null)
  const dirty = email.trim() !== '' && currentPassword !== ''

  async function onSubmit(e) {
    e.preventDefault()
    if (!isValidEmail(email)) return setStatus({ kind: 'error', text: 'Enter a valid email address.' })
    if (org.email && email.trim().toLowerCase() === org.email) {
      return setStatus({ kind: 'error', text: 'That is already your sign-in email.' })
    }
    setSaving(true)
    setStatus(null)
    try {
      await save({ email: email.trim(), currentPassword })
      setEmail('')
      setCurrentPassword('')
      setStatus({ kind: 'success', text: 'Email updated. Use it the next time you sign in.' })
    } catch (err) {
      const text = messageOrSignOut(err)
      if (text) setStatus({ kind: 'error', text })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {org.email && (
        <p className="org-current">
          Current email: <strong>{org.email}</strong>
        </p>
      )}
      <Field label="New email">
        {(id) => (
          <input
            id={id}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            inputMode="email"
            maxLength={150}
          />
        )}
      </Field>
      <Field label="Current password" hint="Needed to confirm it's you.">
        {(id) => (
          <PasswordInput
            id={id}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            maxLength={100}
          />
        )}
      </Field>
      <Actions dirty={dirty} saving={saving} status={status} saveLabel="Change email" />
    </form>
  )
}

function PasswordForm({ save }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null)
  const dirty = currentPassword !== '' && password !== '' && confirm !== ''

  async function onSubmit(e) {
    e.preventDefault()
    if (password.length < 8) return setStatus({ kind: 'error', text: 'Your new password must be at least 8 characters.' })
    if (password !== confirm) return setStatus({ kind: 'error', text: 'The new passwords do not match.' })
    if (password === currentPassword) return setStatus({ kind: 'error', text: 'Choose a password different from your current one.' })
    setSaving(true)
    setStatus(null)
    try {
      await save({ password, currentPassword })
      setCurrentPassword('')
      setPassword('')
      setConfirm('')
      setStatus({ kind: 'success', text: 'Password changed.' })
    } catch (err) {
      const text = messageOrSignOut(err)
      if (text) setStatus({ kind: 'error', text })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Field label="Current password">
        {(id) => (
          <PasswordInput
            id={id}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            maxLength={100}
          />
        )}
      </Field>
      <div className="org-grid">
        <Field label="New password" hint="At least 8 characters.">
          {(id) => (
            <PasswordInput
              id={id}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={100}
            />
          )}
        </Field>
        <Field label="Confirm new password">
          {(id) => (
            <PasswordInput
              id={id}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              maxLength={100}
            />
          )}
        </Field>
      </div>
      <Actions dirty={dirty} saving={saving} status={status} saveLabel="Change password" />
    </form>
  )
}

// ---------- Page ----------

const TABS = [
  { id: 'profile', label: 'Profile', icon: 'organisation' },
  { id: 'region', label: 'Regional settings', icon: 'globe' },
  { id: 'security', label: 'Sign-in & security', icon: 'lock' },
]

// The organisation at a glance: logo, name, contact and settings.
function OrgBanner({ org }) {
  const site = org.website ? org.website.replace(/^https?:\/\//i, '').replace(/\/$/, '') : ''
  return (
    <section className="org-banner" aria-label="Your organisation">
      <Leaves className="org-banner-leaves" />
      <OrgAvatar name={org.name} logoUrl={org.logoUrl} size="lg" className="org-banner-avatar" />
      <div className="org-banner-text">
        <h2>{org.name}</h2>
        <p className="org-banner-contact">
          {org.email && <span>{org.email}</span>}
          {site && (
            <a href={org.website} target="_blank" rel="noreferrer">
              {site}
            </a>
          )}
        </p>
        <ul className="org-banner-chips" aria-label="Organisation settings">
          {org.currency && <li>{org.currency}</li>}
          {org.timezone && <li>{org.timezone.replace(/_/g, ' ')}</li>}
          <li>
            <Icon name="check" />
            Active
          </li>
        </ul>
      </div>
    </section>
  )
}

export default function ManageOrganisation() {
  // The app shell fetches GET /me when this page opens; the session updates and so does this page.
  const org = useSession()
  // The organisation's own sign-in email and password belong to the owner only.
  const tabs = isOwner(org) ? TABS : TABS.filter((t) => t.id !== 'security')
  const [chosenTab, setTab] = useState(() => window.location.hash.replace('#', ''))
  const tab = tabs.some((t) => t.id === chosenTab) ? chosenTab : 'profile'
  // Roles with organisation.read but not organisation.update can look but not change.
  const canEdit = can(org, 'organisation', 'update')

  function selectTab(id) {
    setTab(id)
    window.history.replaceState({}, '', `#${id}`)
  }

  // Every section saves through here, so the page, top bar and sidebar stay in sync.
  async function save(fields) {
    // The PATCH response includes a fresh logoUrl (null when the logo was removed).
    const result = await updateOrganisation(org.orgId, fields)
    updateSession({ ...result, logoUrl: result.logoUrl ?? null })
    return result
  }

  return (
    <AppShell
      title="Manage organisation"
      description="Update your organisation's details. Each section saves on its own."
      permission="organisation"
      tabsLabel="Organisation settings"
      tabs={tabs.map((t) => ({
        to: `/organisation#${t.id}`,
        label: t.label,
        icon: t.icon,
        current: t.id === tab,
        onSelect: () => selectTab(t.id),
      }))}
    >
      {org && (
        <>
          <OrgBanner org={org} />

          {!canEdit && (
            <Notice kind="info">Your role can view these details but not change them.</Notice>
          )}

          <fieldset className="org-fieldset" disabled={!canEdit}>
          <div className="org-sections" key={tab}>
            {tab === 'profile' && (
              <Section
                id="org-profile"
                title="Profile"
                description="How your organisation appears across Sageant."
              >
                <ProfileForm org={org} save={save} />
              </Section>
            )}

            {tab === 'region' && (
              <Section
                id="org-region"
                title="Regional settings"
                description="Your local time and the currency your shop sells in."
              >
                <RegionForm org={org} save={save} />
              </Section>
            )}

            {tab === 'security' && (
              <>
                <Section
                  id="org-email"
                  title="Sign-in email"
                  description="The email you use to sign in to Sageant."
                >
                  <EmailForm org={org} save={save} />
                </Section>
                <Section
                  id="org-password"
                  title="Password"
                  description="Use a long password that you don't use anywhere else."
                >
                  <PasswordForm save={save} />
                </Section>
              </>
            )}
          </div>
          </fieldset>
        </>
      )}
    </AppShell>
  )
}
