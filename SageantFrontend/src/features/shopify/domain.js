// A store address is "my-store.myshopify.com": lower case, letters, digits and hyphens, then .myshopify.com.

// "https://My-Store.myshopify.com/admin" -> "my-store.myshopify.com"; "my-store" -> "my-store.myshopify.com".
export function cleanDomain(input) {
  let v = String(input ?? '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '')
  if (v && !v.includes('.')) v += '.myshopify.com'
  return v
}

export const isValidDomain = (v) => v.length <= 255 && /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(v)

// The API version is a year and month, like 2026-10 (the API stores up to 10 characters).
export const isValidVersion = (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
