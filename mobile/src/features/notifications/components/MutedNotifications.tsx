import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { useNow } from '../../disappearing/hooks/useNow'
import { useServersStore } from '../../servers/store/serversStore'
import type { Topic } from '../../topics/api/topics'
import { useTopicsStore } from '../../topics/store/topicsStore'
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
type ChannelsByServer = Record<string, { id: string; name: string; type?: string }[] | undefined>
type Topics = Record<string, Pick<Topic, 'name' | 'server_id'>>

/** O canal ou o tópico da preferência: de que servidor é, o título e o alvo do Editar (null = não carregou). */
function roomRow(id: string, channelsByServer: ChannelsByServer, topics: Topics): { title: string; target: NotifyModalTarget } | null {
  const topic = topics[id]
  if (topic) return { title: topic.name, target: { serverId: topic.server_id, channelId: id, name: topic.name, kind: 'topic' } }
  for (const [serverId, channels] of Object.entries(channelsByServer)) {
    const channel = channels?.find((c) => c.id === id)
    if (!channel) continue
    const forum = channel.type === 'forum'
    return { title: `${forum ? '' : '#'}${channel.name}`, target: { serverId, channelId: id, name: channel.name, ...(forum ? { kind: 'forum' as const } : {}) } }
  }
  return null
}

/** As linhas da lista: servidores, canais e tópicos com mute ou nível próprio (canal de servidor que não carregou fica de fora). */
export function mutedRows(servers: Record<string, NotifySettings>, channels: Record<string, NotifySettings>, serverList: ServerList, channelsByServer: ChannelsByServer, now: number, topics: Topics = {}): Row[] {
  const serverRows = Object.entries(servers).flatMap(([id, settings]) => {
    const name = serverList.find((s) => s.id === id)?.name
    return name && isActive(settings, now) ? [{ id, title: name, settings, target: { serverId: id, name } }] : []
  })
  const channelRows = Object.entries(channels).flatMap(([id, settings]) => {
    const room = isActive(settings, now) ? roomRow(id, channelsByServer, topics) : null
    return room ? [{ id, detail: serverList.find((s) => s.id === room.target.serverId)?.name, settings, ...room }] : []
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
  const topics = useTopicsStore((s) => s.byId)
  const rows = mutedRows(servers, channels, serverList, channelsByServer, now, topics)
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
