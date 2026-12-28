import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { Button } from '../../../../shared/ui/Button'
import { useAuthStore } from '../../../auth/store/authStore'
import { leaveServer, type Server } from '../../api/servers'
import { removeAfter } from '../../lib/leaveServerFlow'

/** O dono não sai: só quem é membro. */
function LeaveButton({ server }: { server: Server }) {
  const [leaving, setLeaving] = useState(false)
  const leave = async (): Promise<void> => {
    setLeaving(true)
    await removeAfter(leaveServer(server.id), server, 'Não foi possível sair do servidor.', `Você saiu de ${server.name}.`)
    setLeaving(false)
  }
  return <Button title="Sair do servidor" variant="danger" loading={leaving} onPress={() => void leave()} />
}

/** No lugar dos canais de um servidor suspenso pela equipe da Salinha (o SuspendedServerView do desktop): o que houve e o motivo. */
export function SuspendedServerView({ server }: { server: Server }) {
  const meId = useAuthStore((s) => s.user?.id)
  const canLeave = meId !== undefined && server.owner_id !== meId
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screen}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View>
            <Avatar name={server.name} uri={server.icon_url} size={56} square />
            <View style={styles.mark}>
              <Ionicons name="ban" size={14} color={colors.white} />
            </View>
          </View>
          <View style={styles.names}>
            <Text style={styles.server}>{server.name}</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Este servidor foi suspenso
            </Text>
          </View>
        </View>
        <Text style={styles.text}>O acesso a este servidor foi bloqueado pela equipe da Salinha.</Text>
        <View style={styles.reason}>
          <Text style={styles.label}>Motivo</Text>
          <Text style={styles.reasonText}>{server.suspended_reason?.trim() || 'Nenhum motivo informado.'}</Text>
        </View>
        <Text style={styles.hint}>Se o servidor for reativado pela equipe, os canais e as mensagens voltam ao normal.</Text>
        {canLeave ? <LeaveButton server={server} /> : null}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bgPrimary },
  screen: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 448, gap: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mark: { position: 'absolute', right: -4, bottom: -4, width: 24, height: 24, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.redStrong },
  names: { flex: 1, minWidth: 0 },
  server: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  reason: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  reasonText: { color: colors.textStrong, fontSize: fontSize.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
