import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { useAndroidPermission } from '../hooks/useAndroidPermission'
import { openAndroidNotificationSettings } from '../lib/androidSettings'
import { useNotificationPrefsStore } from '../store/notificationPrefsStore'

/** Configurações → Notificações: liga e desliga os avisos deste aparelho e leva aos ajustes do Android. */
export function DeviceAlerts() {
  const enabled = useNotificationPrefsStore((s) => s.enabled)
  const setEnabled = useNotificationPrefsStore((s) => s.setEnabled)
  const blocked = useAndroidPermission() === false
  return (
    <SettingsBlock title="Avisos">
      <SwitchRow title="Receber avisos neste aparelho" description="Mensagens, menções e chamadas, com o app aberto ou fechado." value={enabled} onChange={setEnabled} />
      {blocked && enabled ? (
        <Text accessibilityRole="alert" style={styles.blocked}>
          O Android está bloqueando os avisos da Salinha. Libere nos ajustes.
        </Text>
      ) : null}
      <Button title="Abrir ajustes do Android" variant="secondary" onPress={() => void openAndroidNotificationSettings()} />
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  blocked: { color: colors.textWarning, fontSize: fontSize.sm }
})
