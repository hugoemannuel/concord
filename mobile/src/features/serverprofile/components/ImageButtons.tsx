import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { pickAndUpload } from '../lib/draftRequests'

interface ImageButtonsProps {
  serverId: string
  aspect: [number, number]
  hasImage: boolean
  onImage: (url: string) => void
  onRemove: () => void
}

/** Enviar, trocar e remover a imagem de um fundo do servidor. */
export function ImageButtons({ serverId, aspect, hasImage, onImage, onRemove }: ImageButtonsProps) {
  const [busy, setBusy] = useState(false)
  const pick = async (): Promise<void> => {
    setBusy(true)
    const url = await pickAndUpload(serverId, aspect)
    setBusy(false)
    if (url) onImage(url)
  }
  return (
    <View style={styles.row}>
      <Button title={hasImage ? 'Trocar imagem' : 'Enviar imagem'} variant="secondary" loading={busy} onPress={() => void pick()} />
      {hasImage ? <Button title="Remover imagem" variant="secondary" disabled={busy} onPress={onRemove} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } })
