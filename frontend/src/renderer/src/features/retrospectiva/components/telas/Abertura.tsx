import Facho from '../Facho'
import type { TelaProps } from './types'

function Abertura({ story }: TelaProps): React.JSX.Element {
  const first = story.person.name.trim().split(/\s+/)[0]
  return (
    <Facho>
      <div className="rt-abertura">
        <p className="rt-nota">{first}, este foi o seu</p>
        <p className="rt-ano">2026</p>
        <p className="rt-frase">A luz da Salinha ficou acesa, e você passou por aqui. Vem ver.</p>
      </div>
    </Facho>
  )
}

export default Abertura
