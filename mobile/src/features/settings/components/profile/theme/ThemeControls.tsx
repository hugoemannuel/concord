import { StyleSheet, Text } from 'react-native'
import { colors as tokens, fontSize } from '../../../../../shared/theme/tokens'
import { PROFILE_BACKGROUNDS, PROFILE_BORDERS, withBackground, withBorder, type ProfileTheme } from '../../../../profile/lib/profileTheme'
import { GRADIENT_DIRECTIONS, MAX_BORDER_WIDTH, PROFILE_BORDER_ANIMATIONS, PROFILE_TEXTURES } from '../../../../profile/lib/profileThemeExtras'
import { BACKGROUND_COLOR_LABELS, BORDER_COLOR_LABELS, borderTunable } from '../../../lib/themeEditor'
import { ChipGroup, ColorField, RangeField, SubLabel } from '../controls'

interface Props {
  value: ProfileTheme
  onChange: (next: ProfileTheme) => void
}

const DIRECTION_CHIPS = GRADIENT_DIRECTIONS.map((d) => ({ id: String(d.angle), label: d.label, icon: 'arrow-up' as const, turn: d.angle, iconOnly: true }))

/** As cores de uma lista (borda ou fundo), uma por rótulo. */
function Swatches({ labels, colors, onChange }: { labels: string[]; colors: string[]; onChange: (colors: string[]) => void }) {
  return (
    <>
      {labels.map((label, i) => (
        <ColorField key={label} label={label} value={colors[i] ?? '#5865f2'} onChange={(c) => onChange(labels.map((_, j) => (j === i ? c : (colors[j] ?? '#5865f2'))))} />
      ))}
    </>
  )
}

export function BorderControls({ value, onChange }: Props) {
  return (
    <>
      <ChipGroup label="Borda" options={PROFILE_BORDERS} value={value.border} onPick={(id) => onChange(withBorder(value, id))} />
      <Swatches labels={BORDER_COLOR_LABELS[value.border] ?? []} colors={value.border_colors} onChange={(border_colors) => onChange({ ...value, border_colors })} />
      {borderTunable(value) ? (
        <>
          <RangeField label="Espessura" value={value.border_width} min={1} max={MAX_BORDER_WIDTH} step={1} display={`${value.border_width} px`} onChange={(border_width) => onChange({ ...value, border_width })} />
          <SubLabel>Animação</SubLabel>
          <ChipGroup label="Animação da borda" options={PROFILE_BORDER_ANIMATIONS} value={value.border_animation} onPick={(border_animation) => onChange({ ...value, border_animation })} />
        </>
      ) : null}
    </>
  )
}

export function BackgroundControls({ value, onChange }: Props) {
  const gradient = value.background === 'gradient' || value.background === 'pride'
  return (
    <>
      <ChipGroup label="Fundo do perfil" options={PROFILE_BACKGROUNDS} value={value.background} onPick={(id) => onChange(withBackground(value, id))} />
      <Swatches labels={BACKGROUND_COLOR_LABELS[value.background] ?? []} colors={value.background_colors} onChange={(background_colors) => onChange({ ...value, background_colors })} />
      {gradient ? (
        <>
          <SubLabel>Direção do degradê</SubLabel>
          <ChipGroup label="Direção do degradê" options={DIRECTION_CHIPS} value={String(value.background_angle)} onPick={(angle) => onChange({ ...value, background_angle: Number(angle) })} />
        </>
      ) : null}
      <SubLabel>Textura</SubLabel>
      <ChipGroup label="Textura do fundo" options={PROFILE_TEXTURES} value={value.texture} onPick={(texture) => onChange({ ...value, texture })} />
      {value.background !== 'default' ? <Text style={styles.hint}>O texto fica claro ou escuro sozinho, para dar para ler em qualquer cor.</Text> : null}
    </>
  )
}

const styles = StyleSheet.create({ hint: { color: tokens.textMuted, fontSize: fontSize.xs } })
