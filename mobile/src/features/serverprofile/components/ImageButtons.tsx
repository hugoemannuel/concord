import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { UploadedImage } from '../api/serverProfile'
import { pickAndUpload } from '../lib/draftRequests'
import type { ArtUse } from '../lib/prepareArt'

interface ImageButtonsProps {
  serverId: string
  /** Só o banner aceita imagem que se mexe. */
  use: ArtUse
  hasImage: boolean
  onImage: (image: UploadedImage) => void
  onRemove: () => void
}

/** Enviar, trocar e remover a imagem de um fundo do servidor. */
export function ImageButtons({ serverId, use, hasImage, onImage, onRemove }: ImageButtonsProps) {
  const [busy, setBusy] = useState(false)
  const pick = async (): Promise<void> => {
    setBusy(true)
    const image = await pickAndUpload(serverId, use)
    setBusy(false)
    if (image) onImage(image)
  }
  return (
    <View style={styles.row}>
      <Button title={hasImage ? 'Trocar imagem' : 'Enviar imagem'} variant="secondary" loading={busy} onPress={() => void pick()} />
      {hasImage ? <Button title="Remover imagem" variant="secondary" disabled={busy} onPress={onRemove} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } })
