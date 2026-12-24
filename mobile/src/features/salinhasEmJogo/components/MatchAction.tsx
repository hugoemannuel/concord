import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { cardAction, type Viewer } from '../lib/matches'

/** O que a pessoa pode fazer com a partida agora. `onOpen`: no painel, sem ação, abre a partida. */
export function MatchAction({ match, viewer, actions, onOpen }: { match: MatchView; viewer: Viewer; actions: MatchActions; onOpen?: () => void }) {
  const action = cardAction(match, viewer)
  const busy = actions.busy === match.id
  if (action.kind === 'claim') {
    return <Button title={match.kind === 'vagas' ? 'Aceitar vaga' : 'Pegar um lugar'} variant="contrast" loading={busy} onPress={() => actions.claim(match, action.side)} />
  }
  if (action.kind === 'accept') {
    return <Button title="Aceitar desafio" variant="contrast" loading={busy} onPress={() => actions.accept(match, action.serverId)} />
  }
  if (action.kind === 'mine') {
    return (
      <View style={styles.mine}>
        <View style={styles.badge}>
          <Ionicons name="checkmark" size={16} color={colors.textPositive} />
          <Text style={styles.badgeText}>Você está nessa</Text>
        </View>
        <Button title="Entrar na call" variant="secondary" onPress={() => actions.joinCall(match)} />
      </View>
    )
  }
  if (action.kind === 'needsManager') return <Text style={styles.wait}>Quem gerencia o seu servidor aceita o desafio. Depois, o time confirma.</Text>
  const full = action.kind === 'full'
  if (!onOpen) return full ? <Text style={styles.full}>Time completo</Text> : null
  return <Button title={full ? 'Time completo · ver partida' : 'Ver partida'} variant="secondary" onPress={onOpen} />
}

const styles = StyleSheet.create({
  mine: { gap: spacing.sm },
  badge: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(94,180,121,0.15)' },
  badgeText: { color: colors.textPositive, fontSize: fontSize.sm, fontWeight: '700' },
  wait: { color: colors.textSecondary, fontSize: fontSize.sm },
  full: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' }
})
