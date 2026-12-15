import CS2ContaSection from '../../cs2/components/CS2ContaPanel'
import DotaContaSection from '../../dota/components/DotaContaPanel'
import RiotContaSection from '../../riot/components/RiotContaPanel'

/**
 * Configurações → Contas de jogo: a conta de cada jogo com resultado
 * automático nos palpites. Cada uma some quando a integração dela está
 * desligada no servidor.
 */
function ContasDeJogoSection(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <RiotContaSection />
      <DotaContaSection />
      <CS2ContaSection />
    </div>
  )
}

export default ContasDeJogoSection
