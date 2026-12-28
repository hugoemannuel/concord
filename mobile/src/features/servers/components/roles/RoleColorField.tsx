import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { styleEdits, type RoleDraft, type RoleEdits } from '../../lib/roleEdits'
import { StyledName } from '../../../profile/components/name/StyledName'
import { roleInk, type ColoredRole } from '../../lib/roleInk'
import type { RoleColorStyle } from '../../lib/roleLook'
import { ColorChoice } from './ColorChoice'

const STYLES: { id: RoleColorStyle; label: string }[] = [
  { id: 'solid', label: 'Lisa' },
  { id: 'gradient', label: 'Degradê' },
  { id: 'holographic', label: 'Holográfica' }
]

export type RoleChange = <K extends keyof RoleEdits>(field: K, value: RoleEdits[K]) => void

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

/** As duas cores do degradê. */
function GradientColors({ draft, onChange }: { draft: RoleDraft; onChange: RoleChange }) {
  return (
    <>
      <Text style={styles.hint}>Primeira cor</Text>
      <ColorChoice label="Primeira cor" value={draft.color} onPick={(c) => onChange('color', c)} />
      <Text style={styles.hint}>Segunda cor</Text>
      <ColorChoice label="Segunda cor" value={draft.colorSecondary} onPick={(c) => onChange('colorSecondary', c)} />
    </>
  )
}

/** A holográfica pinta mesmo sem uma cor escolhida. */
const drawn = ({ color, colorStyle, colorSecondary }: RoleDraft): ColoredRole => ({
  color: color ?? (colorStyle === 'holographic' ? 0 : null),
  color_style: colorStyle,
  color_secondary: colorSecondary
})

/** Cor do cargo: o estilo (lisa, degradê ou holográfica), as cores dele e a prévia do nome. */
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
      {draft.colorStyle === 'solid' ? <ColorChoice label="Cor do cargo" value={draft.color} none onPick={(c) => onChange('color', c)} /> : null}
      {draft.colorStyle === 'gradient' ? <GradientColors draft={draft} onChange={onChange} /> : null}
      <StyledName name={draft.name.trim() || 'Nome'} nameStyle={null} roleColors={roleInk(drawn(draft))} style={styles.preview} />
      <Text style={styles.hint}>
        O nome de quem tem o cargo aparece com essa cor (vale a do cargo mais alto que tem cor).
        {draft.colorStyle === 'solid' ? '' : ' Quem usa uma versão antiga do app vê só a primeira cor.'}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  preview: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', marginTop: spacing.xs },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  styles: { flexDirection: 'row', gap: spacing.xs },
  style: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  styleOn: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  styleText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '500' },
  styleTextOn: { color: colors.textStrong }
})
