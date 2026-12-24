import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { freeSeats, startsLabel } from '../lib/matches'
import type { PostAction } from '../lib/postAction'
import { namesLine, teamColumn, type TeamColumn } from '../lib/team'
import { ManageButton } from './MatchManage'

function SideBox({ col, tone }: { col: TeamColumn; tone: string }) {
  if (!col.server) {
    return (
      <View style={[styles.box, styles.dashed]}>
        <Text style={styles.waiting}>Esperando rival</Text>
        <Text style={styles.small}>enviado aos servidores participantes</Text>
      </View>
    )
  }
  const names = namesLine(col)
  return (
    <View style={[styles.box, { borderColor: tone }]}>
      <Text numberOfLines={1} style={styles.server}>
        {col.server.name}
      </Text>
      <Text style={styles.count}>
        {col.filled} de {col.size}
      </Text>
      {names ? <Text style={styles.small}>{names}</Text> : null}
    </View>
  )
}

/** As vagas que faltam (lado direito do cartão nas vagas). */
function OpenSeatsBox({ match }: { match: MatchView }) {
  const free = freeSeats(match)
  return (
    <View style={[styles.box, styles.dashed]}>
      <Text style={styles.server}>{free === 0 ? 'Time completo' : free === 1 ? '1 vaga' : `${free} vagas`}</Text>
      {free > 0 ? <Text style={styles.small}>{`aberta${free > 1 ? 's' : ''} a outros servidores`}</Text> : null}
    </View>
  )
}

/** "Tô dentro", "Aceitar desafio pelo…", já está no time, ou por que não dá. */
export function PostButton({ match, action, actions }: { match: MatchView; action: PostAction; actions: MatchActions }) {
  const busy = actions.busy === match.id
  switch (action.kind) {
    case 'join':
      return <Button title={action.label} variant="contrast" loading={busy} onPress={() => actions.claim(match, action.side)} />
    case 'accept':
      return <Button title={action.label} variant="contrast" loading={busy} onPress={() => actions.accept(match, action.serverId)} />
    case 'mine':
      return (
        <>
          <View style={styles.mine}>
            <Ionicons name="checkmark" size={16} color={colors.textPositive} />
            <Text style={styles.mineText}>Você está no time</Text>
          </View>
          <Button title="Entrar na call" variant="secondary" onPress={() => actions.joinCall(match)} />
        </>
      )
    case 'needsManager':
      return <Text style={styles.text}>Quem gerencia o servidor aceita o desafio. Depois, o time confirma aqui.</Text>
    case 'full':
      return <Text style={styles.closed}>Time completo</Text>
    case 'closed':
      return <Text style={styles.closed}>{action.label}</Text>
    default:
      return null
  }
}

interface MatchPostCardViewProps {
  match: MatchView
  action: PostAction
  actions: MatchActions
  /** Quem publicou ou gerencia o servidor que publicou remove pelo próprio post. */
  canRemove: boolean
  onShowTeams: () => void
}

/** O cartão da partida no post do Salinha Bot (sem store: recebe tudo por props). */
export function MatchPostCardView({ match, action, actions, canRemove, onShowTeams }: MatchPostCardViewProps) {
  const duel = match.kind === 'duelo'
  return (
    <View style={styles.card}>
      <View>
        <Text style={styles.title}>
          {match.game} · {duel ? `${match.team_size} contra ${match.team_size}` : 'vagas'}
        </Text>
        <Text style={styles.when}>
          {startsLabel(match.starts_at)} · call {match.channel_name}
        </Text>
      </View>
      <View style={styles.sides}>
        <SideBox col={teamColumn(match, 'a', null)} tone={colors.green} />
        <Text style={styles.vs}>{duel ? 'VS' : '+'}</Text>
        {duel ? <SideBox col={teamColumn(match, 'b', null)} tone={colors.brand} /> : <OpenSeatsBox match={match} />}
      </View>
      {match.note ? <Text style={styles.text}>{match.note}</Text> : null}
      <PostButton match={match} action={action} actions={actions} />
      <Button title="Ver os times" variant="secondary" onPress={onShowTeams} />
      {canRemove ? <ManageButton kind="cancel" match={match} actions={actions} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { maxWidth: 420, gap: spacing.md, marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  sides: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  box: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 2, padding: spacing.sm, borderRadius: radius.md, borderWidth: 2 },
  dashed: { borderStyle: 'dashed', borderColor: colors.borderStrong },
  server: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700', textAlign: 'center' },
  waiting: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600', textAlign: 'center' },
  count: { color: colors.textNormal, fontSize: fontSize.xs, fontWeight: '600' },
  when: { color: colors.textSecondary, fontSize: fontSize.xs },
  small: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
  vs: { alignSelf: 'center', color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '800' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  closed: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  mine: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.md, backgroundColor: 'rgba(94,180,121,0.15)' },
  mineText: { color: colors.textPositive, fontSize: fontSize.sm, fontWeight: '700' }
})
