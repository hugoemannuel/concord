import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { requestListing, withdrawListing, type Bot, type BotListing } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { listingBlock } from '../../lib/listingView'
import { useMyBotsStore } from '../../store/myBotsStore'
import { Panel } from '../Panel'

const TEXT: Record<BotListing, string> = {
  none: 'A vitrine é a lista de bots que qualquer pessoa vê no app. O time da Salinha confere cada um antes.',
  pending: 'O time está conferindo o seu bot. Se você mudar o perfil, vale o novo.',
  approved: 'O seu bot está na vitrine. Mudar nome, foto, bio, cor ou descrição manda para nova conferência.',
  rejected: 'O time não aceitou desta vez. Ajuste o que foi pedido e tente de novo.'
}

/** Pedir para entrar na vitrine, acompanhar e sair. */
export function ListingPanel({ bot }: { bot: Bot }) {
  const { busy, run } = useBusy()
  const act = (action: (botId: string) => Promise<Bot>): void => void run(async () => useMyBotsStore.getState().replace(await action(bot.id)))
  const canAsk = bot.listing === 'none' || bot.listing === 'rejected'
  const block = listingBlock(bot)
  return (
    <Panel title="Vitrine de bots" hint={TEXT[bot.listing]}>
      {bot.listing_note ? <Text style={styles.note}>Recado do time: {bot.listing_note}</Text> : null}
      {canAsk ? (
        <>
          <Button title="Pedir para entrar na vitrine" loading={busy} disabled={block !== null} onPress={() => act(requestListing)} />
          {block ? <Text style={styles.muted}>{block}</Text> : null}
        </>
      ) : (
        <Button title={bot.listing === 'pending' ? 'Desistir do pedido' : 'Tirar da vitrine'} variant="secondary" loading={busy} onPress={() => act(withdrawListing)} />
      )}
    </Panel>
  )
}

const styles = StyleSheet.create({
  note: { padding: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: veil(0.05), color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs }
})
