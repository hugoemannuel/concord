import { Ionicons } from '@expo/vector-icons'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Input } from '../../../shared/ui/Input'
import type { ServerGame } from '../api/serverProfile'
import { useMemberGames } from '../hooks/useMemberGames'
import { knownGames, searchGames, toggleGame } from '../lib/gameSearch'
import { MAX_GAMES } from '../lib/profileDraft'

interface GameChipsProps {
  title: string
  games: ServerGame[]
  selected: ServerGame[]
  onToggle: (game: ServerGame) => void
}

function GameChips({ title, games, selected, onToggle }: GameChipsProps) {
  if (games.length === 0) return null
  return (
    <View style={styles.group}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.chips}>
        {games.map((game) => {
          const checked = selected.some((g) => g.name === game.name)
          return (
            <Pressable key={game.name} accessibilityRole="checkbox" accessibilityLabel={game.name} accessibilityState={{ checked }} onPress={() => onToggle(game)} style={[styles.chip, checked && styles.chipOn]}>
              <Text style={styles.chipText}>{game.name}</Text>
              {checked ? <Ionicons name="checkmark" size={16} color={colors.textStrong} /> : null}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

/** Busca pelos jogos conhecidos, os escolhidos e o que os membros jogam. */
export function GamesField({ serverId, selected, onChange }: { serverId: string; selected: ServerGame[]; onChange: (games: ServerGame[]) => void }) {
  const [query, setQuery] = useState('')
  const memberGames = useMemberGames(serverId)
  const known = useMemo(() => knownGames(memberGames), [memberGames])
  const results = query.trim() ? searchGames(query, known, 12) : []
  const chips = { selected, onToggle: (game: ServerGame) => onChange(toggleGame(selected, game)) }
  return (
    <View style={styles.field}>
      <Input label="Buscar um jogo" value={query} placeholder="Buscar um jogo…" onChangeText={setQuery} />
      {query.trim() && results.length === 0 ? <Text style={styles.empty}>Nenhum jogo com esse nome.</Text> : null}
      <GameChips title="Resultados" games={results} {...chips} />
      <GameChips title={`Em destaque (até ${MAX_GAMES})`} games={selected} {...chips} />
      <GameChips title="Seus membros jogam" games={memberGames} {...chips} />
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.md },
  group: { gap: spacing.sm },
  title: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: MIN_TOUCH, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  chipOn: { borderColor: colors.textStrong, backgroundColor: colors.bgAccent },
  chipText: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm }
})
