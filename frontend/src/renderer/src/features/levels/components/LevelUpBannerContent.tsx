import type { LevelUpEffects } from '../lib/levels'
import type { LevelUpSeason } from '../lib/natalLevelUp'
import { SantaHatArt } from '../../seasonal/components/SantaHat'
import { levelUpHeadline, type BannerCelebration } from '../lib/levelUpBanner'
import LevelBadge from './LevelBadge'
import { ArrowUpIcon, CrownIcon, TrophyIcon, type IconProps } from '../../../shared/ui/icons'

/** Símbolo da faixa: coroa no lendário (100+), troféu no marco, seta no resto. */
function stageIcon(fx: LevelUpEffects): React.ComponentType<IconProps> {
  if (fx.stage === 5) return CrownIcon
  return fx.milestone ? TrophyIcon : ArrowUpIcon
}

/** Miolo da faixa de nível: brilho que passa, símbolo, título, faixa e selo. */
export default function LevelUpBannerContent({
  celebration,
  fx
}: {
  celebration: BannerCelebration & { userId: string }
  fx: LevelUpEffects & { seasonal?: LevelUpSeason }
}): React.JSX.Element {
  const { tier, milestone } = fx
  const StageIcon = stageIcon(fx)
  return (
    <>
      <span
        aria-hidden="true"
        className="level-motion absolute inset-y-0 w-1/3"
        style={{
          background: `linear-gradient(90deg, transparent, ${tier.color}33, transparent)`,
          animation: 'level-shimmer 1.4s ease-in-out 300ms 2 both'
        }}
      />
      <span className="relative shrink-0" aria-hidden="true" style={{ color: tier.color }}>
        <StageIcon size={24} />
      </span>
      <div className="relative leading-tight">
        <p className="max-w-[280px] truncate text-ds-sm font-bold text-strong">
          {levelUpHeadline(celebration, milestone)}
        </p>
        <p className="text-ds-xs text-muted">
          Faixa {tier.name}
          {milestone ? ` · ${milestone.title}` : ''}
        </p>
      </div>
      {fx.seasonal === 'natal' ? (
        // Natal: um gorrinho cai em cima do selo.
        <span className="relative shrink-0">
          <LevelBadge userId={celebration.userId} size="md" className="relative" />
          <SantaHatArt className="natal-level-hat absolute -right-2 -top-3 w-5" />
        </span>
      ) : (
        <LevelBadge userId={celebration.userId} size="md" className="relative" />
      )}
    </>
  )
}
