import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { SearchResult } from '../api/search'
import type { SearchSort } from '../lib/messageSearch'
import { highlightTerms, resultCountLabel, SORT_LABELS } from '../lib/searchResults'
import { SEARCH_PAGE_SIZE, useSearchStore } from '../store/searchStore'
import { SearchResultItem } from './SearchResultItem'

function SortChips() {
  const sort = useSearchStore((s) => s.sort)
  const setSort = useSearchStore((s) => s.setSort)
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Ordenar" style={styles.sorts}>
      {(Object.keys(SORT_LABELS) as SearchSort[]).map((s) => (
        <Pressable key={s} accessibilityRole="radio" accessibilityState={{ checked: sort === s }} onPress={() => sort !== s && setSort(s)} style={[styles.chip, sort === s && styles.chipOn]}>
          <Text style={[styles.chipText, sort === s && styles.chipTextOn]}>{SORT_LABELS[s]}</Text>
        </Pressable>
      ))}
    </View>
  )
}

function Pager() {
  const page = useSearchStore((s) => s.page)
  const offset = useSearchStore((s) => s.offset)
  const loading = useSearchStore((s) => s.loading)
  const goTo = useSearchStore((s) => s.goTo)
  const pages = Math.max(1, Math.ceil((page?.total ?? 0) / SEARCH_PAGE_SIZE))
  const current = Math.floor(offset / SEARCH_PAGE_SIZE) + 1
  if (pages <= 1) return null
  return (
    <View accessibilityLabel="Páginas dos resultados" style={styles.pager}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: current <= 1 || loading }} disabled={current <= 1 || loading} onPress={() => goTo(offset - SEARCH_PAGE_SIZE)} style={styles.pageButton}>
        <Text style={[styles.pageText, (current <= 1 || loading) && styles.off]}>Anterior</Text>
      </Pressable>
      <Text style={styles.pageCount}>
        Página {current} de {pages}
      </Text>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: current >= pages || loading }} disabled={current >= pages || loading} onPress={() => goTo(offset + SEARCH_PAGE_SIZE)} style={styles.pageButton}>
        <Text style={[styles.pageText, (current >= pages || loading) && styles.off]}>Próxima</Text>
      </Pressable>
    </View>
  )
}

function Empty() {
  return (
    <View style={styles.center}>
      <View style={styles.emptyIcon}>
        <Ionicons name="search" size={24} color={colors.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>Nenhum resultado</Text>
      <Text style={styles.emptyHint}>Tente outras palavras ou tire algum filtro.</Text>
    </View>
  )
}

/** O que mostrar no lugar da lista: erro, buscando (sem página ainda), vazio ou nada (há resultados). */
function ResultsState({ error, loading, empty }: { error: string | null; loading: boolean; empty: boolean }) {
  if (error) {
    return (
      <Text accessibilityRole="alert" style={styles.message}>
        {error}
      </Text>
    )
  }
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.textMuted} />
        <Text style={styles.message}>Buscando mensagens…</Text>
      </View>
    )
  }
  return empty ? <Empty /> : null
}

/** Resultados da busca: contagem, ordenação, a lista e as páginas (o painel da direita do desktop). */
export function SearchResults({ nicknameOf, onOpen }: { nicknameOf: (userId: string) => string | null | undefined; onOpen: (result: SearchResult) => void }) {
  const raw = useSearchStore((s) => s.raw)
  const page = useSearchStore((s) => s.page)
  const loading = useSearchStore((s) => s.loading)
  const error = useSearchStore((s) => s.error)
  const terms = highlightTerms(raw)
  const title = loading ? 'Buscando…' : error ? 'Busca' : resultCountLabel(page?.total ?? 0, page?.total_capped ?? false)
  const state = <ResultsState error={error} loading={loading && !page} empty={Boolean(page && page.results.length === 0)} />
  return (
    <View style={styles.wrap}>
      <Text accessibilityLiveRegion="polite" style={styles.count}>
        {title}
      </Text>
      <SortChips />
      {error || !page || page.results.length === 0 ? (
        state
      ) : (
        <FlatList
          data={page.results}
          keyExtractor={(r) => r.id}
          contentContainerStyle={[styles.list, loading && styles.dim]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          renderItem={({ item }) => <SearchResultItem result={item} terms={terms} nickname={nicknameOf(item.author_id)} onOpen={() => onOpen(item)} />}
          ListFooterComponent={<Pager />}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  count: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  sorts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md },
  chipOn: { backgroundColor: 'rgba(88,101,242,0.3)' },
  chipText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  chipTextOn: { color: colors.textStrong },
  list: { gap: spacing.sm, padding: spacing.md },
  dim: { opacity: 0.6 },
  center: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.xxl, gap: spacing.sm },
  message: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, textAlign: 'center', color: colors.textSecondary, fontSize: fontSize.sm },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: veil(0.05) },
  emptyTitle: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  emptyHint: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.sm },
  pageButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  pageText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  pageCount: { color: colors.textMuted, fontSize: fontSize.xs },
  off: { opacity: 0.4 }
})
