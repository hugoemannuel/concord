import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { roleColorCss } from '../../lib/permissions'
import { styleEdits, type RoleDraft, type RoleEdits } from '../../lib/roleEdits'
import type { RoleColorStyle } from '../../lib/roleLook'

// As cores prontas do desktop (RoleColorField.tsx); o seletor livre de cor fica só no desktop.
const SWATCHES = [0x1abc9c, 0x2ecc71, 0x3498db, 0x9b59b6, 0xe91e63, 0xf1c40f, 0xe67e22, 0xe74c3c, 0x95a5a6, 0x607d8b]
const STYLES: { id: RoleColorStyle; label: string }[] = [
  { id: 'solid', label: 'Lisa' },
  { id: 'gradient', label: 'Degradê' },
  { id: 'holographic', label: 'Holográfica' }
]

export type RoleChange = <K extends keyof RoleEdits>(field: K, value: RoleEdits[K]) => void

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

/** Uma fileira de cores prontas; `none` acrescenta o "Sem cor". */
function Swatches({ label, value, none = false, onPick }: { label: string; value: number | null; none?: boolean; onPick: (color: number | null) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.swatches}>
      {none ? <Swatch color={null} selected={value === null} onPress={() => onPick(null)} /> : null}
      {SWATCHES.map((c) => (
        <Swatch key={c} color={c} selected={value === c} onPress={() => onPick(c)} />
      ))}
    </View>
  )
}

function StyleTabs({ value, onPick }: { value: RoleColorStyle; onPick: (style: RoleColorStyle) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Estilo da cor" style={styles.styles}>
      {STYLES.map(({ id, label }) => (
        <Pressable key={id} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: value === id }} onPress={() => onPick(id)} style={[styles.style, value === id && styles.styleOn]}>
          <Text style={[styles.styleText, value === id && styles.styleTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

/** Cor do cargo: o estilo (lisa, degradê ou holográfica) e as cores dele. */
export function RoleColorField({ draft, onChange }: { draft: RoleDraft; onChange: RoleChange }) {
  const pickStyle = (style: RoleColorStyle): void => {
    const edits = styleEdits(draft, style)
    onChange('colorStyle', edits.colorStyle)
    if (edits.color !== undefined) onChange('color', edits.color)
    if (edits.colorSecondary !== undefined) onChange('colorSecondary', edits.colorSecondary)
  }
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Cor do cargo</Text>
      <StyleTabs value={draft.colorStyle} onPick={pickStyle} />
      {draft.colorStyle === 'solid' ? <Swatches label="Cor do cargo" value={draft.color} none onPick={(c) => onChange('color', c)} /> : null}
      {draft.colorStyle === 'gradient' ? (
        <>
          <Text style={styles.hint}>Primeira cor</Text>
          <Swatches label="Primeira cor" value={draft.color} onPick={(c) => onChange('color', c)} />
          <Text style={styles.hint}>Segunda cor</Text>
          <Swatches label="Segunda cor" value={draft.colorSecondary} onPick={(c) => onChange('colorSecondary', c)} />
        </>
      ) : null}
      <Text style={styles.hint}>
        O nome de quem tem o cargo aparece com essa cor (vale a do cargo mais alto que tem cor).
        {draft.colorStyle === 'solid' ? '' : ' No celular aparece só a primeira cor.'}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  none: { borderColor: colors.borderNormal },
  selected: { borderColor: colors.textStrong },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  styles: { flexDirection: 'row', gap: spacing.xs },
  style: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  styleOn: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  styleText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '500' },
  styleTextOn: { color: colors.textStrong }
})
