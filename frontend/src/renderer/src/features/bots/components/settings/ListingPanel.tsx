import Button from '../../../../shared/ui/Button'
import { requestListing, withdrawListing, type Bot, type BotListing } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { listingBlock } from '../../lib/listingView'
import { useMyBotsStore } from '../../store/myBotsStore'
import Panel from '../Panel'

const TEXT: Record<BotListing, string> = {
  none: 'A vitrine é a lista de bots que qualquer pessoa vê no app. O time da Salinha confere cada um antes.',
  pending: 'O time está conferindo o seu bot. Se você mudar o perfil, vale o novo.',
  approved: 'O seu bot está na vitrine. Mudar nome, foto, bio, cor ou descrição manda para nova conferência.',
  rejected: 'O time não aceitou desta vez. Ajuste o que foi pedido e tente de novo.'
}

/** Pedir para entrar na vitrine, acompanhar e sair. */
export default function ListingPanel({ bot }: { bot: Bot }): React.JSX.Element {
  const { busy, run } = useBusy()
  const act = (action: (botId: string) => Promise<Bot>): void =>
    void run(async () => useMyBotsStore.getState().replace(await action(bot.id)))
  const canAsk = bot.listing === 'none' || bot.listing === 'rejected'
  const block = listingBlock(bot)

  return (
    <Panel title="Vitrine de bots" hint={TEXT[bot.listing]}>
      {bot.listing_note && (
        <p className="break-words rounded-lg bg-fg/5 px-3 py-2 text-ds-sm text-normal">
          Recado do time: {bot.listing_note}
        </p>
      )}
      {canAsk ? (
        <div className="flex flex-col items-start gap-2">
          <Button loading={busy} disabled={block !== null} onClick={() => act(requestListing)}>
            Pedir para entrar na vitrine
          </Button>
          {block && <p className="text-ds-xs text-muted">{block}</p>}
        </div>
      ) : (
        <Button variant="ghost" className="self-start" loading={busy} onClick={() => act(withdrawListing)}>
          {bot.listing === 'pending' ? 'Desistir do pedido' : 'Tirar da vitrine'}
        </Button>
      )}
    </Panel>
  )
}
