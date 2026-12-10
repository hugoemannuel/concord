import { formatXpEventWhen } from '../lib/xpEventWhen'
import { multiplierLabel, xpEventName, type XpEvent } from '../lib/xpEvents'
import { XP_EVENT_ICONS } from './xpEventIcons'

interface XpNextEventBannerViewProps {
  event: XpEvent
  /** Fuso do texto; sem ele, o do aparelho (os testes fixam). */
  timeZone?: string
}

/**
 * Faixa discreta no topo quando não há evento valendo: o próximo, com tipo,
 * multiplicador, dia e hora. No celular o nome encolhe e o quando fica inteiro.
 */
function XpNextEventBannerView({ event, timeZone }: XpNextEventBannerViewProps): React.JSX.Element {
  const Icon = XP_EVENT_ICONS[event.kind]
  const name = xpEventName(event)
  const multiplier = multiplierLabel(event.percent)
  const when = formatXpEventWhen(event, timeZone)
  return (
    <section
      aria-label={`Próximo evento de XP: ${name}, ${multiplier} XP, ${when}`}
      className="flex items-center gap-2 border-b border-subtle bg-secondary px-4 py-1.5 text-ds-xs text-secondary"
    >
      <Icon size={12} className="shrink-0" />
      <span className="min-w-0 truncate">
        Próximo: <span className="font-semibold text-strong">{name}</span> {multiplier}
      </span>
      <span aria-hidden="true" className="shrink-0">
        ·
      </span>
      <span className="shrink-0 tabular-nums">{when}</span>
    </section>
  )
}

export default XpNextEventBannerView
