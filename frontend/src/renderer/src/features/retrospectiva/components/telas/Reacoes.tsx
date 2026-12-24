import type { RetroStory } from '../../api/retrospectiva'
import ReactionEmoji from '../../../emojis/components/ReactionEmoji'
import { count, plural } from '../../lib/format'
import { FLOATERS } from '../../lib/floaters'
import Numero from '../Numero'
import Selo from '../Selo'
import type { TelaProps } from './types'

/** O emoji favorito subindo como balão, de vários tamanhos. */
function Baloes({ emoji }: { emoji: string }): React.JSX.Element {
  return (
    <div className="rt-baloes" aria-hidden="true">
      {FLOATERS.map((f, i) => (
        <i key={i} style={{ '--x': f.x, '--t': f.size, '--a': f.delay, '--d': f.duration } as React.CSSProperties}>
          <ReactionEmoji emoji={emoji} />
        </i>
      ))}
    </div>
  )
}

function Favorito({ favorite }: { favorite: NonNullable<RetroStory['reactions']>['favorite'] }): React.JSX.Element | null {
  if (!favorite) return null
  return (
    <div className="rt-favorito">
      <span className="rt-emoji">
        <ReactionEmoji emoji={favorite.emoji} />
      </span>
      <p className="rt-nota">o seu preferido, {plural(favorite.count, 'vez', 'vezes')}</p>
    </div>
  )
}

function Reacoes({ story }: TelaProps): React.JSX.Element {
  const { given, received, favorite } = story.reactions!
  return (
    <div className="rt-reacoes">
      {favorite && <Baloes emoji={favorite.emoji} />}
      <Favorito favorite={favorite} />
      <div className="rt-texto">
        <p className="rt-bloco">
          <Numero value={given} />
          <span className="rt-titulo">{given === 1 ? 'reação sua' : 'reações suas'}</span>
        </p>
        {received > 0 && (
          <p className="rt-frase">
            E <strong>{count(received)}</strong> {received === 1 ? 'voltou' : 'voltaram'} para você.
          </p>
        )}
        <Selo story={story} metric="reactions" />
      </div>
    </div>
  )
}

export default Reacoes
