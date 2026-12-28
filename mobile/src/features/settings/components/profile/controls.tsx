import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { clampTo } from '../../../../shared/lib/sliderValue'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Slider } from '../../../../shared/ui/Slider'
import { StyledName } from '../../../profile/components/name/StyledName'
import type { IconName } from '../../../profile/lib/effectIcons'
import type { NameStyle } from '../../../profile/lib/nameStyle'

export { ColorField, PALETTE } from '../../../../shared/ui/colorPicker/ColorField'

/** Bloco do editor com título (e explicação) e o conteúdo embaixo. */
export function EditorSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {children}
    </View>
  )
}

export function SubLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.subLabel}>{children}</Text>
}

export interface ChipOption {
  id: string
  label: string
  /** O rótulo já mostra a opção (o nome da fonte escrito nela, o do efeito com ele). */
  nameStyle?: Partial<NameStyle>
  /** Família da letra do rótulo (o nome da fonte escrito nela). */
  fontFamily?: string
  icon?: IconName | null
  /** Graus que o ícone gira (as setas de direção são a mesma, girada). */
  turn?: number
  /** Só o ícone aparece; o rótulo fica para o leitor de tela. */
  iconOnly?: boolean
}

function ChipLabel({ option }: { option: ChipOption }) {
  if (option.nameStyle) return <StyledName name={option.label} nameStyle={option.nameStyle} style={styles.chipText} />
  return option.iconOnly ? null : <Text style={[styles.chipText, option.fontFamily ? { fontFamily: option.fontFamily } : null]}>{option.label}</Text>
}

/** Escolha de uma opção entre várias, em fichas que quebram de linha (o "ChipGroup" do desktop). */
export function ChipGroup({ label, options, value, onPick }: { label: string; options: readonly ChipOption[]; value: string; onPick: (id: string) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.chips}>
      {options.map((o) => (
        <Pressable
          key={o.id}
          accessibilityRole="radio"
          accessibilityLabel={o.label}
          accessibilityState={{ selected: value === o.id }}
          onPress={() => onPick(o.id)}
          style={[styles.chip, value === o.id && styles.chipOn]}
        >
          {o.icon ? <Ionicons name={o.icon} size={16} color={colors.textSecondary} style={o.turn ? { transform: [{ rotate: `${o.turn}deg` }] } : undefined} /> : null}
          <ChipLabel option={o} />
        </Pressable>
      ))}
    </View>
  )
}

interface RangeFieldProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  display: string
  onChange: (value: number) => void
}

/** Valor numérico: a régua para arrastar e, para acertar em cheio, um passo de cada vez nos botões. */
export function RangeField({ label, value, min, max, step = 5, display, onChange }: RangeFieldProps) {
  const move = (by: number) => () => onChange(clampTo(value + by, { min, max }))
  return (
    <View style={styles.range}>
      <View style={styles.rangeHead}>
        <Text style={[styles.subLabel, styles.grow]}>{label}</Text>
        <Text style={styles.rangeValue}>{display}</Text>
      </View>
      <View style={styles.rangeRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Diminuir ${label.toLowerCase()}`} disabled={value <= min} onPress={move(-step)} style={[styles.step, value <= min && styles.stepOff]}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Slider label={label} display={display} value={value} min={min} max={max} step={step} onChange={onChange} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Aumentar ${label.toLowerCase()}`} disabled={value >= max} onPress={move(step)} style={[styles.step, value >= max && styles.stepOff]}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: fontSize.xs },
  subLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  chipOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  chipText: { color: colors.textStrong, fontSize: fontSize.sm },
  range: { gap: spacing.xs },
  rangeHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: veil(0.1) },
  stepOff: { opacity: 0.4 },
  stepText: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  rangeValue: { color: colors.textNormal, fontSize: fontSize.sm }
})
