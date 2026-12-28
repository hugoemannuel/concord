import { Image, StyleSheet, Text, View } from 'react-native'
import { mediaSrc } from '../../../../shared/lib/mediaUrl'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { RangeField } from '../../../settings/components/profile/controls'
import { useThemeImageUpload } from '../../hooks/useThemeImageUpload'
import type { Scheme } from '../../lib/palette'
import { MIN_IMAGE_DIM } from '../../lib/paletteSurfaces'
import { IMAGE_BLUR_MAX, IMAGE_DIM_MAX } from '../../lib/themeInput'
import { EditorGroup, Help, type GroupProps } from './EditorGroup'

/** Escurecer (ou clarear) e desfocar a imagem escolhida. */
function ImageControls({ draft, update, scheme }: GroupProps & { scheme: Scheme }) {
  const dim = Math.max(MIN_IMAGE_DIM, draft.imageDim)
  return (
    <>
      <RangeField label={scheme === 'dark' ? 'Escurecer' : 'Clarear'} value={dim} min={MIN_IMAGE_DIM} max={IMAGE_DIM_MAX} display={`${dim}%`} onChange={(imageDim) => update({ imageDim }, 'imageDim')} />
      <RangeField label="Desfocar" value={draft.imageBlur} min={0} max={IMAGE_BLUR_MAX} step={1} display={draft.imageBlur === 0 ? 'Desligado' : `${draft.imageBlur} px`} onChange={(imageBlur) => update({ imageBlur }, 'imageBlur')} />
    </>
  )
}

/** Imagem de fundo do app: enviada para a conta, com um véu que garante a leitura. */
export function ImageGroup({ draft, update, scheme }: GroupProps & { scheme: Scheme }) {
  const upload = useThemeImageUpload((image) => update({ image }, 'image'))
  const src = mediaSrc(draft.image)
  return (
    <EditorGroup title="Imagem de fundo">
      <Help>
        Uma foto ou arte no fundo do app, atrás dos painéis. Um véu {scheme === 'dark' ? 'escuro' : 'claro'} fica por cima dela para o texto continuar fácil de ler (nunca menos de {MIN_IMAGE_DIM}%).
      </Help>
      {src ? <Image source={{ uri: src }} accessibilityLabel="Imagem de fundo escolhida" resizeMode="cover" style={styles.image} /> : null}
      <View style={styles.row}>
        <Button title={src ? 'Trocar imagem' : 'Escolher imagem'} variant="secondary" loading={upload.busy} onPress={() => void upload.pick()} />
        {src ? <Button title="Tirar imagem" variant="secondary" disabled={upload.busy} onPress={() => update({ image: '' }, 'image')} /> : null}
      </View>
      {upload.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {upload.error}
        </Text>
      ) : null}
      <Help>PNG, JPEG ou WEBP. A imagem fica guardada na sua conta.</Help>
      {src ? <ImageControls draft={draft} update={update} scheme={scheme} /> : null}
    </EditorGroup>
  )
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.textDanger, fontSize: fontSize.xs }
})
