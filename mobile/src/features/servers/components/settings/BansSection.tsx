import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { ServerConductRecords } from '../../../conduta/components/ServerConductRecords'
import { UnbanSheet } from '../../../conduta/components/UnbanSheet'
import { banRecordsOf } from '../../../conduta/lib/conductText'
import { unbanAndWithdraw } from '../../../conduta/lib/unban'
import { useConductRecordsStore } from '../../../conduta/store/conductRecordsStore'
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

const banName = (ban: ServerBan): string => ban.display_name || ban.username

function BanRow({ ban, hasRecord, busy, onUnban }: { ban: ServerBan; hasRecord: boolean; busy: boolean; onUnban: () => void }) {
  const name = banName(ban)
  return (
    <View style={styles.row}>
      <Avatar name={name} uri={ban.avatar_url} size={36} />
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.reason} numberOfLines={2}>
          {ban.reason ? `Motivo: ${ban.reason}` : 'Sem motivo informado'}
        </Text>
        {hasRecord ? <Text style={styles.record}>Com registro de má conduta</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Desbanir ${name}`} accessibilityState={{ disabled: busy }} disabled={busy} onPress={onUnban} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <Text style={styles.actionText}>Desbanir</Text>
      </Pressable>
    </View>
  )
}

/** Quem está banido do servidor, com o motivo e o Desbanir (que pergunta do registro de má conduta, se houver). */
function BanList({ serverId }: { serverId: string }) {
  const { bans, setBans, failed, retry } = useBans(serverId)
  const records = useConductRecordsStore((s) => s.byServer[serverId])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [asking, setAsking] = useState<ServerBan | null>(null)
  const recordsOf = (ban: ServerBan): string[] => banRecordsOf(records, ban.user_id).map((r) => r.id)
  const unban = async (ban: ServerBan, recordIds: string[]): Promise<void> => {
    setBusyId(ban.user_id)
    try {
      const result = await unbanAndWithdraw(serverId, ban.user_id, recordIds, { unban: unbanMember, withdraw: useConductRecordsStore.getState().withdraw })
      setBans((cur) => (cur ?? []).filter((b) => b.user_id !== ban.user_id))
      if (result === 'withdraw_failed') showToast('Não foi possível retirar o registro de má conduta.', 'error')
      else showToast(`${banName(ban)} foi desbanido(a).`)
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível desbanir.'), 'error')
    } finally {
      setBusyId(null)
    }
  }
  const answer = (withdraw: boolean): void => {
    if (asking) void unban(asking, withdraw ? recordsOf(asking) : [])
    setAsking(null)
  }
  if (failed) return <LoadFailed text="Não foi possível carregar os banimentos." onRetry={retry} />
  if (bans === null) return <ActivityIndicator color={colors.textMuted} accessibilityLabel="Carregando banimentos" />
  if (bans.length === 0) return <Text style={styles.muted}>Ninguém está banido deste servidor.</Text>
  return (
    <View style={styles.list}>
      {bans.map((ban) => (
        <BanRow key={ban.user_id} ban={ban} hasRecord={recordsOf(ban).length > 0} busy={busyId === ban.user_id} onUnban={() => (recordsOf(ban).length > 0 ? setAsking(ban) : void unban(ban, []))} />
      ))}
      {asking ? <UnbanSheet name={banName(asking)} onConfirm={answer} onClose={() => setAsking(null)} /> : null}
    </View>
  )
}

/** Configurações › Banimentos: quem está banido e os registros de má conduta do servidor. */
export function BansSection({ serverId }: { serverId: string }) {
  return (
    <View style={styles.section}>
      <BanList serverId={serverId} />
      <ServerConductRecords serverId={serverId} />
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  reason: { color: colors.textMuted, fontSize: fontSize.xs },
  record: { color: colors.textWarning, fontSize: fontSize.xs },
  action: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: veil(0.08) },
  pressed: { opacity: 0.75 },
  actionText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500' }
})
