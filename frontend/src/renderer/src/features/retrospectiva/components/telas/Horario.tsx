import { period, type DayPeriod } from '../../lib/format'
import type { TelaProps } from './types'

const SAYS: Record<DayPeriod, string> = {
  madrugada: 'Quando o bairro apaga, você acende.',
  manha: 'Café numa mão, Salinha na outra.',
  tarde: 'No meio da tarde, a sua escapada preferida.',
  noite: 'O dia acaba, e a conversa começa.'
}

/** Um relógio de 24 horas: cada raio é uma hora, do tamanho do quanto a pessoa aparece nela. */
function Horario({ story }: TelaProps): React.JSX.Element {
  const { favorite, counts } = story.hours!
  const top = Math.max(...counts)
  const moment = period(favorite)
  return (
    <div className="rt-horario" data-periodo={moment}>
      <div className="rt-relogio">
        <span className="rt-setor" style={{ '--h': favorite } as React.CSSProperties} aria-hidden="true" />
        {counts.map((n, h) => (
          <i
            key={h}
            aria-hidden="true"
            data-pico={h === favorite || undefined}
            style={{ '--h': h, '--n': n / top } as React.CSSProperties}
          />
        ))}
        <p className="rt-hora">{favorite}h</p>
      </div>
      <div className="rt-texto">
        <p className="rt-titulo">é a sua hora na Salinha</p>
        <p className="rt-frase">{SAYS[moment]}</p>
      </div>
    </div>
  )
}

export default Horario
