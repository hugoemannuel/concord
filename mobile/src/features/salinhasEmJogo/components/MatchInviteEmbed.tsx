import { useRouter } from 'expo-router'
import { memo, useEffect, useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import type { MatchView } from '../api/salinhas'
import { joinMatchCall } from '../hooks/useMatchActions'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import { matchIdInMessage } from '../lib/matchLink'
import { startsLabel } from '../lib/matches'
import { useSalinhasStore } from '../store/salinhasStore'

function heading(m: MatchView): string {
  return m.challenger ? `${m.server.name} x ${m.challenger.name}` : m.server.name
}

/** O cartão (sem dados: testável sem store). */
export function MatchInviteCardView({ match, onJoin, onOpen }: { match: MatchView; onJoin: () => void; onOpen: () => void }) {
  const open = match.status === 'open'
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Avatar name={match.server.name} uri={match.server.icon_url} size={32} square />
        <Text numberOfLines={1} style={styles.server}>
          {heading(match)}
        </Text>
      </View>
      <Text style={styles.game}>{match.game}</Text>
      <Text style={styles.sub}>
        {startsLabel(match.starts_at)} · call {match.channel_name}
        {open ? '' : ' · encerrada'}
      </Text>
      {open ? <Button title="Entrar na call" variant="contrast" onPress={onJoin} /> : null}
      <Button title="Ver a partida" variant="secondary" onPress={onOpen} />
    </View>
  )
}

function MatchInviteCard({ id }: { id: string }) {
  const router = useRouter()
  const match = useSalinhasStore((s) => s.byId[id])
  const loadOne = useSalinhasStore((s) => s.loadOne)
  useEffect(() => {
    void loadOne(id)
  }, [id, loadOne])
  if (!match) return null
  return <MatchInviteCardView match={match} onJoin={() => joinMatchCall(match)} onOpen={() => router.push({ pathname: '/salinhas/[id]', params: { id } })} />
}

/** O link da partida na DM do Salinha Bot vira um cartão com "Entrar na call". */
export const MatchInviteEmbed = memo(function MatchInviteEmbed({ content, authorId }: { content: string; authorId: string }) {
  const id = useMemo(() => (authorId === SALINHA_BOT_USER_ID ? matchIdInMessage(content) : null), [authorId, content])
  return id ? <MatchInviteCard id={id} /> : null
})

const styles = StyleSheet.create({
  card: { maxWidth: 420, gap: spacing.sm, marginTop: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  server: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  game: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  sub: { color: colors.textSecondary, fontSize: fontSize.sm }
})
