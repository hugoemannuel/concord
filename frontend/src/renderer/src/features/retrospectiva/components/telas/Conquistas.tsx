import type { RetroStory } from '../../api/retrospectiva'
import { rarityMeta } from '../../../levels/lib/badges'
import { badgeArt } from '../../../levels/lib/badgeArt'
import type { BadgeRarity } from '../../../levels/api/badges'
import { plural } from '../../lib/format'
import Luminaria from '../Luminaria'
import type { TelaProps } from './types'

function Raro({ rarest }: { rarest: NonNullable<RetroStory['badges']>['rarest'] }): React.JSX.Element {
  return (
    <p className="rt-frase">
      O mais raro é <strong>{rarest.name}</strong>, {rarityMeta(rarest.rarity as BadgeRarity).label.toLowerCase()}.
    </p>
  )
}

/** Uma prateleira na parede: o badge mais raro e a placa do nível. */
function Conquistas({ story }: TelaProps): React.JSX.Element {
  const { badges, level, gifts } = story
  const art = badges && badgeArt(badges.rarest.category, badges.rarest.tier, 'lg')
  return (
    <div className="rt-conquistas">
      <div className="rt-estante" aria-hidden="true">
        <Luminaria />
        <div className="rt-prateleira">
          {art && <img className="rt-badge" src={art} alt="" draggable={false} />}
          <span className="rt-placa">
            <small>nível</small>
            {level}
          </span>
        </div>
      </div>
      <div className="rt-texto">
        <p className="rt-titulo">{badges ? `${plural(badges.count, 'badge novo', 'badges novos')} na estante` : `Você está no nível ${level}`}</p>
        {badges && <Raro rarest={badges.rarest} />}
        {!badges && level === 1 && <p className="rt-frase">Todo mundo aqui começou por ele.</p>}
        {gifts > 0 && <p className="rt-frase">E {plural(gifts, 'ponto', 'pontos')} em presentes de Natal pegos no ar.</p>}
      </div>
    </div>
  )
}

export default Conquistas
