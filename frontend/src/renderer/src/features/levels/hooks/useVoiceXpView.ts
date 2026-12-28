import { useNow } from '../../../shared/hooks/useNow'
import { natalBoostPercent } from '../../seasonal/lib/natalBoost'
import { useNatalGiftsStore } from '../../seasonal/store/natalGiftsStore'
import { formatRemaining, liveXpEvent, xpEventName, type XpEvent } from '../../xpEvents/lib/xpEvents'
import { useXpEventStore } from '../../xpEvents/store/xpEventStore'
import type { LevelProgress } from '../api/levels'
import { explainVoiceXp, type VoiceXpInput, type VoiceXpView } from '../lib/voiceXpExplain'
import type { XpPauseReason } from '../lib/xpPause'
import { useMyCallBoost } from './useMyBoost'

function eventInput(event: XpEvent | null, now: number): VoiceXpInput['event'] {
  if (!event) return null
  return {
    name: xpEventName(event),
    percent: event.percent,
    remaining: formatRemaining(Date.parse(event.ends_at) - now)
  }
}

/** O texto do cartão de XP com o que vale agora (anda com o relógio do evento). */
export function useVoiceXpView(me: LevelProgress, pauseReason: XpPauseReason | null): VoiceXpView {
  const now = useNow(1000)
  const group = useMyCallBoost()
  const active = useXpEventStore((s) => s.active)
  const next = useXpEventStore((s) => s.next)
  const gifts = useNatalGiftsStore((s) => s.status)
  return explainVoiceXp({
    me,
    pauseReason,
    group,
    event: eventInput(liveXpEvent(active, next, now), now),
    christmas: natalBoostPercent(gifts, now)
  })
}
