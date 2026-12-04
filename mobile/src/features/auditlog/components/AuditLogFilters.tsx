import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { ACTION_GROUPS, actionInfo } from '../lib/auditActions'
import type { AuditFilter } from '../lib/auditPages'

export interface ActorOption {
  id: string
  name: string
}

interface Option {
  value: string
  label: string
  /** Começa um grupo (o <optgroup> do desktop). */
  group?: string
}

const ACTION_OPTIONS: Option[] = [
  { value: '', label: 'Todas as ações' },
  ...ACTION_GROUPS.flatMap((g) => g.actions.map((action, i) => ({ value: action, label: actionInfo(action).label, group: i === 0 ? g.label : undefined })))
]

/** Um filtro: o botão com o valor escolhido e a lista para trocar (o <select> do desktop). */
function Picker({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value) ?? options[0]
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current?.label ?? ''}`} onPress={() => setOpen(true)} style={({ pressed }) => [styles.select, pressed && styles.pressed]}>
        <Text style={styles.selectText} numberOfLines={1}>
          {current?.label}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      {open ? (
        <ModalSheet title={label} onClose={() => setOpen(false)}>
          <ScrollView style={styles.sheet}>
            {options.map((o) => (
              <View key={o.value}>
                {o.group ? <Text style={styles.group}>{o.group}</Text> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={o.label}
                  accessibilityState={{ checked: o.value === value }}
                  onPress={() => {
                    onChange(o.value)
                    setOpen(false)
                  }}
                  style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                >
                  <Text style={styles.optionText}>{o.label}</Text>
                  {o.value === value ? <Ionicons name="checkmark" size={18} color={colors.brand} /> : null}
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </ModalSheet>
      ) : null}
    </View>
  )
}

/** Filtros do registro: quem fez e o tipo de ação. */
export function AuditLogFilters({ filter, actors, onChange }: { filter: AuditFilter; actors: ActorOption[]; onChange: (next: AuditFilter) => void }) {
  const actorOptions: Option[] = [{ value: '', label: 'Todos os usuários' }, ...actors.map((a) => ({ value: a.id, label: a.name }))]
  return (
    <View style={styles.filters}>
      <Picker label="Filtrar por usuário" options={actorOptions} value={filter.actorId ?? ''} onChange={(actorId) => onChange({ ...filter, actorId })} />
      <Picker label="Filtrar por ação" options={ACTION_OPTIONS} value={filter.action ?? ''} onChange={(action) => onChange({ ...filter, action })} />
    </View>
  )
}

const styles = StyleSheet.create({
  filters: { gap: spacing.md },
  field: { gap: spacing.xs },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '500' },
  select: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  selectText: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  pressed: { opacity: 0.75 },
  sheet: { maxHeight: 420 },
  group: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, paddingTop: spacing.md, paddingBottom: spacing.xs, paddingHorizontal: spacing.sm },
  option: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  optionText: { flex: 1, color: colors.textNormal, fontSize: fontSize.md }
})
