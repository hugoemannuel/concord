import { useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useAuditLog } from '../hooks/useAuditLog'
import { actorOptions } from '../lib/auditActors'
import type { AuditFilter } from '../lib/auditPages'
import { AuditLogFilters } from './AuditLogFilters'
import { AuditLogItem } from './AuditLogItem'

const NONE: never[] = []

function ListFooter({ loading, failed, hasMore, onMore, onRetry }: { loading: boolean; failed: boolean; hasMore: boolean; onMore: () => void; onRetry: () => void }) {
  if (loading) return <ActivityIndicator accessibilityLabel="Carregando o registro" color={colors.brand} style={styles.spinner} />
  if (failed) {
    return (
      <View style={styles.failed}>
        <Text style={styles.muted}>Não foi possível carregar o registro de auditoria.</Text>
        <Button title="Tentar de novo" variant="secondary" onPress={onRetry} />
      </View>
    )
  }
  return hasMore ? <Button title="Carregar mais" variant="secondary" onPress={onMore} /> : null
}

/**
 * Configurações do servidor › Registro de auditoria: quem fez cada ação de moderação e administração, do mais
 * recente para o mais antigo, com filtro por usuário e por ação (o servidor confere a permissão de novo).
 */
export function AuditLogSection({ serverId }: { serverId: string }) {
  const members = useServerMembersStore((s) => s.byServer[serverId] ?? NONE)
  const [filter, setFilter] = useState<AuditFilter>({})
  const log = useAuditLog(serverId, filter)
  const actors = useMemo(() => actorOptions(members), [members])
  const filtered = Boolean(filter.actorId || filter.action)
  return (
    <View style={styles.section}>
      <Text style={styles.muted}>As ações de moderação e administração dos últimos 90 dias: quem fez, o quê e quando.</Text>
      <AuditLogFilters filter={filter} actors={actors} onChange={setFilter} />
      {log.entries.length > 0 ? (
        <View accessibilityLabel="Registro de auditoria" style={styles.list}>
          {log.entries.map((entry) => (
            <AuditLogItem key={entry.id} entry={entry} />
          ))}
        </View>
      ) : null}
      {!log.loading && !log.failed && log.entries.length === 0 ? <Text style={styles.empty}>{filtered ? 'Nenhuma ação encontrada com esses filtros.' : 'Nada foi registrado ainda.'}</Text> : null}
      <ListFooter loading={log.loading} failed={log.failed} hasMore={log.next !== null} onMore={log.loadMore} onRetry={log.retry} />
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', padding: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  spinner: { paddingVertical: spacing.md },
  failed: { gap: spacing.sm, alignItems: 'flex-start' }
})
