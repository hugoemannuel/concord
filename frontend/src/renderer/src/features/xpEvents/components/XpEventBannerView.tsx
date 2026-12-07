import type { ComponentType } from 'react'
import {
  BoltIcon,
  BuntingIcon,
  ClockIcon,
  DiceIcon,
  FlameIcon,
  MoonIcon,
  TrophyIcon,
  type IconProps
} from '../../../shared/ui/icons'
import {
  formatRemaining,
  multiplierLabel,
  xpEventName,
  type XpEvent,
  type XpEventKind
} from '../lib/xpEvents'

const ICONS: Record<XpEventKind, ComponentType<IconProps>> = {
  weekend: FlameIcon,
  happy_hour: BoltIcon,
  madrugada: MoonIcon,
  feriado: BuntingIcon,
  surpresa: DiceIcon,
  maratona: TrophyIcon
}

interface XpEventBannerViewProps {
  event: XpEvent
  now: number
}

/**
 * Faixa no topo do app enquanto há evento de XP: ícone, nome, multiplicador e
 * quanto falta. No celular o nome encolhe e o resto fica inteiro.
 */
function XpEventBannerView({ event, now }: XpEventBannerViewProps): React.JSX.Element {
  const Icon = ICONS[event.kind]
  const remaining = formatRemaining(Date.parse(event.ends_at) - now)
  return (
    <section
      aria-label="Evento de XP ativo"
      className="flex items-center gap-2 border-b border-brand/20 bg-brand/10 px-4 py-2 text-ds-sm text-strong"
    >
      <Icon size={16} className="shrink-0 text-brand" />
      <span className="min-w-0 flex-1 truncate font-semibold">{xpEventName(event)}</span>
      <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-ds-xs font-bold text-white">
        {multiplierLabel(event.percent)} XP
      </span>
      {/* No celular o relógio fica no lugar do "termina em", que sobra para o leitor de tela. */}
      <span className="flex shrink-0 items-center gap-1 tabular-nums text-secondary">
        <ClockIcon size={12} className="sm:hidden" />
        <span className="sr-only sm:not-sr-only">termina em </span>
        {remaining}
      </span>
    </section>
  )
}

export default XpEventBannerView
