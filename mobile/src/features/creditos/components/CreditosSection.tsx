import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import type { CreditsView } from '../api/creditos'
import { blockedMessage } from '../lib/creditos'
import { formatPontos } from '../lib/pontos'
import { canSendGift } from '../lib/presente'
import { canSendOwn } from '../lib/transferir'
import { useCreditosStore } from '../store/creditosStore'
import { usePresenteStore } from '../store/presenteStore'
import { useRecargaStore } from '../store/recargaStore'
import { ExtratoList } from './ExtratoList'
import { PagamentosPendentes } from './PagamentosPendentes'
import { passo } from './passos'
import { PresenteSheet } from './PresenteSheet'
import { RecargaSheet } from './RecargaSheet'

/** "Comprar pontos" (com a compra ligada) e "Enviar presente" (comprando ou do próprio saldo). */
function Actions({ view }: { view: CreditsView }) {
  const blocked = view.enabled && !view.can_top_up ? blockedMessage(view.blocked) : ''
  return (
    <View style={passo.step}>
      {view.enabled ? <Button title="Comprar pontos" disabled={!view.can_top_up} onPress={useRecargaStore.getState().show} /> : null}
      {view.enabled || canSendOwn(view) ? <Button title="Enviar presente" variant="secondary" disabled={!canSendGift(view)} onPress={usePresenteStore.getState().show} /> : null}
      {blocked ? <Text style={passo.muted}>{blocked}</Text> : null}
    </View>
  )
}

/** As janelas abertas: "Comprar pontos" e "Enviar presente". */
function Sheets({ view }: { view: CreditsView }) {
  const recharging = useRecargaStore((s) => s.open)
  const gifting = usePresenteStore((s) => s.open)
  return (
    <>
      {recharging ? <RecargaSheet view={view} /> : null}
      {gifting ? <PresenteSheet view={view} /> : null}
    </>
  )
}

/** Configurações > Pontos: saldo, compra, presente, pagamentos pendentes e extrato. */
export function CreditosSection() {
  const view = useCreditosStore((s) => s.view)
  const failed = useCreditosStore((s) => s.failed)
  const load = (): void => void useCreditosStore.getState().load()

  // Ao abrir a seção, o saldo e o extrato vêm frescos.
  useEffect(load, [])

  if (!view) return failed ? <LoadFailed text="Não foi possível carregar os pontos." onRetry={load} /> : <ActivityIndicator color={colors.textMuted} />
  const negative = view.balance_cents < 0
  return (
    <View style={styles.body}>
      <View style={styles.balanceBox}>
        <Text style={passo.muted}>Seu saldo</Text>
        <Text style={[styles.balance, negative && styles.negative]}>{formatPontos(view.balance_cents)}</Text>
      </View>
      <Actions view={view} />
      {negative ? <Text style={styles.notice}>Seu saldo ficou negativo por causa de um estorno. Ele volta ao normal na próxima compra.</Text> : null}
      <PagamentosPendentes view={view} />
      <SettingsBlock title="Extrato">
        <ExtratoList entries={view.entries} />
      </SettingsBlock>
      <Sheets view={view} />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg },
  balanceBox: { gap: spacing.xs, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  balance: { color: colors.textStrong, fontSize: fontSize.xxl, fontWeight: '700', fontVariant: ['tabular-nums'] },
  negative: { color: colors.textDanger },
  notice: { color: colors.textDanger, fontSize: fontSize.sm }
})
