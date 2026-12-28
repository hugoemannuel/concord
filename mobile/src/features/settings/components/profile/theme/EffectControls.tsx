import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../../shared/theme/tokens'
import { EFFECT_GROUPS } from '../../../../profile/lib/effectCatalog'
import { EFFECT_ICONS } from '../../../../profile/lib/effectIcons'
import { EFFECT_DIRECTIONS, EFFECT_PALETTES } from '../../../../profile/lib/effectLook'
import type { ProfileTheme } from '../../../../profile/lib/profileTheme'
import { effectOptions, effectTuning, glowLabel, levelLabel, withEffect, withOriginalColor } from '../../../lib/themeEditor'
import { ChipGroup, ColorField, RangeField, SubLabel, type ChipOption } from '../controls'

interface Props {
  value: ProfileTheme
  onChange: (next: ProfileTheme) => void
  /** Como chamar as áreas aqui: no fundo do app não há cartão nem banner. */
  areaLabels?: { full: string; banner: string }
}

const CARD_AREAS = { full: 'Cartão inteiro', banner: 'Só o banner' }
const ARROW_ANGLES: Record<string, number> = { up: 0, right: 90, down: 180, left: 270 }
const GROUPS = EFFECT_GROUPS.map((g) => ({ id: g.id, label: g.label, chips: g.effects.map((e) => ({ id: e.id, label: e.label, icon: EFFECT_ICONS[e.id] })) }))

/** Os efeitos, por grupo. */
function EffectPicker({ value, onChange }: Props) {
  return (
    <>
      {GROUPS.map((g) => (
        <View key={g.id} style={styles.group}>
          <SubLabel>{g.label}</SubLabel>
          <ChipGroup label={g.label} options={g.chips} value={value.effect} onPick={(id) => onChange(withEffect(value, id))} />
        </View>
      ))}
    </>
  )
}

/** Cor única (com "usar a cor original"), duas cores ou arco-íris. */
function ColorFields({ value, onChange }: Props) {
  const { color } = effectOptions(value)
  const { palette, color2 } = effectTuning(value)
  if (!color) return null
  const custom = value.effect_color !== '' || value.effect_palette !== 'single'
  return (
    <>
      {palette ? (
        <>
          <SubLabel>Mistura de cor</SubLabel>
          <ChipGroup label="Mistura de cor" options={EFFECT_PALETTES} value={value.effect_palette} onPick={(effect_palette) => onChange({ ...value, effect_palette })} />
        </>
      ) : null}
      {value.effect_palette !== 'rainbow' ? <ColorField label="Cor do efeito" value={color} onChange={(effect_color) => onChange({ ...value, effect_color })} /> : null}
      {palette && value.effect_palette === 'duo' ? <ColorField label="Segunda cor" value={color2} onChange={(effect_color2) => onChange({ ...value, effect_color2 })} /> : null}
      {custom ? (
        <Pressable accessibilityRole="button" onPress={() => onChange(withOriginalColor(value))} style={styles.link}>
          <Text style={styles.linkText}>Usar a cor original</Text>
        </Pressable>
      ) : null}
    </>
  )
}

const directionChips = (ids: readonly string[]): ChipOption[] =>
  EFFECT_DIRECTIONS.filter((d) => ids.includes(d.id)).map((d) => (d.id === 'default' ? d : { ...d, icon: 'arrow-up', turn: ARROW_ANGLES[d.id], iconOnly: true }))

/** Tamanho, opacidade, brilho, direção e área: só o que o efeito expõe. */
function MoreFields({ value, onChange, areaLabels = CARD_AREAS }: Props) {
  const { size, glow, directions } = effectTuning(value)
  return (
    <>
      {size ? <RangeField label="Tamanho" value={value.effect_size} min={1} max={100} display={levelLabel(value.effect_size)} onChange={(effect_size) => onChange({ ...value, effect_size })} /> : null}
      <RangeField label="Opacidade" value={value.effect_opacity} min={10} max={100} display={`${value.effect_opacity}%`} onChange={(effect_opacity) => onChange({ ...value, effect_opacity })} />
      {glow ? <RangeField label="Brilho" value={value.effect_glow} min={0} max={100} display={glowLabel(value.effect_glow)} onChange={(effect_glow) => onChange({ ...value, effect_glow })} /> : null}
      {directions.length > 0 ? (
        <>
          <SubLabel>Direção</SubLabel>
          <ChipGroup label="Direção do efeito" options={directionChips(directions)} value={value.effect_direction} onPick={(effect_direction) => onChange({ ...value, effect_direction })} />
        </>
      ) : null}
      <SubLabel>Onde aparece</SubLabel>
      <ChipGroup
        label="Onde o efeito aparece"
        options={[
          { id: 'full', label: areaLabels.full },
          { id: 'banner', label: areaLabels.banner }
        ]}
        value={value.effect_area}
        onPick={(effect_area) => onChange({ ...value, effect_area })}
      />
    </>
  )
}

/** "Mais opções": recolhido por padrão, para o painel não virar uma parede. */
function MoreOptions(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.more}>
        <Text style={styles.moreText}>Mais opções</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
      </Pressable>
      {open ? <MoreFields {...props} /> : null}
    </>
  )
}

/** O efeito do cartão e os ajustes dele (só os que ele aceita), como no desktop. */
export function EffectControls(props: Props) {
  const { value, onChange } = props
  return (
    <>
      <EffectPicker {...props} />
      {effectOptions(value).tunable ? (
        <>
          <RangeField label="Quantidade" value={value.effect_density} min={1} max={100} display={levelLabel(value.effect_density)} onChange={(effect_density) => onChange({ ...value, effect_density })} />
          <RangeField label="Velocidade" value={value.effect_speed} min={1} max={100} display={levelLabel(value.effect_speed)} onChange={(effect_speed) => onChange({ ...value, effect_speed })} />
          <ColorFields {...props} />
          <MoreOptions {...props} />
        </>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { color: colors.textLink, fontSize: fontSize.sm },
  more: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  moreText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' }
})
