import type { AuthorTag as Tag } from '../lib/richMessage'

/** Selo "BOT" ou "Webhook" ao lado do nome. */
export default function AuthorTag({ tag }: { tag: Tag | null }): React.JSX.Element | null {
  if (!tag) return null
  return (
    <span className="shrink-0 self-center rounded bg-brand px-1.5 py-px text-ds-xxs font-bold leading-tight text-white">
      {tag}
    </span>
  )
}
