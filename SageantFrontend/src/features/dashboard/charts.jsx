// Small charts built from plain elements (no chart library): crisp at any size, keyboard/screen-reader friendly.
// Heights and widths are percentages; only transform/opacity are animated.

// Bars per day. `points`: [{ key, label, value, title }]. A table with the same numbers is kept for screen readers.
export function BarChart({ points, caption, format }) {
  const max = Math.max(...points.map((p) => p.value), 0)
  const top = max > 0 ? max : 1
  const every = points.length > 10 ? 3 : 1
  return (
    <figure className="dash-chart">
      <figcaption className="sr-only">{caption}</figcaption>
      <div className="dash-bars-wrap">
        <span className="dash-axis-top" aria-hidden="true">{format(max)}</span>
        <div className="dash-bars" aria-hidden="true" style={{ '--n': points.length }}>
          {points.map((p, i) => (
            <div key={p.key} className="dash-bar-col" title={p.title}>
              <span className={`dash-bar${p.value > 0 ? '' : ' is-zero'}`} style={{ height: `${Math.max((p.value / top) * 100, p.value > 0 ? 3 : 0)}%`, '--i': i }} />
            </div>
          ))}
        </div>
      </div>
      <div className="dash-bar-labels" aria-hidden="true" style={{ '--n': points.length }}>
        {points.map((p, i) => (
          <span key={p.key}>{i % every === 0 ? p.label : ''}</span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.key}>
              <th scope="row">{p.title.split(':')[0]}</th>
              <td>{format(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

// One stacked bar split into parts. `parts`: [{ key, label, value, tone, icon }]; the legend names every part with its number.
export function StackBar({ parts, total, caption, children }) {
  return (
    <figure className="dash-chart">
      <figcaption className="sr-only">{caption}</figcaption>
      <div className="dash-stack" role="img" aria-label={caption}>
        {total > 0 ? (
          parts.filter((p) => p.value > 0).map((p) => <span key={p.key} className={`dash-seg dash-tone--${p.tone}`} style={{ flexGrow: p.value }} title={`${p.label}: ${p.value}`} />)
        ) : (
          <span className="dash-seg dash-tone--none" style={{ flexGrow: 1 }} />
        )}
      </div>
      {children}
    </figure>
  )
}
