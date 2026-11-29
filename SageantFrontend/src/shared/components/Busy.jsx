// Busy button label: the word plus three softly pulsing dots ("Saving • • •").
// Screen readers hear just the word. Use it while an action runs:
//   {saving ? <Busy>Saving</Busy> : 'Save changes'}
export default function Busy({ children }) {
  return (
    <span className="busy">
      {children}
      <span className="busy-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </span>
  )
}
