import type { ScreenId } from '../../lib/screens'
import Abertura from './Abertura'
import Call from './Call'
import Cartao from './Cartao'
import Comeco from './Comeco'
import Conquistas from './Conquistas'
import Dias from './Dias'
import Gente from './Gente'
import Horario from './Horario'
import Lives from './Lives'
import Mensagens from './Mensagens'
import Reacoes from './Reacoes'
import Titulo from './Titulo'
import type { TelaProps } from './types'

export const TELAS: Record<ScreenId, (props: TelaProps) => React.JSX.Element> = {
  abertura: Abertura,
  dias: Dias,
  mensagens: Mensagens,
  horario: Horario,
  call: Call,
  gente: Gente,
  lives: Lives,
  reacoes: Reacoes,
  conquistas: Conquistas,
  comeco: Comeco,
  titulo: Titulo,
  cartao: Cartao
}
