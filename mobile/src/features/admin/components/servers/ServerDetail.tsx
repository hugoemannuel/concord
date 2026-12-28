import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { IconButton } from '../../../../shared/ui/IconButton'
import { DetailRow, LinkRow, Section } from '../../../team/components/kit/Blocks'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane } from '../../../team/components/kit/LoadPane'
import { accountRoute } from '../../../team/lib/teamArea'
import type { ServerDetail as Server } from '../../api/admin'
import { useServerDetail } from '../../hooks/useServers'
import { channelTypeLabel, levelLabel, personName } from '../../lib/accounts'
import { countLabel, dateLabel } from '../../lib/format'

function Head({ server }: { server: Server }) {
  const router = useRouter()
  const { owner } = server
  const channels = server.channels ?? []
  const shown = server.members_list?.length ?? 0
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
      <Section title={`Membros (${shown})`} hint={server.members > shown ? `Mostrando os ${shown} primeiros.` : undefined} />
    </View>
  )
}

/** O servidor em leitura: dono, números, canais e membros (até 100). */
export function ServerDetail({ id }: { id: string }) {
  const router = useRouter()
  const { state, busy, reload } = useServerDetail(id)
  const server = state.status === 'ready' ? state.data : null
  return (
    <ListPane
      items={server?.members_list ?? []}
      keyOf={(m) => m.id}
      renderItem={(m) => (
        <LinkRow title={personName(m)} detail={`@${m.username} · entrou em ${dateLabel(m.joined_at)}`} left={<Avatar name={personName(m)} uri={m.avatar_url} size={32} />} onPress={() => router.push(accountRoute(m.id))} />
      )}
      header={server ? <Head server={server} /> : undefined}
      empty={
        <LoadPane state={state} onRetry={reload} notFound="Servidor não encontrado.">
          {() => null}
        </LoadPane>
      }
      busy={busy}
      onReload={reload}
    />
  )
}

const styles = StyleSheet.create({
  head: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  id: { color: colors.textMuted, fontFamily: 'monospace', fontSize: fontSize.xs },
  channel: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted }
})
