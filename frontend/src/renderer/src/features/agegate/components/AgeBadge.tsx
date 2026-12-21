import { AGE_BADGE, AGE_BADGE_TITLE } from '../lib/ageGate'

/** Selo "18+" ao lado do nome do canal. */
function AgeBadge({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    <span
      title={AGE_BADGE_TITLE}
      className={`inline-flex shrink-0 items-center rounded bg-danger/15 px-1 text-ds-xxs font-bold leading-4 text-danger ${className}`}
    >
      {AGE_BADGE}
    </span>
  )
}

export default AgeBadge
