import { useCallStore } from '../store/callStore'
import { boostRank } from '../../levels/lib/boost'
import { useMyBoostPercent } from '../../levels/hooks/useMyBoost'
import { formatDuration, useElapsed } from '../lib/callUtils'
import '../../levels/components/boost.css'

/** Aura decorativa de boost no fundo da tela da chamada. */
export function VoiceBoostAura(): React.JSX.Element | null {
  const paused = useCallStore((s) => s.muted || s.deafened)
  const boostPercent = useMyBoostPercent()
  const rank = boostRank(boostPercent)
  if (!rank?.aura || paused) return null
  return (
    <span
      aria-hidden="true"
      className="boost-aura boost-motion pointer-events-none absolute inset-0 z-0"
      style={{ '--boost-color': `${rank.color}66` } as React.CSSProperties}
    />
  )
}

/** Selo "Voz conectada · MM:SS" para o cabeçalho flex da chamada (sem sobrepor controles no mobile). */
export function VoiceConnectedPill(): React.JSX.Element {
  const startedAt = useCallStore((s) => s.startedAt)
  const elapsed = useElapsed(startedAt)
  return (
    <div className="flex shrink-0 items-center gap-2 rounded-full border border-success/30 bg-success/15 px-3 py-1 text-ds-xs font-semibold text-success">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
      Voz conectada · {formatDuration(elapsed)}
    </div>
  )
}

/**
 * Por cima da chamada em que estou: a aura do boost (falando) e o selo "Voz
 * conectada" com o tempo.
 */
function VoiceConnectedBadges({ inline = false }: { inline?: boolean }): React.JSX.Element {
  return (
    <>
      <VoiceBoostAura />
      {inline ? (
        <VoiceConnectedPill />
      ) : (
        <div className="absolute right-16 top-3 z-10">
          <VoiceConnectedPill />
        </div>
      )}
    </>
  )
}

export default VoiceConnectedBadges
