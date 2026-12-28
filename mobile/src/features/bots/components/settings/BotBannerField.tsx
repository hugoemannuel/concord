import { StyleSheet, View } from 'react-native'
import type { UploadFile } from '../../../../shared/api/upload'
import { showToast } from '../../../../shared/store/toastStore'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { pickProfileImage } from '../../../profile/lib/pickProfileImage'

interface BotBannerFieldProps {
  hasBanner: boolean
  busy: boolean
  /** Já salva na hora, como a foto. A imagem aparece na prévia do cartão. */
  onPick: (file: UploadFile) => void
  onRemove: () => void
}

/** Banner do bot: trocar (com o recorte do Android) e tirar. */
export function BotBannerField({ hasBanner, busy, onPick, onRemove }: BotBannerFieldProps) {
  const pick = async (): Promise<void> => {
    const picked = await pickProfileImage('banner')
    if (!picked) return
    if ('error' in picked) showToast(picked.error, 'error')
    else onPick(picked.file)
  }
  return (
    <View style={styles.actions}>
      <Button title={hasBanner ? 'Trocar banner' : 'Escolher banner'} variant="secondary" loading={busy} onPress={() => void pick()} />
      {hasBanner ? <Button title="Tirar banner" variant="secondary" disabled={busy} onPress={onRemove} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({ actions: { gap: spacing.sm } })
