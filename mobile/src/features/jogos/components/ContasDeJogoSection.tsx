import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { loadGameAccounts, useCS2Store, useDotaStore, useGameAccountsEnabled, useRiotStore } from '../store/contasDeJogo'
import { CS2ContaPanel } from './CS2ContaPanel'
import { DotaContaPanel } from './DotaContaPanel'
import { RiotContaPanel } from './RiotContaPanel'

const load = (): void => void loadGameAccounts()

/** Sem nenhuma conta para mostrar: carregando, sem rede ou tudo desligado no servidor. */
function NoAccounts() {
  const failed = [useRiotStore((s) => s.failed), useDotaStore((s) => s.failed), useCS2Store((s) => s.failed)].some(Boolean)
  const loaded = [useRiotStore((s) => s.view), useDotaStore((s) => s.view), useCS2Store((s) => s.view)].every(Boolean)
  if (failed) return <LoadFailed text="Não foi possível carregar." onRetry={load} />
  return loaded ? <Text style={styles.text}>As contas de jogo estão desligadas no momento.</Text> : <ActivityIndicator color={colors.textMuted} />
}

/**
 * Configurações > Contas de jogo: a conta de cada jogo com resultado automático nos palpites. Cada uma some
 * quando a integração dela está desligada no servidor.
 */
export function ContasDeJogoSection() {
  const riot = useRiotStore((s) => s.view)
  const dota = useDotaStore((s) => s.view)
  const cs2 = useCS2Store((s) => s.view)
  const enabled = useGameAccountsEnabled()

  // Ao abrir a seção, as contas vêm frescas.
  useEffect(load, [])

  if (!enabled) return <NoAccounts />
  // Vinculou ou desvinculou: o formulário (key) recomeça com o que o servidor guardou.
  return (
    <View style={styles.body}>
      {riot?.enabled ? <RiotContaPanel key={`riot:${riot.linked}:${riot.riot_id}:${riot.platform}`} view={riot} /> : null}
      {dota?.enabled ? <DotaContaPanel key={`dota:${dota.linked}:${dota.account_id}`} view={dota} /> : null}
      {cs2?.enabled ? <CS2ContaPanel key={`cs2:${cs2.linked}:${cs2.nickname}`} view={cs2} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.xl },
  text: { color: colors.textNormal, fontSize: fontSize.sm }
})
