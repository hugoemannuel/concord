import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { EmojiPickerSheet } from '../../../chat/components/EmojiPickerSheet'
import { actionErrorMessage } from '../../lib/permissionErrors'
import type { Role } from '../../lib/permissions'
import { pickRoleIcon } from '../../lib/pickRoleIcon'
import { setServerRoleIcon, setServerRoleImage } from '../../lib/roleActions'
import { RoleIcon } from './RoleIcon'

const FAILED = 'Não foi possível trocar o ícone.'

/** Ícone do cargo: enviar uma imagem, escolher um emoji ou tirar. Vale na hora. */
export function RoleIconField({ serverId, role, disabled }: { serverId: string; role: Role; disabled: boolean }) {
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const hasIcon = Boolean(role.icon_url || role.icon_emoji)
  const run = async (action: () => Promise<void>, fallback: string): Promise<void> => {
    setBusy(true)
    try {
      await action()
    } catch (err) {
      showToast(actionErrorMessage(err, fallback), 'error')
    } finally {
      setBusy(false)
    }
  }
  const setEmoji = (emoji: string): Promise<void> => run(() => setServerRoleIcon(serverId, role.id, emoji), FAILED)
  const remove = (): Promise<void> => run(() => setServerRoleIcon(serverId, role.id, null), 'Não foi possível tirar o ícone.')
  const setImage = (): Promise<void> =>
    run(async () => {
      const picked = await pickRoleIcon()
      if (!picked) return
      if ('error' in picked) showToast(picked.error, 'error')
      else await setServerRoleImage(serverId, role.id, picked.file)
    }, FAILED)
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Ícone do cargo</Text>
      <View style={styles.row}>
        <RoleIcon role={role} size={28} />
        <Button title="Enviar imagem" variant="secondary" onPress={() => void setImage()} disabled={disabled || busy} />
        <Button title="Escolher emoji" variant="secondary" onPress={() => setPicking(true)} disabled={disabled || busy} />
        {hasIcon ? <Button title="Tirar ícone" variant="secondary" onPress={() => void remove()} disabled={disabled || busy} /> : null}
      </View>
      <Text style={styles.hint}>Aparece ao lado do nome no chat e na lista de membros (vale o do cargo mais alto que tem ícone). Imagem PNG, JPEG ou WebP. A troca vale na hora.</Text>
      {picking ? <EmojiPickerSheet title="Ícone do cargo" customs={false} onSelect={(emoji) => void setEmoji(emoji)} onClose={() => setPicking(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
