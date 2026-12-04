import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import type { AuditEntry } from '../api/auditLog'
import { describeEntry, sentenceText } from '../lib/auditActions'
import { describeChanges, isPermissionRow, type DetailRow } from '../lib/auditDetails'
import { AuditActionIcon } from './AuditActionIcon'

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

function Sentence({ entry }: { entry: AuditEntry }) {
  return (
    <Text style={styles.sentence}>
      {describeEntry(entry).map((part, i) => (
        <Text key={i} style={part.strong ? styles.strong : undefined}>
          {part.text}
        </Text>
      ))}
    </Text>
  )
}

function DetailValue({ row }: { row: DetailRow }) {
  if (isPermissionRow(row)) {
    return (
      <View style={styles.value}>
        {row.added.length ? <Text style={styles.added}>Liberou: {row.added.join(', ')}</Text> : null}
        {row.removed.length ? <Text style={styles.removed}>Tirou: {row.removed.join(', ')}</Text> : null}
      </View>
    )
  }
  return (
    <Text style={styles.after}>
      {row.before !== undefined ? <Text style={styles.before}>{row.before}</Text> : null}
      {row.before !== undefined ? '  →  ' : null}
      {row.after}
    </Text>
  )
}

/** Os detalhes abertos: cada campo com o antes e o depois. */
function Details({ rows }: { rows: DetailRow[] }) {
  return (
    <View style={styles.details}>
      {rows.map((row, i) => (
        <View key={i} style={styles.detail}>
          <Text style={styles.label}>{row.label}</Text>
          <DetailValue row={row} />
        </View>
      ))}
    </View>
  )
}

/** Uma linha do registro; com mudanças, tocar abre os detalhes (antes e depois). */
export function AuditLogItem({ entry }: { entry: AuditEntry }) {
  const [open, setOpen] = useState(false)
  const rows = describeChanges(entry)
  const when = dateFormat.format(new Date(entry.created_at))
  const body = (
    <View style={styles.row}>
      <AuditActionIcon action={entry.action} />
      <View style={styles.texts}>
        <Sentence entry={entry} />
        <Text style={styles.when}>{when}</Text>
      </View>
      {rows.length ? <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} /> : null}
    </View>
  )
  if (!rows.length) return <View style={styles.item}>{body}</View>
  return (
    <View style={styles.item}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${sentenceText(describeEntry(entry))}, ${when}. ${open ? 'Esconder' : 'Ver'} detalhes`}
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        {body}
      </Pressable>
      {open ? <Details rows={rows} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  item: { borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.md, minHeight: 44 },
  pressed: { backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  sentence: { color: colors.textNormal, fontSize: fontSize.sm },
  strong: { color: colors.textStrong, fontWeight: '600' },
  when: { color: colors.textMuted, fontSize: fontSize.xs },
  details: { gap: spacing.sm, paddingLeft: 36 + spacing.md * 2, paddingRight: spacing.md, paddingBottom: spacing.md },
  detail: { gap: 2 },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  value: { gap: 2 },
  added: { color: colors.textPositive, fontSize: fontSize.xs },
  removed: { color: colors.textDanger, fontSize: fontSize.xs },
  before: { color: colors.textMuted, textDecorationLine: 'line-through' },
  after: { color: colors.textNormal, fontSize: fontSize.xs }
})
