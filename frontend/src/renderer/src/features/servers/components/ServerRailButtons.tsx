import { Link } from 'react-router-dom'
import { SalinhaMarkIcon } from '../../../shared/ui/icons'
import { SantaHat } from '../../seasonal/components/SantaHat'
import { badgeText } from '../lib/serverRailBadge'

function indicatorHeightClass(active: boolean, hidden: boolean): string {
  if (hidden) return 'h-0'
  return active ? 'h-10' : 'h-0 group-hover/rail-item:h-5 group-has-[:focus-visible]/rail-item:h-5'
}

/** Indicador lateral padronizado (pílula na borda esquerda) dos botões do trilho. */
export function RailIndicator({
  active = false,
  hidden = false
}: {
  active?: boolean
  hidden?: boolean
}): React.JSX.Element {
  return (
    <span
      data-rail-indicator
      aria-hidden="true"
      className={`pointer-events-none absolute -left-3 top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-[var(--text-strong)] transition-[height] duration-200 motion-reduce:transition-none ${indicatorHeightClass(active, hidden)}`}
    />
  )
}

/** Selo vermelho no canto de um botão da barra; sem contagem, não aparece. */
export function RailCountBadge({ count }: { count: number }): React.JSX.Element | null {
  if (count <= 0) return null
  return (
    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-ds-xxs font-bold text-white shadow-md">
      {badgeText(count)}
    </span>
  )
}

/** Início: botão com a marca da Salinha. */
export function RailHomeButton({
  isHome,
  unread,
  onClick
}: {
  isHome: boolean
  unread: number
  onClick: () => void
}): React.JSX.Element {
  return (
    <div className="group/rail-item relative flex items-center justify-center">
      <RailIndicator active={isHome} />
      <Link
        to="/friends"
        onClick={onClick}
        aria-label="Início"
        title="Mensagens diretas e amigos"
        className={`relative flex h-12 w-12 items-center justify-center font-bold text-ds-lg shadow-lg transition-all duration-200 ${
          isHome
            ? 'rounded-xl bg-gradient-brand text-white shadow-brand/30'
            : 'rounded-[50%] bg-surface border border-subtle text-strong hover:text-white hover:rounded-xl hover:bg-gradient-brand hover:shadow-brand/30'
        }`}
      >
        <SalinhaMarkIcon className="h-8 w-8" />
      </Link>
      <SantaHat className="absolute -top-2.5 -left-1 w-7 -rotate-12" />
      <RailCountBadge count={unread} />
    </div>
  )
}

// Cores do botão: a marca (atalhos) ou o dourado da campanha de apoio.
const TONES = {
  brand: {
    active: 'rounded-xl bg-brand shadow-md shadow-brand/30',
    idle: 'rounded-[50%] border border-subtle bg-surface hover:rounded-xl hover:bg-brand hover:shadow-md hover:shadow-brand/30',
    icon: (active: boolean) => (active ? 'text-white' : 'text-brand')
  },
  support: {
    active: 'rounded-xl bg-warning/25 shadow-md shadow-warning/30',
    idle: 'rounded-[50%] border border-warning/50 bg-surface shadow-md shadow-warning/20 hover:rounded-xl hover:bg-warning/20',
    icon: () => 'text-warning'
  }
}

/** Botão de atalho da barra (convites, propostas, apoio) com selo opcional. */
export function RailNavButton({
  label,
  active,
  badge,
  icon,
  onClick,
  tone = 'brand'
}: {
  label: string
  active: boolean
  badge: number
  icon: (className: string) => React.ReactNode
  onClick: () => void
  tone?: keyof typeof TONES
}): React.JSX.Element {
  const t = TONES[tone]
  return (
    <div className="group/rail-item relative flex items-center justify-center">
      <RailIndicator active={active} />
      <button
        onClick={onClick}
        title={label}
        aria-label={label}
        className={`relative flex h-12 w-12 cursor-pointer items-center justify-center transition-all duration-200 ${
          active ? t.active : t.idle
        }`}
      >
        {icon(`h-6 w-6 ${t.icon(active)}`)}
      </button>
      <RailCountBadge count={badge} />
    </div>
  )
}
