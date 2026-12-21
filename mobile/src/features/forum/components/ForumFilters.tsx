import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { ForumSort, ForumTag } from '../api/forum'
import { TagChip } from './TagChip'

const SORTS: { value: ForumSort; label: string }[] = [
  { value: 'activity', label: 'Atividade recente' },
  { value: 'created', label: 'Mais novos' }
]

/** Quanto o campo espera depois da última letra para buscar. */
export const SEARCH_DELAY_MS = 350

function TitleSearch({ onSearch }: { onSearch: (q: string) => void }) {
  const [text, setText] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => onSearch(text.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, onSearch])
  return <TextInput accessibilityLabel="Buscar posts pelo título" placeholder="Buscar posts pelo título" placeholderTextColor={colors.textFaint} value={text} onChangeText={setText} returnKeyType="search" style={styles.search} />
}

interface ForumFiltersProps {
  sort: ForumSort
  onSort: (sort: ForumSort) => void
  tags: ForumTag[]
  tagId: string | undefined
  onTag: (id: string | undefined) => void
  onSearch: (q: string) => void
}

/** Em cima da lista de posts: busca pelo título, ordem e filtro por etiqueta (tocar na escolhida tira o filtro). */
export function ForumFilters({ sort, onSort, tags, tagId, onTag, onSearch }: ForumFiltersProps) {
  return (
    <View style={styles.box}>
      <TitleSearch onSearch={onSearch} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Ordenar" style={styles.row}>
        {SORTS.map(({ value, label }) => (
          <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: sort === value }} onPress={() => onSort(value)} style={[styles.sort, sort === value && styles.sortOn]}>
            <Text style={[styles.sortText, sort === value && styles.sortTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {tags.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
          {tags.map((tag) => (
            <TagChip key={tag.id} role="radio" tag={tag} selected={tag.id === tagId} onPress={() => onTag(tag.id === tagId ? undefined : tag.id)} />
          ))}
        </ScrollView>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, paddingVertical: spacing.sm },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textStrong, fontSize: fontSize.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  sort: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md },
  sortOn: { backgroundColor: 'rgba(88,101,242,0.3)' },
  sortText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  sortTextOn: { color: colors.textStrong }
})
