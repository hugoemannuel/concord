import { useNow } from '../../../shared/hooks/useNow'
import { useXpEventSync } from '../hooks/useXpEventSync'
import { isLive, type XpEvent } from '../lib/xpEvents'
import { useXpEventStore } from '../store/xpEventStore'
import XpEventBannerView from './XpEventBannerView'
import XpNextEventBannerView from './XpNextEventBannerView'

interface BannerSwitchProps {
  active: XpEvent | null
  next: XpEvent | null
}

/**
 * Anda de segundo em segundo: evento valendo mostra a faixa com a contagem;
 * senão, o próximo. O próximo que começa vira a faixa do ativo sozinho (o WS
 * só confirma).
 */
export function BannerSwitch({ active, next }: BannerSwitchProps): React.JSX.Element | null {
  const now = useNow(1000)
  const live = [active, next].find((e): e is XpEvent => isLive(e, now))
  if (live) return <XpEventBannerView event={live} now={now} />
  if (next && now < Date.parse(next.starts_at)) return <XpNextEventBannerView event={next} />
  return null
}

/** Faixa do evento de XP no topo: o que vale agora ou, sem ele, o próximo. */
function XpEventBanner(): React.JSX.Element | null {
  useXpEventSync()
  const active = useXpEventStore((s) => s.active)
  const next = useXpEventStore((s) => s.next)
  return active || next ? <BannerSwitch active={active} next={next} /> : null
}

export default XpEventBanner
