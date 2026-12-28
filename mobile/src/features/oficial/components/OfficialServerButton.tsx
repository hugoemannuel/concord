import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { OfficialServer } from '../api/officialServer'
import { officialAction, officialErrorMessage } from '../lib/officialCopy'
import { useOfficialServerStore } from '../store/officialServerStore'

/** Quem saiu entra de novo; a lista e as notificações dele (só menções) chegam antes de a tela abrir. */
async function comeBack(server: OfficialServer): Promise<void> {
  await useOfficialServerStore.getState().join()
  await Promise.all([useServersStore.getState().load(), useNotifySettingsStore.getState().fetchSettings()])
  showToast(`Você entrou em ${server.name}!`)
}

/** O servidor oficial no canto do rank: quem saiu volta por aqui; quem está nele, abre. */
export function OfficialServerButton() {
  const router = useRouter()
  const server = useOfficialServerStore((s) => s.server)
  const load = useOfficialServerStore((s) => s.load)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void load()
  }, [load])
  if (!server) return null
  const { verb, label } = officialAction(server)

  const open = async (): Promise<void> => {
    setBusy(true)
    try {
      if (!server.is_member) await comeBack(server)
      useSelectedServerStore.getState().select(server.server_id)
      router.dismissTo('/')
    } catch (err) {
      showToast(officialErrorMessage(err, 'Não foi possível entrar no servidor. Tente de novo.'), 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={() => void open()}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      {busy ? <ActivityIndicator size="small" color={colors.textStrong} /> : <Avatar name={server.name} uri={server.icon_url} size={24} square />}
      <Text numberOfLines={1} style={styles.name}>
        {server.name}
      </Text>
      <Text style={styles.verb}>{verb}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { flexShrink: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginLeft: 'auto', paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgAccent },
  pressed: { opacity: 0.7 },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  verb: { color: colors.brand, fontSize: fontSize.sm, fontWeight: '700' }
})
