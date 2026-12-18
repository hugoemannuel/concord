import { useEffect } from 'react'
import { useNow } from '../../../shared/hooks/useNow'
import { natalBoostPercent, type BoostStatus } from '../../seasonal/lib/natalBoost'
import { natalSeasonOpen } from '../../seasonal/lib/natalSeason'
import { useNatalGiftsStore } from '../../seasonal/store/natalGiftsStore'
import { useXpEventSync } from '../hooks/useXpEventSync'
import { isLive, type XpEvent } from '../lib/xpEvents'
import { useXpEventStore } from '../store/xpEventStore'
import XpEventBannerView from './XpEventBannerView'
import XpNextEventBannerView from './XpNextEventBannerView'

interface BannerSwitchProps {
  active: XpEvent | null
  next: XpEvent | null
  /** Os presentes de Natal da pessoa (o último nível do badge dá bônus no dia 25). */
  gifts?: BoostStatus | null
}

/**
 * Anda de segundo em segundo: evento valendo mostra a faixa com a contagem;
 * senão, o próximo. O próximo que começa vira a faixa do ativo sozinho (o WS
 * só confirma).
 */
export function BannerSwitch({ active, next, gifts = null }: BannerSwitchProps): React.JSX.Element | null {
  const now = useNow(1000)
  const live = [active, next].find((e): e is XpEvent => isLive(e, now))
  if (live) return <XpEventBannerView event={live} now={now} bonus={natalBoostPercent(gifts, now)} />
  if (next && now < Date.parse(next.starts_at)) return <XpNextEventBannerView event={next} />
  return null
}

/** Faixa do evento de XP no topo: o que vale agora ou, sem ele, o próximo. */
function XpEventBanner(): React.JSX.Element | null {
  useXpEventSync()
  // Na temporada de Natal, quem tem o último nível do badge de presentes ganha um bônus no dia 25.
  useEffect(() => {
    if (natalSeasonOpen()) void useNatalGiftsStore.getState().load()
  }, [])
  const active = useXpEventStore((s) => s.active)
  const next = useXpEventStore((s) => s.next)
  const gifts = useNatalGiftsStore((s) => s.status)
  return active || next ? <BannerSwitch active={active} next={next} gifts={gifts} /> : null
}

export default XpEventBanner
