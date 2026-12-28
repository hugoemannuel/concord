import { StyleSheet, View } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'
import type { Channel } from '../../api/channels'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { Perm } from '../../lib/permissions'
import { useServersStore } from '../../store/serversStore'

function Dot({ serverId }: { serverId: string }) {
  if (!useServerSettingsAccess(serverId).can(Perm.MANAGE_CHANNELS)) return null
  return <View accessible accessibilityRole="image" accessibilityLabel="Permissões próprias: este canal não segue a categoria" style={styles.dot} />
}

/** Bola de aviso no canal que não segue a categoria dele (só para quem gerencia canais). */
export function UnsyncedDot({ channel }: { channel: Channel }) {
  const unsynced = useServersStore((s) => s.layoutByServer[channel.server_id]?.channels.some((place) => place.channel_id === channel.id && place.category_id !== null && place.synced === false) ?? false)
  return unsynced ? <Dot serverId={channel.server_id} /> : null
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', left: 0, top: 19, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.yellow }
})
