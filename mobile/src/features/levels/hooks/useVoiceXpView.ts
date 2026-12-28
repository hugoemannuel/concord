import { useNow } from '../../disappearing/hooks/useNow'
import { formatRemaining, liveXpEvent, xpEventName, type XpEvent } from '../../xpEvents/lib/xpEvents'
import { useXpEventStore } from '../../xpEvents/store/xpEventStore'
import type { LevelProgress } from '../api/levels'
import { explainVoiceXp, type VoiceXpInput, type VoiceXpView } from '../lib/voiceXpExplain'
import type { XpPauseReason } from '../lib/xpPause'
import { useMyCallBoost } from './useMyBoost'

function eventInput(event: XpEvent | null, now: number): VoiceXpInput['event'] {
  if (!event) return null
  return { name: xpEventName(event), percent: event.percent, remaining: formatRemaining(Date.parse(event.ends_at) - now) }
}

/**
 * O texto da explicação de XP com o que vale agora (anda com o relógio do evento). O app não
 * acompanha o badge de Natal, então o bônus do dia 25/12 só aparece no desktop.
 */
export function useVoiceXpView(me: LevelProgress, pauseReason: XpPauseReason | null): VoiceXpView {
  const now = useNow(1000)
  const group = useMyCallBoost()
  const active = useXpEventStore((s) => s.active)
  const next = useXpEventStore((s) => s.next)
  return explainVoiceXp({ me, pauseReason, group, event: eventInput(liveXpEvent(active, next, now), now), christmas: 0 })
}
