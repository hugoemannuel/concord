import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { MatchView } from '../api/salinhas'
import { startsLabel } from '../lib/matches'
import { teamColumn } from '../lib/team'

/** Uma partida na tela inicial: tocar no texto abre a partida; embaixo, o botão que serve para ela agora. */
export function HomeMatchCard({ match, mine = false, onOpen, children }: { match: MatchView; mine?: boolean; onOpen: () => void; children: ReactNode }) {
  const { filled, size } = teamColumn(match, 'a', null)
  return (
    <View style={[styles.card, mine && styles.mine]}>
      <Pressable accessibilityRole="link" accessibilityLabel={`Abrir a partida de ${match.game}`} onPress={onOpen} style={({ pressed }) => [styles.head, pressed && styles.pressed]}>
        <Text numberOfLines={1} style={styles.game}>
          {match.game} · {match.kind === 'duelo' ? 'desafio' : 'vagas'}
        </Text>
        <Text numberOfLines={2} style={styles.sub}>
          {match.server.name} · {startsLabel(match.starts_at)} · {filled} de {size}
        </Text>
      </Pressable>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { width: 260, gap: spacing.sm, justifyContent: 'space-between', padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  mine: { borderColor: colors.textPositive },
  head: { gap: 2 },
  pressed: { opacity: 0.7 },
  game: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  sub: { color: colors.textSecondary, fontSize: fontSize.xs }
})
