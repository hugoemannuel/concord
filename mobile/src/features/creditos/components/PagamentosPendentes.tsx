import { StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { colors, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import type { CreditsView, TopUp } from '../api/creditos'
import { partialNotice } from '../lib/creditos'
import { CANCEL_CONFIRM, CRYPTO_SHORT, pendingDetail, pendingTitle, topUpMethod } from '../lib/metodos'
import { usePendentesStore } from '../store/pendentesStore'
import { useRecargaStore } from '../store/recargaStore'
import { passo, StepError } from './passos'

function Actions({ topUp }: { topUp: TopUp }) {
  return (
    <View style={passo.row}>
      <View style={passo.grow}>
        <Button title="Continuar" onPress={() => useRecargaStore.getState().resume(topUp)} />
      </View>
      <View style={passo.grow}>
        <Button title="Cancelar" variant="secondary" onPress={() => usePendentesStore.getState().ask(topUp.id)} />
      </View>
    </View>
  )
}

function ConfirmCancel() {
  const { busy, error, dismiss, cancel } = usePendentesStore()
  return (
    <View style={passo.step}>
      <Text style={passo.text}>{CANCEL_CONFIRM}</Text>
      <View style={passo.row}>
        <View style={passo.grow}>
          <Button title="Voltar" variant="secondary" disabled={busy} onPress={dismiss} />
        </View>
        <View style={passo.grow}>
          <Button title="Cancelar pagamento" variant="danger" loading={busy} onPress={() => void cancel()} />
        </View>
      </View>
      <StepError text={error} />
    </View>
  )
}

function Row({ topUp, now }: { topUp: TopUp; now: number }) {
  const confirming = usePendentesStore((s) => s.confirming === topUp.id)
  const detail = pendingDetail(topUp, now)
  return (
    <View style={styles.card}>
      <Text style={passo.strong}>{pendingTitle(topUp)}</Text>
      {detail ? <Text style={passo.muted}>{detail}</Text> : null}
      {topUpMethod(topUp) === 'crypto' ? <Text style={passo.muted}>{CRYPTO_SHORT}</Text> : null}
      {confirming ? <ConfirmCancel /> : <Actions topUp={topUp} />}
    </View>
  )
}

/** "Pagamentos pendentes": cada recarga esperando pagamento, com "Continuar" e "Cancelar". */
export function PagamentosPendentes({ view }: { view: CreditsView }) {
  const now = useNow(30_000)
  const { pending, partial = [] } = view
  if (pending.length === 0 && partial.length === 0) return null
  return (
    <SettingsBlock title="Pagamentos pendentes">
      {pending.map((t) => (
        <Row key={t.id} topUp={t} now={now} />
      ))}
      {partial.map((t) => (
        <View key={t.id} style={styles.card}>
          <Text style={passo.strong}>{pendingTitle(t)}</Text>
          <Text style={passo.muted}>{partialNotice(t)}</Text>
        </View>
      ))}
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgSurface, padding: spacing.md }
})
