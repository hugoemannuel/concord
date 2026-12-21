import SuggestionList from '../../../shared/ui/SuggestionList'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { useServerStore } from '../../servers/store/serverStore'
import { rolePaint } from '../../servers/lib/rolePaint'
import StyledName from '../../profile/components/StyledName'
import type { RoleSuggestion } from '../lib/roleMentions'
import type { MentionSuggestion } from '../lib/mentions'

/** Quem marcar com @, em cima do campo. Mouse e setas mudam o destaque. */
export default function MentionSuggestionList({
  listId,
  suggestions,
  highlight,
  onPick,
  onHighlight,
  className = 'absolute bottom-full left-4 right-4 mb-2'
}: {
  listId: string
  suggestions: MentionSuggestion[]
  highlight: number
  onPick: (item: MentionSuggestion) => void
  onHighlight: (index: number) => void
  /** Onde a lista fica (padrão: por cima do campo do chat). */
  className?: string
}): React.JSX.Element {
  return (
    <SuggestionList
      id={listId}
      label="Marcar alguém"
      items={suggestions}
      highlight={highlight}
      itemKey={(m) => `${m.kind}:${m.username}`}
      onPick={onPick}
      onHighlight={onHighlight}
      className={className}
    >
      {(m) => <MentionLabel suggestion={m} />}
    </SuggestionList>
  )
}

/**
 * Cargo com a bolinha e o nome na cor dele e a etiqueta "Cargo", para não
 * confundir com uma pessoa de mesmo nome.
 */
function RoleLabel({ suggestion: m }: { suggestion: RoleSuggestion }): React.JSX.Element {
  const role = useServerStore((s) => s.roles.find((r) => r.id === m.id))
  const paint = rolePaint(role ?? m)
  return (
    <>
      <span
        aria-hidden
        className="h-3 w-3 shrink-0 rounded-full border border-normal"
        style={{ background: paint?.swatch ?? 'transparent' }}
      />
      <span className="min-w-0 truncate font-semibold" style={{ color: paint?.color }}>
        <StyledName name={m.name} style={null} rolePaint={paint} />
      </span>
      <span className="shrink-0 rounded bg-fg/10 px-1.5 text-ds-xs text-muted">Cargo</span>
    </>
  )
}

/** @all/@here com a explicação; pessoa com o nome de exibição e o @; cargo na cor dele. */
function MentionLabel({ suggestion: m }: { suggestion: MentionSuggestion }): React.JSX.Element {
  if (m.kind === 'role') return <RoleLabel suggestion={m} />
  return m.kind === 'everyone' ? (
    <>
      <span className="font-semibold">@{m.username}</span>
      <span className="text-ds-xs text-muted">{m.description}</span>
    </>
  ) : (
    <>
      <span className="font-semibold">{serverDisplayName(m, m)}</span>
      <span className="text-ds-xs text-muted">@{m.username}</span>
    </>
  )
}
