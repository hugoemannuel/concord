import { profileCardHandler } from '../../profile/store/profileCardStore'
import { useServerNickname } from '../../servers/hooks/useServerNames'
import type { MessageInteraction } from '../lib/types'

/** "Fulano usou /comando" acima da resposta de um bot. */
export default function InteractionLine({
  interaction,
  serverId
}: {
  interaction: MessageInteraction | null | undefined
  serverId?: string
}): React.JSX.Element | null {
  const user = interaction?.user
  const nickname = useServerNickname(serverId, user?.id)
  if (!interaction || !user) return null
  const name = nickname || user.display_name || user.username
  return (
    <div className="flex min-w-0 items-center gap-1.5 pl-4 text-ds-sm text-muted">
      <span
        aria-hidden="true"
        className="h-2.5 w-5 shrink-0 rounded-tl-md border-l-2 border-t-2 border-[var(--interactive-muted)]"
      />
      <button
        type="button"
        onClick={profileCardHandler(user.id, name, user.username, 'right')}
        className="focus-ring min-w-0 cursor-pointer truncate rounded font-semibold text-secondary hover:underline"
      >
        {name}
      </button>
      <span className="min-w-0 shrink-0 max-w-[60%] truncate">
        usou <span className="font-medium text-brand">/{interaction.command}</span>
      </span>
    </div>
  )
}
