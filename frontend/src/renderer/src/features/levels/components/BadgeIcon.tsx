import { badgeArt, type BadgeArtSize } from '../lib/badgeArt'
import { isMythic, rarityMeta } from '../lib/badges'
import type { BadgeRarity } from '../api/badges'
import { StarIcon } from '../../../shared/ui/icons'
import MythicIcon from './MythicIcon'
import CoracaoMedal from './CoracaoMedal'
import { medalNumber } from '../lib/coracaoMedal'

interface BadgeIconProps {
  category: string
  tier: number
  /** Lado em px na tela. */
  size: number
  rarity?: BadgeRarity
  /** Ainda não conquistado: cinza e apagado. */
  locked?: boolean
  /** Arte grande do modal: no mítico, segue o mouse e tem partículas. */
  hero?: boolean
  className?: string
  /** badge.value: no Coração da Salinha, a posição vira a medalha do canto. */
  value?: number
}

/** A arte do badge e, no Coração da Salinha com posição, a medalha com o número. */
function BadgeIcon({ value, ...props }: BadgeIconProps): React.JSX.Element {
  const place = medalNumber(props.category, value)
  if (place === null) return <BadgeArt {...props} />
  return (
    <span className="relative inline-flex shrink-0" style={{ width: props.size, height: props.size }}>
      <BadgeArt {...props} />
      <CoracaoMedal place={place} size={props.size} />
    </span>
  )
}

/** A arte de um tier (ou uma estrela na cor da raridade, se faltar arte). */
function BadgeArt({
  category,
  tier,
  size,
  rarity,
  locked = false,
  hero = false,
  className = ''
}: Omit<BadgeIconProps, 'value'>): React.JSX.Element {
  const variant: BadgeArtSize = size > 64 ? 'lg' : 'sm'
  const src = badgeArt(category, tier, variant)
  const lockedClass = locked ? 'opacity-40 grayscale' : ''
  if (!src) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center ${lockedClass} ${className}`}
        style={{ width: size, height: size, color: rarityMeta(rarity).color }}
      >
        <StarIcon className="h-[80%] w-[80%]" />
      </span>
    )
  }
  if (!locked && isMythic(rarity)) {
    return <MythicIcon src={src} size={size} hero={hero} className={className} />
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      width={size}
      height={size}
      className={`select-none object-contain ${lockedClass} ${className}`}
      style={{ width: size, height: size }}
    />
  )
}

export default BadgeIcon
