import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { listBans, unbanMember, type ServerBan } from '../../api/servers'
import { actionErrorMessage } from '../../lib/permissionErrors'

/** A lista de banidos: carrega ao abrir e de novo a cada "Tentar de novo". */
function useBans(serverId: string) {
  const [bans, setBans] = useState<ServerBan[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    listBans(serverId)
      .then((list) => !cancelled && (setBans(list ?? []), setFailed(false)))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [serverId, attempt])
  const retry = (): void => {
    setFailed(false)
    setBans(null)
    setAttempt((n) => n + 1)
  }
  return { bans, setBans, failed, retry }
}

/** Quem está banido do servidor, com o motivo, e o Desbanir. */
export function BansSection({ serverId }: { serverId: string }) {
  const { bans, setBans, failed, retry } = useBans(serverId)
  const [busyId, setBusyId] = useState<string | null>(null)
  const unban = async (ban: ServerBan): Promise<void> => {
    setBusyId(ban.user_id)
    try {
      await unbanMember(serverId, ban.user_id)
      setBans((cur) => (cur ?? []).filter((b) => b.user_id !== ban.user_id))
      showToast(`${ban.display_name || ban.username} foi desbanido(a).`)
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível desbanir.'), 'error')
    } finally {
      setBusyId(null)
    }
  }
  if (failed) {
    return (
      <View style={styles.inline}>
        <Text style={styles.muted}>Não foi possível carregar os banimentos.</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
          <Text style={styles.link}>Tentar de novo</Text>
        </Pressable>
      </View>
    )
  }
  if (bans === null) return <ActivityIndicator color={colors.textMuted} accessibilityLabel="Carregando banimentos" />
  if (bans.length === 0) return <Text style={styles.muted}>Ninguém está banido deste servidor.</Text>
  return (
    <View style={styles.list}>
      {bans.map((ban) => {
        const name = ban.display_name || ban.username
        return (
          <View key={ban.user_id} style={styles.row}>
            <Avatar name={name} uri={ban.avatar_url} size={36} />
            <View style={styles.texts}>
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
              <Text style={styles.reason} numberOfLines={2}>
                {ban.reason ? `Motivo: ${ban.reason}` : 'Sem motivo informado'}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Desbanir ${name}`} accessibilityState={{ disabled: busyId === ban.user_id }} disabled={busyId === ban.user_id} onPress={() => void unban(ban)} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
              <Text style={styles.actionText}>Desbanir</Text>
            </Pressable>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  inline: { gap: spacing.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  retry: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  link: { color: colors.textBrand, fontSize: fontSize.sm, fontWeight: '700' },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  reason: { color: colors.textMuted, fontSize: fontSize.xs },
  action: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.08)' },
  pressed: { opacity: 0.75 },
  actionText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500' }
})
