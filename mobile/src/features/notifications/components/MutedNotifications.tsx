import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { useNow } from '../../disappearing/hooks/useNow'
import { useServersStore } from '../../servers/store/serversStore'
import { isActive, settingsSummary, type NotifySettings } from '../lib/notificationMute'
import { useNotifySettingsStore, type NotifyModalTarget } from '../store/notifySettingsStore'

interface Row {
  id: string
  title: string
  detail?: string
  settings: NotifySettings
  target: NotifyModalTarget
}

type ServerList = { id: string; name: string }[]
type ChannelsByServer = Record<string, { id: string; name: string }[] | undefined>

/** As linhas da lista: servidores e canais com mute ou nível próprio (canal de servidor que não carregou fica de fora). */
export function mutedRows(servers: Record<string, NotifySettings>, channels: Record<string, NotifySettings>, serverList: ServerList, channelsByServer: ChannelsByServer, now: number): Row[] {
  const serverRows = Object.entries(servers).flatMap(([id, settings]) => {
    const name = serverList.find((s) => s.id === id)?.name
    return name && isActive(settings, now) ? [{ id, title: name, settings, target: { serverId: id, name } }] : []
  })
  const channelRows = Object.entries(channels).flatMap(([id, settings]) => {
    const serverId = Object.keys(channelsByServer).find((sid) => channelsByServer[sid]?.some((c) => c.id === id))
    const channel = serverId ? channelsByServer[serverId]?.find((c) => c.id === id) : undefined
    if (!serverId || !channel || !isActive(settings, now)) return []
    const server = serverList.find((s) => s.id === serverId)?.name
    return [{ id, title: `#${channel.name}`, detail: server, settings, target: { serverId, channelId: id, name: channel.name } }]
  })
  return [...serverRows, ...channelRows]
}

/** Configurações → Notificações: servidores e canais silenciados ou personalizados, com o Editar de cada um. */
export function MutedNotifications() {
  const now = useNow(30_000)
  const servers = useNotifySettingsStore((s) => s.servers)
  const channels = useNotifySettingsStore((s) => s.channels)
  const serverList = useServersStore((s) => s.servers)
  const channelsByServer = useServersStore((s) => s.channelsByServer)
  const rows = mutedRows(servers, channels, serverList, channelsByServer, now)
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Silenciados e personalizados</Text>
      {rows.length === 0 ? <Text style={styles.empty}>Nenhum servidor ou canal silenciado ou personalizado.</Text> : null}
      {rows.map((r) => (
        <View key={r.id} style={styles.row}>
          <View style={styles.texts}>
            <Text style={styles.name} numberOfLines={1}>
              {r.title}
              {r.detail ? <Text style={styles.faint}> · {r.detail}</Text> : null}
            </Text>
            <Text style={styles.summary}>{settingsSummary(r.settings, now)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${r.title}`} onPress={() => useNotifySettingsStore.getState().openModal(r.target)} style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
            <Text style={styles.editText}>Editar</Text>
          </Pressable>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: 'rgba(255,255,255,0.05)' },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textNormal, fontSize: fontSize.sm },
  faint: { color: colors.textFaint },
  summary: { color: colors.textFaint, fontSize: fontSize.xs },
  edit: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.1)' },
  pressed: { backgroundColor: 'rgba(255,255,255,0.2)' },
  editText: { color: colors.textNormal, fontSize: fontSize.sm }
})
