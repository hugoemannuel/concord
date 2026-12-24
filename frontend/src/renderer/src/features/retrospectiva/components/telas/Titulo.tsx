import { titleLook } from '../../lib/titleLook'
import Facho from '../Facho'
import type { TelaProps } from './types'

/** Nome comprido desce um tamanho para caber em duas linhas no celular. */
const LONG_NAME = 20

function Titulo({ story }: TelaProps): React.JSX.Element {
  const { title } = story
  const look = titleLook(title.key)
  const colors = { '--fundo': look.wall, '--luz': look.light, '--tinta': look.onWall } as React.CSSProperties
  return (
    <div className="rt-titulo-ano" style={colors}>
      <Facho>
        <div className="rt-anuncio">
          <p className="rt-nota">Seu título de 2026 é</p>
          <p className="rt-titulo" data-longo={title.name.length > LONG_NAME || undefined}>
            {title.name}
          </p>
          <p className="rt-frase">{title.reason}</p>
        </div>
      </Facho>
      <img className="rt-bicho" src={look.art} alt="" draggable={false} />
    </div>
  )
}

export default Titulo
