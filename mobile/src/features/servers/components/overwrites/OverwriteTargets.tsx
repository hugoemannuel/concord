import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import type { OverwriteRow, OverwriteTargetRef } from '../../lib/channelPermissions'
import type { MemberCandidate } from '../../lib/overwriteEditor'
import { RoleDot } from '../roles/RoleDot'

interface OverwriteTargetsProps {
  adding: string
  onAddingChange: (value: string) => void
  candidates: MemberCandidate[]
  rows: OverwriteRow[]
  onSelect: (ref: OverwriteTargetRef) => void
  onAdd: (ref: OverwriteTargetRef) => void
}

function TargetRow({ row, onSelect }: { row: OverwriteRow; onSelect: (ref: OverwriteTargetRef) => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={row.hasRules ? `${row.name}, tem regras neste canal` : row.name} onPress={() => onSelect({ type: row.type, id: row.id })} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {row.type === 'role' ? <RoleDot color={row.color} /> : <Ionicons name="at" size={14} color={colors.textMuted} />}
      <Text style={styles.name} numberOfLines={1}>
        {row.name}
      </Text>
      {row.hasRules ? <View style={styles.rules} /> : null}
      <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
    </Pressable>
  )
}

/** A busca de membro para adicionar e os alvos (cargos e membros com regra): o OverwriteTargetList do desktop. */
export function OverwriteTargets({ adding, onAddingChange, candidates, rows, onSelect, onAdd }: OverwriteTargetsProps) {
  return (
    <View style={styles.wrap}>
      <TextInput accessibilityLabel="Adicionar membro" placeholder="Adicionar membro" placeholderTextColor={colors.textFaint} value={adding} onChangeText={onAddingChange} style={styles.search} />
      {adding.trim() ? (
        <View style={styles.box}>
          {candidates.map((c) => (
            <Pressable key={c.ref.id} accessibilityRole="button" accessibilityLabel={`Adicionar ${c.name}`} onPress={() => onAdd(c.ref)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Ionicons name="person-add-outline" size={16} color={colors.textMuted} />
              <Text style={styles.name}>{c.name}</Text>
            </Pressable>
          ))}
          {candidates.length === 0 ? <Text style={styles.empty}>Ninguém encontrado.</Text> : null}
        </View>
      ) : null}
      <View style={styles.box}>
        {rows.map((row) => (
          <TargetRow key={`${row.type}:${row.id}`} row={row} onSelect={onSelect} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  box: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  pressed: { backgroundColor: colors.bgAccent },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.md, fontWeight: '500' },
  rules: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand },
  empty: { color: colors.textFaint, fontSize: fontSize.sm, padding: spacing.md }
})
