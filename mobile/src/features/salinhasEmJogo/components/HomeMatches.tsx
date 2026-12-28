import { useRouter } from 'expo-router'
import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useMatchActions } from '../hooks/useMatchActions'
import { useOpenMatches } from '../hooks/useOpenMatches'
import { useServerNames } from '../hooks/useServerNames'
import { useViewer } from '../hooks/useViewer'
import { homeMatches } from '../lib/homeMatches'
import { postAction } from '../lib/postAction'
import { HomeMatchCard } from './HomeMatchCard'
import { PostButton } from './MatchPostCard'
import { TeamsSheet } from './TeamsSheet'

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <View style={styles.cards}>{children}</View>
    </View>
  )
}

/**
 * As partidas da tela inicial (no desktop, a coluna da direita): as minhas e as que estão precisando de gente.
 * No celular viram uma faixa que desliza para o lado, e somem quando não há nenhuma.
 */
export function HomeMatches() {
  const router = useRouter()
  const lists = useOpenMatches()
  const viewer = useViewer()
  const actions = useMatchActions()
  const serverName = useServerNames()
  const [teamsOf, setTeamsOf] = useState<string | null>(null)
  const { mine, open } = useMemo(() => homeMatches(lists, viewer), [lists, viewer])
  // Pelo id: se alguém entra no time com a folha aberta, ela mostra o time de agora.
  const shown = mine.find((m) => m.id === teamsOf)
  const openMatch = (id: string): void => router.push({ pathname: '/salinhas/[id]', params: { id } })
  if (mine.length + open.length === 0) return null
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.strip}>
        {mine.length > 0 ? (
          <Group title="Suas partidas">
            {mine.map((m) => (
              <HomeMatchCard key={m.id} match={m} mine onOpen={() => openMatch(m.id)}>
                <Button title="Ver os times" variant="secondary" onPress={() => setTeamsOf(m.id)} />
              </HomeMatchCard>
            ))}
          </Group>
        ) : null}
        {open.length > 0 ? (
          <Group title="Precisando de gente agora">
            {open.map((m) => (
              <HomeMatchCard key={m.id} match={m} onOpen={() => openMatch(m.id)}>
                <PostButton match={m} action={postAction(m, viewer, serverName)} actions={actions} />
              </HomeMatchCard>
            ))}
          </Group>
        ) : null}
      </ScrollView>
      {shown ? <TeamsSheet match={shown} me={viewer.userId} actions={actions} onClose={() => setTeamsOf(null)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  strip: { gap: spacing.lg, paddingHorizontal: spacing.sm, paddingBottom: spacing.sm },
  group: { gap: spacing.xs },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  cards: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm }
})
