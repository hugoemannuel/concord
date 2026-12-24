import { bigTime, listenedAs, longTime } from '../../lib/format'
import Numero from '../Numero'
import Selo from '../Selo'
import type { TelaProps } from './types'

const RINGS = [0, 1, 2, 3, 4, 5, 6]

function Call({ story }: TelaProps): React.JSX.Element {
  const voice = story.voice!
  const time = bigTime(voice.seconds)
  const says = listenedAs(voice.seconds)
  return (
    <div className="rt-call">
      <div className="rt-ondas" aria-hidden="true">
        {RINGS.map((r) => (
          <i key={r} style={{ '--r': r } as React.CSSProperties} />
        ))}
      </div>
      <div className="rt-texto">
        <p className="rt-bloco">
          <Numero value={time.value} />
          <span className="rt-titulo">{time.unit} em call</span>
        </p>
        <div className="rt-frase">
          {says && <p>{says}</p>}
          <p>
            A mais longa durou <strong>{longTime(voice.longest_seconds)}</strong>.
          </p>
        </div>
        <Selo story={story} metric="voice" />
      </div>
    </div>
  )
}

export default Call
