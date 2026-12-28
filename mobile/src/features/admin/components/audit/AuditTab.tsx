import { useRouter, type Href } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { SelectField } from '../../../../shared/ui/SelectField'
import { Card } from '../../../team/components/kit/Blocks'
import { PagedList } from '../../../team/components/kit/PagedList'
import { accountRoute, serverRoute } from '../../../team/lib/teamArea'
import type { AuditEntry, AuditFilters } from '../../api/admin'
import { useAuditFilters, useAuditList } from '../../hooks/useAudit'
import { actionLabel, actionOptionLabel, actorLabel, auditDetailParts, auditTarget, targetTypeLabel } from '../../lib/auditLabels'
import { dateTimeLabel } from '../../lib/format'

/** A tela do alvo (conta ou servidor); outro tipo não abre nada. */
function targetRoute(entry: AuditEntry): Href | null {
  if (entry.target_type === 'usuario') return accountRoute(entry.target_id)
  if (entry.target_type === 'servidor') return serverRoute(entry.target_id)
  return null
}

function Entry({ entry }: { entry: AuditEntry }) {
  const router = useRouter()
  const to = targetRoute(entry)
  const text = `${actorLabel(entry.actor)} ${actionLabel(entry.action)}`
  const target = `${targetTypeLabel(entry.target_type)}: ${auditTarget(entry)}`
  const detail = auditDetailParts(entry.detail).join(' · ')
  return (
    <Card label={`${text}. ${target}`} onPress={to ? () => router.push(to) : undefined}>
      <Text style={styles.when}>{dateTimeLabel(entry.created_at)}</Text>
      <Text style={styles.text}>{text}</Text>
      <Text style={to ? styles.link : styles.text}>{target}</Text>
      {detail ? <Text style={styles.when}>{detail}</Text> : null}
    </Card>
  )
}

const ALL = { value: '', label: 'Todas' }

interface FiltersProps {
  filters: AuditFilters | null
  actor: string
  action: string
  onActor: (id: string) => void
  onAction: (action: string) => void
}

/** Os seletores da auditoria: pessoa do time e tipo de ação. */
function Filters({ filters, actor, action, onActor, onAction }: FiltersProps) {
  const people = (filters?.actors ?? []).map((p) => ({ value: p.id, label: actorLabel(p) }))
  const actions = (filters?.actions ?? []).map((a) => ({ value: a, label: actionOptionLabel(a) }))
  return (
    <View style={styles.filters}>
      <View style={styles.filter}>
        <SelectField label="Pessoa do time" value={actor} options={[ALL, ...people]} onChange={onActor} />
      </View>
      <View style={styles.filter}>
        <SelectField label="Ação" value={action} options={[ALL, ...actions]} onChange={onAction} />
      </View>
    </View>
  )
}

/** Aba Auditoria: o que o time fez no painel, da mais nova à mais velha. */
export function AuditTab() {
  const [actor, setActor] = useState('')
  const [action, setAction] = useState('')
  const { state, reload: reloadFilters } = useAuditFilters()
  const { list, loadMore, reload } = useAuditList(actor, action)
  return (
    <>
      <Filters filters={state.status === 'ready' ? state.data : null} actor={actor} action={action} onActor={setActor} onAction={setAction} />
      {state.status === 'error' ? (
        <View style={styles.filters}>
          <LoadFailed text="Não foi possível carregar os filtros." onRetry={reloadFilters} />
        </View>
      ) : null}
      <PagedList list={list} empty="Nenhuma ação registrada com esses filtros." onRetry={reload} onMore={loadMore} renderItem={(e) => <Entry entry={e} />} />
    </>
  )
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  filter: { flexGrow: 1, flexBasis: 140 },
  when: { color: colors.textMuted, fontSize: fontSize.xs },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  link: { color: colors.textLink, fontSize: fontSize.sm, fontWeight: '600' }
})
