import { bigTime, plural } from '../../lib/format'
import Numero from '../Numero'
import type { TelaProps } from './types'

const SEATS = Array.from({ length: 11 }, (_, i) => i)

/** Cinema: o projetor joga o número na tela, com a plateia de costas. */
function Lives({ story }: TelaProps): React.JSX.Element {
  const lives = story.lives!
  const time = bigTime(lives.seconds)
  return (
    <div className="rt-lives">
      <div className="rt-projecao" aria-hidden="true" />
      <div className="rt-telao">
        <span className="rt-aovivo">Ao vivo</span>
        <p className="rt-bloco">
          <Numero value={time.value} />
          <span className="rt-titulo">{time.unit} de live</span>
        </p>
      </div>
      <div className="rt-texto">
        <p className="rt-frase">
          {lives.recent > 0
            ? `Só nas duas últimas semanas foram ${plural(lives.recent, 'transmissão', 'transmissões')}. A pipoca é por conta da casa.`
            : 'Você apertou o botão, e a sala virou cinema.'}
        </p>
      </div>
      <div className="rt-plateia" aria-hidden="true">
        {SEATS.map((i) => (
          <i key={i} style={{ '--i': i } as React.CSSProperties} />
        ))}
      </div>
    </div>
  )
}

export default Lives
