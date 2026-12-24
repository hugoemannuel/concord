import type { RetroStory } from '../../api/retrospectiva'
import { longTime, plural } from '../../lib/format'
import Luminaria from '../Luminaria'
import Retrato from '../Retrato'
import type { TelaProps } from './types'

function others(story: RetroStory): string | null {
  const people = story.voice?.people ?? 0
  const met = people > 0 ? `Você dividiu call com ${plural(people, 'pessoa', 'pessoas')}` : null
  const friends = story.friends > 0 ? `fez ${plural(story.friends, 'amizade nova', 'amizades novas')}` : null
  if (met && friends) return `${met} e ${friends}.`
  if (met) return `${met}.`
  return friends && `Você ${friends}.`
}

/** Dois fachos que se cruzam: a pessoa e quem mais esteve com ela. */
function Gente({ story }: TelaProps): React.JSX.Element {
  const companion = story.voice?.companion ?? null
  return (
    <div className="rt-gente" data-dupla={companion ? true : undefined}>
      <div className="rt-luzes" aria-hidden="true">
        <div className="rt-lampada" data-lado="esq">
          <Luminaria />
        </div>
        {companion && (
          <div className="rt-lampada" data-lado="dir">
            <Luminaria />
          </div>
        )}
        <div className="rt-dupla">
          <Retrato name={story.person.name} url={story.person.avatar_url} />
          {companion && <Retrato name={companion.name} url={companion.avatar_url} />}
        </div>
      </div>
      <div className="rt-texto">
        {companion ? (
          <>
            <p className="rt-nota">Nos canais de voz, sua companhia foi</p>
            <p className="rt-titulo rt-nome">{companion.name}</p>
            <p className="rt-frase">
              <strong>{longTime(companion.seconds)}</strong> lado a lado.
            </p>
          </>
        ) : (
          <p className="rt-titulo">Ninguém fica sozinho nesta sala</p>
        )}
        <p className="rt-frase">{others(story)}</p>
      </div>
    </div>
  )
}

export default Gente
