import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import type { ServerConductRecord } from '../api/conduta'
import { conductErrorMessage } from '../lib/conductForm'
import { actionLabel, recordDate } from '../lib/conductText'
import { useConductRecordsStore } from '../store/conductRecordsStore'
import { ProofList } from './ProofThumb'

const nameOf = (record: ServerConductRecord): string => record.display_name || record.username

function RecordRow({ serverId, record, onWithdraw }: { serverId: string; record: ServerConductRecord; onWithdraw: () => void }) {
  const name = nameOf(record)
  return (
    <View style={styles.row}>
      <View style={styles.who}>
        <Avatar name={name} uri={record.avatar_url} size={36} />
        <View style={styles.texts}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta}>
            {`${actionLabel(record.action)} · ${recordDate(record.created_at)}${record.hidden ? ' · ocultado pelo time da Salinha' : ''}`}
          </Text>
        </View>
        <Button title="Retirar" label={`Retirar o registro de ${name}`} variant="secondary" onPress={onWithdraw} />
      </View>
      <Text selectable style={styles.reason}>
        {record.reason}
      </Text>
      <ProofList serverId={serverId} proofIds={record.proof_ids} />
    </View>
  )
}

/** Carrega ao abrir e de novo a cada "Tentar de novo". */
function useRecords(serverId: string) {
  const records = useConductRecordsStore((s) => s.byServer[serverId])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    useConductRecordsStore
      .getState()
      .load(serverId)
      .then(() => setFailed(false))
      .catch(() => setFailed(true))
  }, [serverId, attempt])
  const retry = (): void => {
    setFailed(false)
    setAttempt((n) => n + 1)
  }
  return { records, failed, retry }
}

function RecordsBody({ serverId, onWithdraw }: { serverId: string; onWithdraw: (record: ServerConductRecord) => void }) {
  const { records, failed, retry } = useRecords(serverId)
  if (failed) return <LoadFailed text="Não foi possível carregar os registros." onRetry={retry} />
  if (!records) return <ActivityIndicator color={colors.textMuted} accessibilityLabel="Carregando registros" />
  if (records.length === 0) return <Text style={styles.empty}>Nenhum registro de má conduta feito por este servidor.</Text>
  return (
    <View style={styles.list}>
      {records.map((r) => (
        <RecordRow key={r.id} serverId={serverId} record={r} onWithdraw={() => onWithdraw(r)} />
      ))}
    </View>
  )
}

/** Configurações › Banimentos: os registros de má conduta que este servidor fez, com Retirar. */
export function ServerConductRecords({ serverId }: { serverId: string }) {
  const [withdrawing, setWithdrawing] = useState<ServerConductRecord | null>(null)
  const withdraw = async (record: ServerConductRecord): Promise<void> => {
    try {
      await useConductRecordsStore.getState().withdraw(serverId, record.id)
      showToast('Registro retirado.')
    } catch (err) {
      showToast(conductErrorMessage(err, 'Não foi possível retirar o registro.'), 'error')
    }
  }
  return (
    <SettingsBlock title="Registros de má conduta" hint="Aparecem para a moderação de outro servidor quando a pessoa pede para entrar lá. Retire se foi engano ou se a pessoa foi perdoada.">
      <RecordsBody serverId={serverId} onWithdraw={setWithdrawing} />
      {withdrawing ? (
        <ConfirmSheet title="Retirar registro" confirmLabel="Retirar" onConfirm={() => withdraw(withdrawing)} onClose={() => setWithdrawing(null)}>
          O registro e as provas são apagados e deixam de aparecer para outros servidores. Não dá para desfazer.
        </ConfirmSheet>
      ) : null}
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  row: { gap: spacing.sm, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  reason: { color: colors.textNormal, fontSize: fontSize.sm }
})
