import { StyleSheet, Text, View } from 'react-native'
import type { UploadFile } from '../../../shared/api/upload'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'

interface ServerIconPickerProps {
  name: string
  /** O ícone de agora: o salvo ou o recém-escolhido. */
  uri?: string | null
  disabled?: boolean
  onPick: (file: UploadFile) => void
  onRemove: () => void
}

/** Ícone do servidor: escolher com recorte, ver e remover (o ServerIconPicker do desktop). Quem usa decide quando enviar. */
export function ServerIconPicker({ name, uri, disabled, onPick, onRemove }: ServerIconPickerProps) {
  const pick = async (): Promise<void> => {
    const picked = await pickProfileImage('avatar')
    if (!picked) return
    if ('error' in picked) showToast(picked.error, 'error')
    else onPick(picked.file)
  }
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Ícone do servidor</Text>
      <Text style={styles.hint}>PNG, JPG, WebP ou GIF animado, até 10 MB.</Text>
      <View style={styles.row}>
        <Avatar name={name.trim() || '?'} uri={uri} size={72} square />
        <View style={styles.actions}>
          <Button title="Alterar ícone" variant="secondary" onPress={() => void pick()} disabled={disabled} />
          {uri ? <Button title="Remover ícone" variant="secondary" onPress={onRemove} disabled={disabled} /> : null}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  actions: { flex: 1, gap: spacing.sm }
})
