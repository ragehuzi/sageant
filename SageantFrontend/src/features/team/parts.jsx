import Icon from '@/shared/components/Icon.jsx'
import { Link } from '@/shared/lib/nav.jsx'
import { Sk } from '@/shared/components/ui/UiParts.jsx'

// Shared list/form pieces now live in shared/components/ui; re-exported so Team pages import from one place.
export {
  setFlash,
  takeFlash,
  formatDate,
  matches,
  ConfirmButton,
  MoreMenu,
  ListSearch,
  ListHeader,
  ListColumns,
  openRow,
  RowsSkeleton,
  FormSkeleton,
  ListState,
} from '@/shared/components/ui/UiParts.jsx'

// "← All roles" link at the top of a create / edit page.
export function BackLink({ to, label }) {
  return (
    <Link to={to} className="team-back">
      <Icon name="arrow" className="team-back-icon" />
      {label}
    </Link>
  )
}

export function UserCardsSkeleton({ count = 4 }) {
  return (
    <ul className="team-cards" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div className="team-ucard team-sk-card">
            <Sk className="team-sk-photo" w="3.5rem" h="3.5rem" r="50%" />
            <Sk w="55%" h="1rem" />
            <Sk w="40%" h="1.375rem" r="999px" />
            <Sk w="80%" />
            <Sk w="60%" />
          </div>
        </li>
      ))}
    </ul>
  )
}
