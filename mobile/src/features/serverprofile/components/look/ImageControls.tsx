import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { SliderField } from '../../../../shared/ui/SliderField'
import { MIN_IMAGE_DIM } from '../../../appearance/lib/paletteSurfaces'
import { IMAGE_BLUR_MAX } from '../../../appearance/lib/themeInput'
import { SubLabel } from '../../../settings/components/profile/controls'
import type { ServerTheme } from '../../api/serverProfile'
import { withCustom } from '../../lib/themeCustom'
import { PositionPad } from './PositionPad'

/** A opacidade é o escurecimento ao contrário; o app sempre escurece um mínimo, para o texto se ler. */
const MAX_OPACITY = 100 - MIN_IMAGE_DIM

/** Opacidade, desfoque e posição da imagem enviada. */
export function ImageControls({ theme, onChange }: { theme: ServerTheme; onChange: (next: ServerTheme) => void }) {
  const { blur = 0, position = '' } = theme.custom ?? {}
  const opacity = Math.min(MAX_OPACITY, 100 - theme.dim)
  return (
    <View style={styles.controls}>
      <View>
        <SliderField label="Opacidade" value={opacity} min={0} max={MAX_OPACITY} step={5} display={`${opacity}%`} onChange={(next) => onChange({ ...theme, dim: 100 - next })} />
        <Text style={styles.hint}>Vai até {MAX_OPACITY}% para o texto continuar fácil de ler.</Text>
      </View>
      <SliderField label="Desfoque" value={blur} min={0} max={IMAGE_BLUR_MAX} display={blur === 0 ? 'Desligado' : `${blur} px`} onChange={(next) => onChange(withCustom(theme, { blur: next }))} />
      <View style={styles.position}>
        <SubLabel>Posição</SubLabel>
        <PositionPad image={theme.image} value={position} onPick={(id) => onChange(withCustom(theme, { position: id }))} />
        <Text style={styles.hint}>A parte da imagem que continua à vista quando ela não cabe inteira.</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  controls: { gap: spacing.lg },
  position: { gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
