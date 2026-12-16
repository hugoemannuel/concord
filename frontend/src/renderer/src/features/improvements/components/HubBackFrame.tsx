import BackFrame from '../../navigation/components/BackFrame'
import { HUB_PATH } from '../lib/hub'

const BACK = { to: HUB_PATH, label: 'Voltar para melhorias' }

/**
 * Moldura das telas da aba do diamante (Propostas, Novidades, Rank global):
 * põe o "voltar para Melhorias" no canto do cabeçalho delas, sem mexer na
 * página. No celular elas não têm o botão de canais; o caminho é voltar ao hub.
 */
function HubBackFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <BackFrame back={BACK}>{children}</BackFrame>
}

export default HubBackFrame
