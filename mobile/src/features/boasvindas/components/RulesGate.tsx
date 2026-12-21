import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useWelcomeLoad } from '../hooks/useWelcomeLoad'
import { useBoasVindasStore, useRulesPending } from '../store/boasVindasStore'

/** O campo de mensagem; para quem ainda não aceitou as regras do servidor, o aviso no lugar dele. */
export function RulesGate({ serverId, children }: { serverId: string | undefined; children: ReactNode }) {
  // O canal também abre por notificação, sem passar pela lista do servidor.
  useWelcomeLoad(serverId)
  const pending = useRulesPending(serverId)
  if (!pending || !serverId) return <>{children}</>
  return (
    <View style={styles.bar}>
      <Text style={styles.text}>Aceite as regras do servidor para escrever, reagir e entrar em call.</Text>
      <Button title="Ver as regras" onPress={() => useBoasVindasStore.getState().openEntry(serverId)} />
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { gap: spacing.md, padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  text: { color: colors.textNormal, fontSize: fontSize.sm }
})
