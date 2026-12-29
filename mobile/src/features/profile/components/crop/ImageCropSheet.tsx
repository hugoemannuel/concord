import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { Slider } from '../../../../shared/ui/Slider'
import type { UploadFile } from '../../../../shared/api/upload'
import { CROP_OUTPUT, cropFrame, MAX_ZOOM, MIN_ZOOM, sourceRect, WHOLE_VIEW, zoomTo, type CropView, type Size } from '../../lib/crop/cropMath'
import { cropImage } from '../../lib/crop/cropImage'
import { openImage, sizeOf } from '../../lib/crop/skiaMedia'
import type { CropRequest } from '../../store/cropStore'
import { CropViewport } from './CropViewport'

const UNREADABLE = 'Não foi possível abrir essa imagem.'
const FAILED = 'Não foi possível usar essa imagem.'
const messageOf = (err: unknown): string => (err instanceof Error && err.message ? err.message : FAILED)

/** O tamanho da imagem escolhida, ou o aviso de que ela não abre. */
function useNaturalSize(uri: string): { natural: Size | null; unreadable: boolean } {
  const [natural, setNatural] = useState<Size | null>(null)
  const [unreadable, setUnreadable] = useState(false)
  useEffect(() => {
    let alive = true
    openImage(uri).then(
      (image) => alive && setNatural(sizeOf(image)),
      () => alive && setUnreadable(true)
    )
    return () => {
      alive = false
    }
  }, [uri])
  return { natural, unreadable }
}

/** "Editar imagem": arrastar e ampliar antes de aplicar. O GIF também recorta e continua animado. */
export function ImageCropSheet({ request: { file, kind }, onDone }: { request: CropRequest; onDone: (result: UploadFile | null) => void }) {
  const { width } = useWindowDimensions()
  const frame = cropFrame(kind, width - 2 * spacing.lg)
  const { natural, unreadable } = useNaturalSize(file.uri)
  const [view, setView] = useState<CropView>(WHOLE_VIEW)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const problem = unreadable ? UNREADABLE : failure

  async function apply(size: Size): Promise<void> {
    setBusy(true)
    setFailure(null)
    try {
      onDone(await cropImage(file, sourceRect(size, frame, view), size, CROP_OUTPUT[kind]))
    } catch (err) {
      setFailure(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <ModalSheet title="Editar imagem" onClose={busy ? undefined : () => onDone(null)}>
      {natural ? (
        <>
          <CropViewport uri={file.uri} natural={natural} frame={frame} round={kind === 'avatar'} view={view} onView={busy ? () => undefined : setView} />
          <View style={styles.zoom}>
            <Slider label="Zoom" display={`${Math.round(view.zoom * 100)}%`} min={MIN_ZOOM} max={MAX_ZOOM} step={0.05} value={view.zoom} onChange={(zoom) => !busy && setView(zoomTo(natural, frame, view, zoom))} />
          </View>
        </>
      ) : null}
      {!natural && !unreadable ? <ActivityIndicator accessibilityLabel="Abrindo a imagem" color={colors.textMuted} style={{ height: frame.height }} /> : null}
      {problem ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {problem}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Redefinir" variant="secondary" onPress={() => setView(WHOLE_VIEW)} disabled={busy || !natural} />
        <Button title="Cancelar" variant="secondary" onPress={() => onDone(null)} disabled={busy} />
        <Button title={busy ? 'Aplicando…' : 'Aplicar'} onPress={() => natural && void apply(natural)} disabled={busy || !natural} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  zoom: { flexDirection: 'row', paddingHorizontal: spacing.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
