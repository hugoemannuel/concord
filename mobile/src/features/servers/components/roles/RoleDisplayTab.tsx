import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { roleColorCss, type Role } from '../../lib/permissions'
import type { RoleDraft, RoleEdits } from '../../lib/roleEdits'

// As cores prontas do desktop (RoleDisplayTab.tsx); o seletor livre de cor fica só no desktop.
const SWATCHES = [0x1abc9c, 0x2ecc71, 0x3498db, 0x9b59b6, 0xe91e63, 0xf1c40f, 0xe67e22, 0xe74c3c, 0x95a5a6, 0x607d8b]

type Change = <K extends keyof RoleEdits>(field: K, value: RoleEdits[K]) => void

function Swatch({ color, selected, onPress }: { color: number | null; selected: boolean; onPress: () => void }) {
  const css = roleColorCss(color)
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={css ? `Cor ${css}` : 'Sem cor'}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.swatch, { backgroundColor: css ?? 'transparent' }, selected ? styles.selected : css ? null : styles.none]}
    >
      {css ? null : <Ionicons name="ban-outline" size={18} color={colors.textMuted} />}
    </Pressable>
  )
}

/** Aba "Exibição": nome, cor, grupo próprio na lista de membros e se qualquer pessoa pode mencionar. */
export function RoleDisplayTab({ role, draft, onChange, disabled }: { role: Role; draft: RoleDraft; onChange: Change; disabled: boolean }) {
  return (
    <View style={styles.tab} pointerEvents={disabled ? 'none' : 'auto'}>
      <Input label="Nome do cargo" value={draft.name} maxLength={32} editable={!disabled && !role.is_system} onChangeText={(v) => onChange('name', v)} />
      <View style={styles.field}>
        <Text style={styles.label}>Cor do cargo</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Cor do cargo" style={styles.swatches}>
          <Swatch color={null} selected={draft.color === null} onPress={() => onChange('color', null)} />
          {SWATCHES.map((c) => (
            <Swatch key={c} color={c} selected={draft.color === c} onPress={() => onChange('color', c)} />
          ))}
        </View>
        <Text style={styles.hint}>O nome de quem tem o cargo aparece com essa cor (vale a do cargo mais alto que tem cor).</Text>
      </View>
      {role.is_system ? null : (
        <>
          <SwitchRow title="Exibir membros separadamente" description="Quem está online com este cargo ganha um grupo próprio na lista de membros." value={draft.hoist} onChange={(v) => onChange('hoist', v)} disabled={disabled} />
          <SwitchRow title="Permitir que qualquer pessoa mencione este cargo" value={draft.mentionable} onChange={(v) => onChange('mentionable', v)} disabled={disabled} />
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  tab: { gap: spacing.lg },
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  none: { borderColor: colors.borderNormal },
  selected: { borderColor: colors.textStrong },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
