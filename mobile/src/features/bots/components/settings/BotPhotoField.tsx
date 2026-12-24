import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import type { UploadFile } from '../../../../shared/api/upload'
import { spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { Button } from '../../../../shared/ui/Button'
import { pickProfileImage } from '../../../profile/lib/pickProfileImage'

interface BotPhotoFieldProps {
  name: string
  uri: string | null
  busy: boolean
  /** Já salva na hora, como a foto de perfil. */
  onPick: (file: UploadFile) => void
  onRemove: () => void
}

/** Foto de um bot ou webhook: trocar (com o recorte do Android) e tirar. */
export function BotPhotoField({ name, uri, busy, onPick, onRemove }: BotPhotoFieldProps) {
  const pick = async (): Promise<void> => {
    const picked = await pickProfileImage('avatar')
    if (!picked) return
    if ('error' in picked) showToast(picked.error, 'error')
    else onPick(picked.file)
  }
  return (
    <View style={styles.row}>
      <Avatar name={name} uri={uri} size={64} />
      <View style={styles.actions}>
        <Button title="Trocar foto" variant="secondary" loading={busy} onPress={() => void pick()} />
        {uri ? <Button title="Tirar foto" variant="secondary" disabled={busy} onPress={onRemove} /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, actions: { flex: 1, gap: spacing.sm } })
