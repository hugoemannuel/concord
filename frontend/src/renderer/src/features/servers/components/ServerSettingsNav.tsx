import type { ServerSettingsSection, ServerSettingsSectionId } from '../lib/serverSettingsNav'

interface ServerSettingsNavProps {
  serverName: string
  sections: ServerSettingsSection[]
  currentId: ServerSettingsSectionId
  onGo: (id: ServerSettingsSectionId) => void
  isOwner: boolean
  onDelete: () => void
  onLeave: () => void
  /** Contagem ao lado da seção (ex.: pedidos de entrada pendentes). */
  badges?: Partial<Record<ServerSettingsSectionId, number>>
}

const DANGER_ITEM =
  'block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-ds-sm font-medium text-danger transition-colors hover:bg-danger/10'

function CountBadge({ count }: { count?: number }): React.JSX.Element | null {
  if (!count) return null
  return (
    <>
      <span
        aria-hidden="true"
        className="flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-strong px-1.5 text-ds-xs font-bold tabular-nums text-white"
      >
        {count}
      </span>
      <span className="sr-only">{count} pendentes</span>
    </>
  )
}

/** Coluna da esquerda das configurações do servidor: seções e "Deletar"/"Sair". */
function ServerSettingsNav({
  serverName,
  sections,
  currentId,
  onGo,
  isOwner,
  onDelete,
  onLeave,
  badges
}: ServerSettingsNavProps): React.JSX.Element {
  return (
    <>
      <p className="m-4 mb-2 truncate pr-10 text-ds-sm font-medium text-muted md:pr-0">
        {serverName}
      </p>
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {sections.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onGo(item.id)}
            aria-current={item.id === currentId ? 'page' : undefined}
            className={`mb-0.5 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-ds-sm font-medium transition-colors ${
              item.id === currentId
                ? 'bg-fg/10 text-strong'
                : 'text-muted hover:bg-fg/5 hover:text-normal'
            }`}
          >
            {item.label}
            <CountBadge count={badges?.[item.id]} />
          </button>
        ))}

        <div className="mt-2 border-t border-subtle pt-2">
          <button type="button" onClick={isOwner ? onDelete : onLeave} className={DANGER_ITEM}>
            {isOwner ? 'Deletar servidor' : 'Sair do servidor'}
          </button>
        </div>
      </nav>
    </>
  )
}

export default ServerSettingsNav
