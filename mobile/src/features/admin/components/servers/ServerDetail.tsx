import { useRouter } from 'expo-router'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { IconButton } from '../../../../shared/ui/IconButton'
import { DetailRow, LinkRow, Section } from '../../../team/components/kit/Blocks'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { accountRoute } from '../../../team/lib/teamArea'
import type { ServerDetail as Server } from '../../api/admin'
import { useServerDetail } from '../../hooks/useServers'
import { channelTypeLabel, levelLabel, personName } from '../../lib/accounts'
import { countLabel, dateLabel } from '../../lib/format'

function Head({ server }: { server: Server }) {
  const router = useRouter()
  const { owner } = server
  const channels = server.channels ?? []
  return (
    <View style={styles.head}>
      <View style={styles.row}>
        <Avatar name={server.name} uri={server.icon_url} size={56} square />
        <View style={styles.texts}>
          <Text accessibilityRole="header" style={styles.name}>
            {server.name}
          </Text>
          <Text selectable style={styles.id}>
            {server.id}
          </Text>
        </View>
        <IconButton icon="copy-outline" label="Copiar id" onPress={() => void copyText(server.id, 'Copiado.')} />
      </View>
      <DetailRow label="Dono">
        <LinkRow title={`${personName(owner)} (@${owner.username})`} onPress={() => router.push(accountRoute(owner.id))} />
      </DetailRow>
      <DetailRow label="Criado em">{dateLabel(server.created_at)}</DetailRow>
      <DetailRow label="Nível">{levelLabel(server.level) ?? 'Sem nível'}</DetailRow>
      <DetailRow label="Membros">{countLabel(server.members)}</DetailRow>
      <DetailRow label="Convites pendentes">{countLabel(server.invites_pending)}</DetailRow>
      <DetailRow label="Link de convite">{server.has_invite_link ? 'Tem' : 'Não tem'}</DetailRow>
      <Section title={`Canais (${channels.length})`}>
        {channels.map((c) => (
          <Text key={c.id} style={styles.channel}>
            {c.name} <Text style={styles.muted}>· {channelTypeLabel(c.type)}</Text>
          </Text>
        ))}
      </Section>
      <Section title={`Membros (${server.members_list?.length ?? 0})`} />
    </View>
  )
}

function Loaded({ server }: { server: Server }) {
  const router = useRouter()
  const members = server.members_list ?? []
  return (
    <FlatList
      style={styles.fill}
      contentContainerStyle={styles.content}
      data={members}
      keyExtractor={(m) => m.id}
      ListHeaderComponent={<Head server={server} />}
      renderItem={({ item: m }) => (
        <LinkRow title={personName(m)} detail={`@${m.username} · entrou em ${dateLabel(m.joined_at)}`} left={<Avatar name={personName(m)} uri={m.avatar_url} size={32} />} onPress={() => router.push(accountRoute(m.id))} />
      )}
      ListFooterComponent={server.members > members.length ? <Notice>Mostrando os {members.length} primeiros.</Notice> : undefined}
    />
  )
}

/** O servidor em leitura: dono, números, canais e membros (até 100). */
export function ServerDetail({ id }: { id: string }) {
  const { state, reload } = useServerDetail(id)
  if (state.status === 'ready') return <Loaded server={state.data} />
  return (
    <ScrollPane busy={state.status === 'loading'} onReload={reload}>
      <LoadPane state={state} onRetry={reload} notFound="Servidor não encontrado.">
        {() => null}
      </LoadPane>
    </ScrollPane>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.sm, padding: spacing.lg },
  head: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  id: { color: colors.textMuted, fontFamily: 'monospace', fontSize: fontSize.xs },
  channel: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted }
})
