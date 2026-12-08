import { useNow } from '../../../shared/hooks/useNow'
import { useXpEventSync } from '../hooks/useXpEventSync'
import { isLive, type XpEvent } from '../lib/xpEvents'
import { useXpEventStore } from '../store/xpEventStore'
import XpEventBannerView from './XpEventBannerView'

/** A contagem regressiva anda de segundo em segundo; acabou, a faixa some. */
export function LiveBanner({ event }: { event: XpEvent }): React.JSX.Element | null {
  const now = useNow(1000)
  return isLive(event, now) ? <XpEventBannerView event={event} now={now} /> : null
}

/** Faixa do evento de XP (Double XP) enquanto ele vale. */
function XpEventBanner(): React.JSX.Element | null {
  useXpEventSync()
  const active = useXpEventStore((s) => s.active)
  return active ? <LiveBanner event={active} /> : null
}

export default XpEventBanner
