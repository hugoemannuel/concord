import { HeartIcon } from '../../../shared/ui/icons'
import { RailNavButton } from '../../servers/components/ServerRailButtons'
import { daysLeft } from '../lib/apoio'
import { useApoioStore } from '../store/apoioStore'

export function railLabel(days: number): string {
  return days <= 1 ? 'Apoie a Salinha · fecha hoje' : `Apoie a Salinha · fecha em ${days} dias`
}

export function ApoioRailButtonView({ days, onClick }: { days: number; onClick: () => void }): React.JSX.Element {
  return (
    <RailNavButton
      tone="support"
      label={railLabel(days)}
      active={false}
      badge={0}
      icon={(cls) => <HeartIcon className={cls} />}
      onClick={onClick}
    />
  )
}

/** Ícone dourado na barra lateral enquanto a campanha de apoio está aberta. */
function ApoioRailButton(): React.JSX.Element | null {
  const view = useApoioStore((s) => s.view)
  const show = useApoioStore((s) => s.show)
  if (!view?.open || !view.ends_at) return null
  return <ApoioRailButtonView days={daysLeft(view.ends_at, new Date())} onClick={show} />
}

export default ApoioRailButton
