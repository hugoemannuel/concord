import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { AppSoundsSettings } from '../../appsounds/components/AppSoundsSettings'
import { DeviceAlerts } from './DeviceAlerts'
import { MutedNotifications } from './MutedNotifications'

/** Configurações → Notificações: os avisos deste aparelho, os sons do app e o que está silenciado. */
export function NotificationsSection() {
  return (
    <View style={styles.section}>
      <DeviceAlerts />
      <AppSoundsSettings />
      <MutedNotifications />
    </View>
  )
}

const styles = StyleSheet.create({ section: { gap: spacing.xl } })
