import HoverCard from '../../../shared/ui/HoverCard'
import { useLevelStore } from '../store/levelStore'
import { boostRank } from '../lib/boost'
import { voiceXpSummary } from '../lib/voiceXpExplain'
import { xpPauseLabel, type XpPauseReason } from '../lib/xpPause'
import StyleRank from './StyleRank'
import VoiceXpExplain from './VoiceXpExplain'
import XpProgressBar from './XpProgressBar'
import { useMyBoostPercent } from '../hooks/useMyBoost'
import { levelPercent, levelTier } from '../lib/levels'

/**
 * Barra de XP de quem está logado, no painel "Voz conectada". Passar o mouse,
 * focar ou tocar nela abre a explicação de como o XP funciona.
 */
function VoiceXPBar({ pauseReason }: { pauseReason: XpPauseReason | null }): React.JSX.Element | null {
  const me = useLevelStore((s) => s.me)
  const boostPercent = useMyBoostPercent()
  if (!me) return null

  const paused = pauseReason !== null
  const rank = boostRank(boostPercent)

  const tier = levelTier(me.level)
  const percent = levelPercent(me.xp_into_level, me.xp_for_next)

  return (
    <HoverCard
      label="Como funciona o seu XP"
      summary={voiceXpSummary(me, pauseReason)}
      card={<VoiceXpExplain me={me} pauseReason={pauseReason} />}
      className="relative mt-2 px-0.5"
    >
      {({ describedBy, open, toggle }) => (
        <>
          {rank && <StyleRank percent={boostPercent} paused={paused} className="mb-1" />}
          <div className="mb-1 flex items-baseline justify-between text-ds-xxs">
            <span className="font-bold" style={{ color: paused ? 'var(--text-faint)' : tier.color }}>
              Nível {me.level}
            </span>
            <span className="text-faint">
              {pauseReason ? xpPauseLabel(pauseReason) : `${me.xp_into_level}/${me.xp_for_next} XP`}
            </span>
          </div>
          <XpProgressBar percent={percent} tier={tier} paused={paused} rank={rank} />
          {/* Por cima da barra toda, com folga em cima e embaixo para o dedo acertar. */}
          <button
            type="button"
            onClick={toggle}
            aria-label="Como funciona o seu XP"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-describedby={describedBy}
            className="focus-ring absolute -inset-x-1 -inset-y-2 cursor-help rounded-md"
          />
        </>
      )}
    </HoverCard>
  )
}

export default VoiceXPBar
