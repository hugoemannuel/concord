import Luminaria from '../Luminaria'
import type { TelaProps } from './types'

/** Para quem acabou de chegar: a parede com as molduras ainda vazias. */
function Comeco({ story }: TelaProps): React.JSX.Element {
  return (
    <div className="rt-comeco">
      <div className="rt-molduras" aria-hidden="true">
        <Luminaria />
        <i />
        <i />
        <i />
      </div>
      <div className="rt-texto">
        <p className="rt-titulo">Ainda tem muita parede para encher</p>
        <p className="rt-frase">
          {story.days.newcomer
            ? 'Você acabou de chegar. As melhores histórias de 2027 vão ficar penduradas aqui.'
            : 'As melhores histórias de 2027 vão ficar penduradas aqui.'}
        </p>
      </div>
    </div>
  )
}

export default Comeco
