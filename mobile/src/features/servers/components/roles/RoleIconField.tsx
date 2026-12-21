import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { EmojiPickerSheet } from '../../../chat/components/EmojiPickerSheet'
import { actionErrorMessage } from '../../lib/permissionErrors'
import type { Role } from '../../lib/permissions'
import { setServerRoleIcon } from '../../lib/roleActions'
import { RoleIcon } from './RoleIcon'

/** Ícone do cargo: escolher um emoji ou tirar. Vale na hora. A imagem se envia no desktop, que a corta e reduz. */
export function RoleIconField({ serverId, role, disabled }: { serverId: string; role: Role; disabled: boolean }) {
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const hasIcon = Boolean(role.icon_url || role.icon_emoji)
  const change = async (emoji: string | null): Promise<void> => {
    setBusy(true)
    try {
      await setServerRoleIcon(serverId, role.id, emoji)
    } catch (err) {
      showToast(actionErrorMessage(err, emoji === null ? 'Não foi possível tirar o ícone.' : 'Não foi possível trocar o ícone.'), 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Ícone do cargo</Text>
      <View style={styles.row}>
        <RoleIcon role={role} size={28} />
        <Button title="Escolher emoji" variant="secondary" onPress={() => setPicking(true)} disabled={disabled || busy} />
        {hasIcon ? <Button title="Tirar ícone" variant="secondary" onPress={() => void change(null)} disabled={disabled || busy} /> : null}
      </View>
      <Text style={styles.hint}>Aparece ao lado do nome no chat e na lista de membros (vale o do cargo mais alto que tem ícone). Para usar uma imagem, abra a Salinha no computador. A troca vale na hora.</Text>
      {picking ? <EmojiPickerSheet title="Ícone do cargo" customs={false} onSelect={(emoji) => void change(emoji)} onClose={() => setPicking(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
