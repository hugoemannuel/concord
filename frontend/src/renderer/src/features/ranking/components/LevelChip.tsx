import { levelTier } from '../../levels/lib/levels'
import { levelBadgeStyle } from '../../levels/lib/levelBadgeStyle'

/** "Nv 12" com a cor da faixa do nível. */
function LevelChip({ level }: { level: number }): React.JSX.Element {
  const look = levelBadgeStyle(level)
  return (
    <span
      title={`Nível ${level} · ${levelTier(level).name}`}
      data-badge={look.variant}
      className={`shrink-0 rounded-full px-2 py-0.5 text-ds-xs font-bold ${look.className}`}
      style={look.style}
    >
      Nv {level}
    </span>
  )
}

export default LevelChip
