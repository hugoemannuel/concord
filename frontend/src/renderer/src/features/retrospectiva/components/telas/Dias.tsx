import type { RetroStory } from '../../api/retrospectiva'
import { dayLabel } from '../../lib/format'
import { buildingFor } from '../../lib/building'
import Numero from '../Numero'
import type { TelaProps } from './types'

/** Uma janela por dia de casa; acesa nos dias em que a pessoa apareceu. */
function Predio({ days }: { days: RetroStory['days'] }): React.JSX.Element {
  const { windows, columns, scale } = buildingFor(days)
  const style = { '--colunas': columns, '--altura': scale } as React.CSSProperties
  return (
    <div className="rt-predio" style={style} aria-hidden="true">
      <div className="rt-antena" />
      <div className="rt-janelas">
        {windows.map((lit, i) => (
          <i key={i} data-acesa={lit || undefined} style={{ '--i': i / windows.length } as React.CSSProperties} />
        ))}
      </div>
      <div className="rt-porta" />
    </div>
  )
}

function visits(days: RetroStory['days']): string {
  if (days.total === 1) return 'Primeiro dia, e já tem uma janela com o seu nome.'
  if (days.active.length === 0) return 'As janelas ainda estão apagadas. É só chegar que a gente acende.'
  if (days.active.length === days.total) return 'E a sua janela ficou acesa em todos eles.'
  return `Em ${days.active.length} deles, a sua janela estava acesa.`
}

function Dias({ story: { days } }: TelaProps): React.JSX.Element {
  return (
    <div className="rt-dias">
      <div className="rt-texto">
        {days.newcomer && <p className="rt-nota">Você chegou em {dayLabel(days.since)}</p>}
        <p className="rt-bloco">
          <Numero value={days.total} />
          <span className="rt-titulo">{days.total === 1 ? 'dia' : 'dias'} de casa</span>
        </p>
        <p className="rt-frase">{visits(days)}</p>
      </div>
      <Predio days={days} />
    </div>
  )
}

export default Dias
