// Same rules as the API, so people see problems before anything is sent.

// Logo: png, jpg or webp, up to 2 MB.
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const MAX_LOGO_BYTES = 2 * 1024 * 1024

// Let people type "myshop.com"; the API wants a full address.
export function cleanWebsite(value) {
  const v = value.trim()
  if (!v) return ''
  return /^https?:\/\//i.test(v) ? v : `https://${v}`
}

export function isValidWebsite(value) {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.hostname.includes('.')
  } catch {
    return false
  }
}

export function isValidEmail(value) {
  return /^\S+@\S+\.\S+$/.test(value.trim())
}
