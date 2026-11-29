// Soft leaf shapes, echoing the leaf in the Sageant logo. Decoration only.
export default function Leaves({ className = '' }) {
  return (
    <svg className={`leaves ${className}`} viewBox="0 0 480 420" aria-hidden="true">
      <path className="leaf-a" d="M-20 420 C 20 220, 170 60, 420 40 C 430 250, 300 400, -20 420 Z" />
      <path className="leaf-b" d="M180 440 C 200 320, 300 230, 500 220 C 500 340, 400 430, 180 440 Z" />
    </svg>
  )
}
