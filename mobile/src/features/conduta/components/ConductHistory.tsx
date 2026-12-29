import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { ConductHistoryEntry } from '../api/conduta'
import { useRequestHistory, type HistoryState } from '../hooks/useRequestHistory'
import { actionLabel, historyLimitNote, historyWarning, recordDate } from '../lib/conductText'
import { ProofList } from './ProofThumb'

function Entry({ serverId, entry }: { serverId: string; entry: ConductHistoryEntry }) {
  return (
    <View style={styles.entry}>
      <Text style={styles.meta}>
        <Text style={styles.strong}>{actionLabel(entry.action)}</Text> em <Text style={styles.strong}>{entry.server_name}</Text> · {recordDate(entry.created_at)}
      </Text>
      <Text selectable style={styles.reason}>
        {entry.reason}
      </Text>
      <ProofList serverId={serverId} proofIds={entry.proof_ids} />
    </View>
  )
}

/** O corpo do histórico conforme o carregamento. */
export function HistoryBody({ serverId, state, count }: { serverId: string; state: HistoryState; count: number }) {
  if (state.status === 'loading') return <Text style={styles.meta}>Carregando o histórico…</Text>
  if (state.status === 'failed') return <Text style={styles.failed}>Não foi possível carregar o histórico.</Text>
  if (state.entries.length === 0) return <Text style={styles.meta}>Nenhum registro visível agora.</Text>
  const note = historyLimitNote(count, state.entries.length)
  return (
    <>
      {state.entries.map((e) => (
        <Entry key={e.id} serverId={serverId} entry={e} />
      ))}
      {note ? <Text style={styles.meta}>{note}</Text> : null}
    </>
  )
}

/**
 * Aparece sozinho no pedido de entrada de quem tem registro de má conduta: de que
 * servidor, quando, o motivo e as provas (ADR 0100). Cópia adaptada do desktop.
 */
export function ConductHistory({ serverId, requestId, count }: { serverId: string; requestId: string; count: number }) {
  const state = useRequestHistory(serverId, requestId)
  return (
    <View style={styles.box}>
      <View style={styles.header}>
        <Ionicons name="alert-circle" size={18} color={colors.textWarning} />
        <View style={styles.headerTexts}>
          <Text style={styles.warning}>{historyWarning(count)}</Text>
          <Text style={styles.hint}>Veja quem registrou e quando antes de decidir. A pessoa não é avisada de que você viu.</Text>
        </View>
      </View>
      <HistoryBody serverId={serverId} state={state} count={count} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.yellow, backgroundColor: colors.bgAccent },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headerTexts: { flex: 1, minWidth: 0, gap: 2 },
  warning: { color: colors.textWarning, fontSize: fontSize.sm, fontWeight: '600' },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs },
  entry: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderNormal },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  failed: { color: colors.textDanger, fontSize: fontSize.xs },
  strong: { color: colors.textStrong, fontWeight: '600' },
  reason: { color: colors.textNormal, fontSize: fontSize.sm }
})
