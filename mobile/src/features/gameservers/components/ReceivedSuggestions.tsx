import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Input } from '../../../shared/ui/Input'
import type { GameSuggestionList } from '../api/gameSuggestions'
import { filterGroups, groupsOf, summaryLabel } from '../lib/suggestionGroups'
import { SuggestionGroupRow } from './SuggestionGroupRow'

function Groups({ view }: { view: GameSuggestionList }) {
  const [query, setQuery] = useState('')
  const { groups, total } = groupsOf(view)
  if (groups.length === 0) return <Text style={styles.muted}>Nenhuma sugestão ainda.</Text>
  const shown = filterGroups(groups, query)
  const max = groups[0]?.people ?? 0
  return (
    <>
      <Text style={styles.summary}>{summaryLabel(total, groups.length)}</Text>
      <Input label="Buscar jogo" value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" />
      {shown.length === 0 ? <Text style={styles.muted}>Nenhum jogo encontrado.</Text> : null}
      {shown.map((g) => (
        <SuggestionGroupRow key={g.game} group={g} max={max} />
      ))}
    </>
  )
}

/** Sugestões que chegaram, para o time: cada jogo uma vez, do mais pedido ao menos, com busca. */
export function ReceivedSuggestions({ view }: { view: GameSuggestionList }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Sugestões recebidas
      </Text>
      <Groups view={view} />
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  summary: { color: colors.textMuted, fontSize: fontSize.xs },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
