import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { ForumSort, ForumTag } from '../api/forum'
import { IconButton } from '../../../shared/ui/IconButton'
import { useForumLayoutStore } from '../store/forumLayoutStore'
import { TagChip } from './TagChip'

export const SORTS: { value: ForumSort; label: string }[] = [
  { value: 'activity', label: 'Atividade recente' },
  { value: 'created', label: 'Data de criação' }
]

/** Quanto o campo espera depois da última letra para buscar. */
export const SEARCH_DELAY_MS = 350

function TitleSearch({ onSearch }: { onSearch: (q: string) => void }) {
  const [text, setText] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => onSearch(text.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, onSearch])
  return <TextInput accessibilityLabel="Buscar posts por título" placeholder="Buscar por título" maxLength={100} placeholderTextColor={colors.textFaint} value={text} onChangeText={setText} returnKeyType="search" style={styles.search} />
}

function LayoutToggle() {
  const { layout, setLayout } = useForumLayoutStore()
  const gallery = layout === 'gallery'
  return <IconButton icon={gallery ? 'list-outline' : 'grid-outline'} label={gallery ? 'Ver em lista' : 'Ver em galeria'} onPress={() => setLayout(gallery ? 'list' : 'gallery')} />
}

interface ForumFiltersProps {
  sort: ForumSort
  onSort: (sort: ForumSort) => void
  tags: ForumTag[]
  tagId: string | undefined
  onTag: (id: string | undefined) => void
  onSearch: (q: string) => void
}

/** Em cima da lista de posts: busca pelo título, ordem, lista ou galeria e filtro por etiqueta (tocar na escolhida tira o filtro). */
export function ForumFilters({ sort, onSort, tags, tagId, onTag, onSearch }: ForumFiltersProps) {
  return (
    <View style={styles.box}>
      <TitleSearch onSearch={onSearch} />
      <View style={styles.bar}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Ordenar" style={styles.sorts}>
          {SORTS.map(({ value, label }) => (
            <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: sort === value }} onPress={() => onSort(value)} style={[styles.sort, sort === value && styles.sortOn]}>
              <Text style={[styles.sortText, sort === value && styles.sortTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <LayoutToggle />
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
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sorts: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  sort: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md },
  sortOn: { backgroundColor: 'rgba(88,101,242,0.3)' },
  sortText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  sortTextOn: { color: colors.textStrong }
})
