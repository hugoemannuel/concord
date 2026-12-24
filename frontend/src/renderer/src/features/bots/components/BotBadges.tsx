import { CheckIcon } from '../../../shared/ui/icons'
import type { Bot, PublicBot } from '../api/bots'
import { botStatus } from '../lib/listingView'

const CHIP = 'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-px text-ds-xxs font-bold uppercase leading-tight'

/** Selo BOT e, se o time conferiu, "Verificado". */
export function BotBadges({ bot }: { bot: Pick<PublicBot, 'verified'> }): React.JSX.Element {
  return (
    <>
      <span className={`${CHIP} bg-brand text-white`}>Bot</span>
      {bot.verified && (
        <span className={`${CHIP} bg-success/15 text-success`}>
          <CheckIcon size={12} />
          Verificado
        </span>
      )}
    </>
  )
}

/** Privado, público, em análise, na vitrine… */
export function BotStatusChip({ bot }: { bot: Bot }): React.JSX.Element {
  const { label, tone } = botStatus(bot)
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-ds-xs font-medium ${tone}`}>{label}</span>
}
