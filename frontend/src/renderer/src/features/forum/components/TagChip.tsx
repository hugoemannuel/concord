import ReactionEmoji from '../../emojis/components/ReactionEmoji'
import type { ForumTag } from '../api/forum'

function TagLabel({ tag }: { tag: ForumTag }): React.JSX.Element {
  return (
    <>
      {tag.emoji && <ReactionEmoji emoji={tag.emoji} />}
      <span className="truncate">{tag.name}</span>
    </>
  )
}

/** Etiqueta do post, só para ler. */
export function TagChip({ tag }: { tag: ForumTag }): React.JSX.Element {
  return (
    <span className="inline-flex max-w-40 items-center gap-1 rounded-full bg-fg/10 px-2 py-0.5 text-ds-xs text-secondary">
      <TagLabel tag={tag} />
    </span>
  )
}

/** Etiqueta que se liga e desliga: filtro da lista ou escolha no post. */
export function TagToggle({
  tag,
  selected,
  disabled = false,
  onToggle
}: {
  tag: ForumTag
  selected: boolean
  disabled?: boolean
  onToggle: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={`focus-ring inline-flex min-h-8 max-w-48 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 text-ds-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-10 ${
        selected
          ? 'border-brand bg-brand/20 text-strong'
          : 'border-subtle bg-fg/5 text-secondary hover:border-normal'
      }`}
    >
      <TagLabel tag={tag} />
    </button>
  )
}
