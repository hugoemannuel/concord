import Button from '../../../shared/ui/Button'
import { useBoasVindasStore } from '../store/boasVindasStore'

/** No lugar do campo de mensagem de quem ainda não aceitou as regras. */
export default function RulesGateBar({ serverId }: { serverId: string }): React.JSX.Element {
  const openEntry = useBoasVindasStore((s) => s.openEntry)
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-subtle bg-input px-4 py-3 text-ds-sm text-normal sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0">Aceite as regras do servidor para escrever, reagir e entrar em call.</p>
      <Button type="button" className="shrink-0" onClick={() => openEntry(serverId)}>
        Ver as regras
      </Button>
    </div>
  )
}
