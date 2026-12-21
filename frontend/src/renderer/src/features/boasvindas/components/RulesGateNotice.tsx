import { useRulesPending } from '../store/boasVindasStore'
import RulesGateBar from './RulesGateBar'

/** O aviso das regras onde não há campo de mensagem (o fórum); some depois do aceite. */
export default function RulesGateNotice({ serverId }: { serverId: string }): React.JSX.Element | null {
  return useRulesPending(serverId) ? <RulesGateBar serverId={serverId} /> : null
}
