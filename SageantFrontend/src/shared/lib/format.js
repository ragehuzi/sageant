// "Noor Textiles" -> "NT". Used for logo placeholders.
export function initialsOf(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ''
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}
