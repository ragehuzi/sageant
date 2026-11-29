// Short helpful notes. Shown on phones, where there is spare room below the form.
export default function Tips({ items }) {
  return (
    <aside className="tips" aria-label="Good to know">
      <p className="tips-title">Good to know</p>
      <ul>
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </aside>
  )
}
