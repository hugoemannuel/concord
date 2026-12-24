import type { ReactNode } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import type { PublicBot } from '../api/bots'
import { serverCountText } from '../lib/listingView'
import { BotBadges } from './BotBadges'

/** "Criado por Bia · Em 3 servidores". */
export function botByline(bot: PublicBot): string {
  const owner = bot.owner ? `Criado por ${bot.owner.display_name}` : 'Sem dono'
  return `${owner} · ${serverCountText(bot.server_count)}`
}

/** Foto, nome, selos e uma linha embaixo: o topo de todo cartão de bot. */
export default function BotHeading({
  bot,
  line,
  size = 40,
  children
}: {
  bot: PublicBot
  /** A linha de baixo; sem ela, dono e servidores. */
  line?: string
  size?: number
  children?: ReactNode
}): React.JSX.Element {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={bot.name} avatarUrl={bot.avatar_url} size={size} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 truncate text-ds-md font-semibold text-strong">{bot.name}</span>
          <BotBadges bot={bot} />
        </p>
        <p className="break-words text-ds-xs text-muted">{line ?? botByline(bot)}</p>
      </div>
      {children}
    </div>
  )
}
