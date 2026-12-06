import { useEffect, useMemo, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import { Field, Notice, PasswordInput } from '@/shared/components/form/FormParts.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import OrgAvatar from '@/shared/components/OrgAvatar.jsx'
import Icon from '@/shared/components/Icon.jsx'
import ImageCropper from '@/shared/components/ImageCropper.jsx'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { isValidEmail, LOGO_TYPES as PHOTO_TYPES, MAX_LOGO_BYTES as MAX_PHOTO_BYTES } from '@/shared/lib/validate.js'
import { getQueryData, invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import {
  createUser,
  getUser,
  listRoles,
  removeUserPhoto,
  ROLES_KEY,
  updateUser,
  uploadUserPhoto,
  userKey,
  USERS_KEY,
} from './api.js'
import { FormSkeleton } from '@/shared/components/ui/UiParts.jsx'
import { setFlash } from '@/shared/components/ui/uiHelpers.js'

// users: full_name VARCHAR(150) NOT NULL, email VARCHAR(150) NOT NULL (unique everywhere),
// password_hash NOT NULL (API: 8–100 characters), role_id NOT NULL, phone VARCHAR(20) NULL.
const MAX_NAME = 150
const MAX_EMAIL = 150
const MAX_PHONE = 20
const PHONE_RULE = /^[0-9+\-\s()]*$/
const MAX_SOURCE_BYTES = 10 * 1024 * 1024 // picked image; the cropped square must be under 2 MB

const EMPTY = { fullName: '', email: '', password: '', roleId: '', phone: '' }

// Full page to create a user (/team/users/new) or edit one (/team/users/edit?id=5).
// Edit sends only what changed.
export default function UserEditor({ userId }) {
  const editing = userId != null

  // Opening a user from the list: reuse the row already loaded so the form fills instantly.
  useState(() => {
    if (!editing || getQueryData(userKey(userId))) return
    const fromList = getQueryData(USERS_KEY)?.find((u) => u.userId === userId)
    if (fromList) setQueryData(userKey(userId), fromList)
  })
  // Both remembered (shared/lib/cache.js) and refreshed quietly in the background.
  const rolesQ = useQuery(ROLES_KEY, listRoles)
  const userQ = useQuery(editing ? userKey(userId) : null, () => getUser(userId))
  const roles = rolesQ.data ?? null
  const user = editing ? userQ.data ?? null : null
  const loadError = rolesQ.error?.message || (editing && userQ.error?.message) || ''

  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [photo, setPhoto] = useState(null) // cropped File waiting to upload
  const [photoUrl, setPhotoUrl] = useState('')
  const [rawPhoto, setRawPhoto] = useState(null) // picked image waiting in the cropper
  const [removePhoto, setRemovePhoto] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const photoInput = useRef(null)

  // Show the picked photo, and free the memory when it changes.
  useEffect(() => {
    if (!photo) return setPhotoUrl('')
    const url = URL.createObjectURL(photo)
    setPhotoUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function pickPhoto(e) {
    const file = e.target.files?.[0] ?? null
    e.target.value = ''
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return setPhotoError('The photo must be a png, jpg or webp image.')
    if (file.size > MAX_SOURCE_BYTES) return setPhotoError('That image is too large. Pick one under 10 MB.')
    setPhotoError('')
    setRawPhoto(file)
  }

  function onCropped(file) {
    setRawPhoto(null)
    if (file.size > MAX_PHOTO_BYTES) return setPhotoError('The cropped photo is over 2 MB. Try a smaller image.')
    setRemovePhoto(false)
    setPhoto(file)
  }

  const hasSavedPhoto = !!user?.profileImageUrl && !removePhoto
  const shownPhoto = photoUrl || (hasSavedPhoto ? user.profileImageUrl : null)

  // Upload or remove the photo after the user is saved.
  // Returns { user } (fresh data when the photo changed) or { problem } to report.
  async function savePhoto(id) {
    try {
      if (photo) return { user: await uploadUserPhoto(id, photo) }
      if (removePhoto && user?.profileImageUrl) return { user: await removeUserPhoto(id) }
      return {}
    } catch (err) {
      return {
        problem: err.status === 404 || err.status === 405 ? 'the server doesn’t accept profile photos yet' : err.message,
      }
    }
  }

  // Put a saved user into the remembered list and their own entry.
  function remember(saved) {
    if (!saved?.userId) return
    setQueryData(userKey(saved.userId), saved)
    setQueryData(USERS_KEY, (list) => {
      const rest = (list ?? []).filter((u) => u.userId !== saved.userId)
      return [...rest, saved].sort((a, b) => a.fullName.localeCompare(b.fullName))
    })
  }

  // Fill the form once, when the user first arrives (a background refresh won't undo your typing).
  const filled = useRef(false)
  useEffect(() => {
    if (!user || filled.current) return
    filled.current = true
    setForm({ fullName: user.fullName, email: user.email, password: '', roleId: String(user.roleId), phone: user.phone ?? '' })
  }, [user])

  const roleOptions = useMemo(
    () => (roles ?? []).map((r) => ({ value: String(r.roleId), label: r.roleName, hint: r.isSystem ? 'System' : '' })),
    [roles],
  )

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  function problem() {
    if (!form.fullName.trim()) return 'Enter the full name.'
    if (!isValidEmail(form.email.trim())) return 'Enter a valid email address.'
    if (!editing && form.password.length < 8) return 'The password must be at least 8 characters.'
    if (editing && form.password && form.password.length < 8) return 'The new password must be at least 8 characters.'
    if (!form.roleId) return 'Choose a role.'
    if (!PHONE_RULE.test(form.phone)) return 'The phone can have digits, +, -, spaces and brackets.'
    return ''
  }

  async function onSubmit(e) {
    e.preventDefault()
    const p = problem()
    if (p) return setError(p)
    setSaving(true)
    setError('')
    try {
      if (!editing) {
        const body = {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          roleId: Number(form.roleId),
        }
        if (form.phone.trim()) body.phone = form.phone.trim()
        const created = await createUser(body)
        const photoResult = await savePhoto(created.userId)
        remember(photoResult.user ?? created)
        if (photoResult.problem)
          setFlash(`${created.fullName} added, but the photo wasn’t saved: ${photoResult.problem}.`, 'error')
        else setFlash(`${created.fullName} added.`)
      } else {
        const body = {}
        if (form.fullName.trim() !== user.fullName) body.fullName = form.fullName.trim()
        if (form.email.trim().toLowerCase() !== user.email) body.email = form.email.trim()
        if (Number(form.roleId) !== user.roleId) body.roleId = Number(form.roleId)
        if (form.phone.trim() !== (user.phone ?? '')) body.phone = form.phone.trim() // "" clears it
        if (form.password) body.password = form.password
        const updated = Object.keys(body).length ? await updateUser(user.userId, body) : null
        const photoResult = await savePhoto(user.userId)
        remember(photoResult.user ?? updated)
        const name = form.fullName.trim()
        if (photoResult.problem) setFlash(`${name} saved, but the photo wasn’t: ${photoResult.problem}.`, 'error')
        else if (updated || photo || removePhoto) setFlash(`${name} saved.`)
      }
      invalidate(USERS_KEY) // quietly re-check the list with the server
      navigate('/team/users')
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }


  if (loadError) {
    return (
      <div className="team-tab">
        <div className="team-card ui-state ui-state--error" role="alert">
          <p>{loadError}</p>
          <button type="button" className="btn btn-outline btn-small" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (!roles || (editing && !user)) {
    return (
      <div className="team-tab" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={6} />
      </div>
    )
  }

  if (!roles.length) {
    return (
      <div className="team-tab">
        <section className="team-card ui-state">
          <strong>Create a role first</strong>
          <p>Every user needs a role, which decides what they can see. Start with one like Manager or Cashier.</p>
          <Link to="/team/roles" className="btn btn-primary btn-small">
            Go to roles
          </Link>
        </section>
      </div>
    )
  }

  const previewName = form.fullName.trim() || 'New user'
  const previewRole = roleOptions.find((o) => o.value === form.roleId)?.label

  return (
    <div className="team-tab">
      <div className="team-editor">
        <section className="team-card" aria-labelledby="user-form-title">
          <form onSubmit={onSubmit} noValidate>
            {rawPhoto && (
              <ImageCropper
                file={rawPhoto}
                shape="circle"
                title="Crop the photo"
                hint="Drag to move. Zoom so the face sits inside the circle."
                doneLabel="Use this photo"
                onCancel={() => setRawPhoto(null)}
                onDone={onCropped}
              />
            )}

            <div className="ui-record-head">
              <div className="team-photo">
                <OrgAvatar name={previewName} logoUrl={shownPhoto} size="lg" className="team-photo-avatar" />
                <div className="team-photo-side">
                  <h2 id="user-form-title" className="ui-record-name">
                    {editing ? form.fullName.trim() || user.fullName : form.fullName.trim() || 'New user'}
                  </h2>
                  <p className="ui-record-sub">
                    {editing
                      ? 'Change only what you need, then save.'
                      : 'They sign in as a team member with this email and password.'}
                  </p>
                  <div className="team-photo-actions">
                    <input
                      ref={photoInput}
                      className="sr-only"
                      type="file"
                      tabIndex={-1}
                      aria-label="Profile photo file"
                      accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                      onChange={pickPhoto}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-small"
                      onClick={() => photoInput.current?.click()}
                    >
                      <Icon name="upload" />
                      {shownPhoto ? 'Change photo' : 'Add photo'}
                    </button>
                    {photo && (
                      <button type="button" className="ui-link-btn" onClick={() => setPhoto(null)}>
                        Undo
                      </button>
                    )}
                    {!photo && hasSavedPhoto && (
                      <button
                        type="button"
                        className="ui-link-btn ui-link-btn--danger"
                        onClick={() => setRemovePhoto(true)}
                      >
                        Remove photo
                      </button>
                    )}
                    {!photo && removePhoto && (
                      <button type="button" className="ui-link-btn" onClick={() => setRemovePhoto(false)}>
                        Keep photo
                      </button>
                    )}
                  </div>
                  <p className="field-hint">
                    {removePhoto
                      ? 'The photo will be removed when you save.'
                      : 'Photo (optional): PNG, JPG or WebP, cropped to a circle. Without one, initials are shown.'}
                  </p>
                </div>
              </div>
              <Notice kind="error">{photoError}</Notice>
            </div>

            <h3 className="ui-fsec">Details</h3>
            <div className="team-grid">
              <Field label="Full name">
                {(id) => (
                  <input
                    id={id}
                    type="text"
                    value={form.fullName}
                    onChange={set('fullName')}
                    maxLength={MAX_NAME}
                    autoComplete="off"
                    placeholder="For example, Ali Khan"
                    autoFocus
                    required
                  />
                )}
              </Field>
              <Field label="Role">
                {(id) => (
                  <SearchSelect
                    id={id}
                    value={form.roleId}
                    options={roleOptions}
                    onChange={set('roleId')}
                    chooseText="Choose a role"
                    placeholder="Search roles"
                    emptyText="No role matches that."
                  />
                )}
              </Field>
            </div>

            <h3 className="ui-fsec">Sign-in &amp; contact</h3>
            <div className="team-grid">
              <Field label="Email" hint="Used to sign in. Must not be used by any other Sageant user.">
                {(id) => (
                  <input
                    id={id}
                    type="email"
                    inputMode="email"
                    value={form.email}
                    onChange={set('email')}
                    maxLength={MAX_EMAIL}
                    autoComplete="off"
                    placeholder="ali@yourshop.com"
                    required
                  />
                )}
              </Field>
              <Field label="Contact number" optional>
                {(id) => (
                  <input
                    id={id}
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={set('phone')}
                    maxLength={MAX_PHONE}
                    placeholder="+92 300 1234567"
                    autoComplete="off"
                  />
                )}
              </Field>
              <Field label={editing ? 'New password' : 'Password'} optional={editing} hint={editing ? 'At least 8 characters. Leave empty to keep the current one.' : 'At least 8 characters.'}>
                {(id) => (
                  <PasswordInput
                    id={id}
                    value={form.password}
                    onChange={set('password')}
                    autoComplete="new-password"
                    maxLength={100}
                  />
                )}
              </Field>
            </div>
            <Notice kind="error">{error}</Notice>
            <div className="ui-row-actions">
              <Link to="/team/users" className="btn btn-quiet">
                Cancel
              </Link>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <Busy>Saving</Busy> : editing ? 'Save changes' : 'Create user'}
              </button>
            </div>
          </form>
        </section>

        {/* Live preview of the card this user gets in the list */}
        <aside className="team-editor-preview" aria-label="Card preview">
          <p className="team-editor-preview-label">Preview</p>
          <article className="team-ucard">
            <OrgAvatar name={previewName} logoUrl={shownPhoto} size="xl" className="team-ucard-photo" />
            <h3>{previewName}</h3>
            <span className="team-ucard-role">
              <Icon name="shield" />
              {previewRole ?? 'No role yet'}
            </span>
            <dl className="team-ucard-info">
              <div>
                <dt>Email</dt>
                <dd>{form.email.trim() || '—'}</dd>
              </div>
              <div>
                <dt>Contact</dt>
                <dd>{form.phone.trim() || 'Not added'}</dd>
              </div>
            </dl>
          </article>
        </aside>
      </div>
    </div>
  )
}
