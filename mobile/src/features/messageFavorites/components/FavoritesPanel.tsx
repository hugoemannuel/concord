import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { MessageFavorite } from '../api/messageFavorites'
import { filterFavorites } from '../lib/favoriteList'
import { useMessageFavoritesStore } from '../store/messageFavoritesStore'
import { FavoriteCard } from './FavoriteCard'

function EmptyState() {
  return (
    <View style={styles.empty}>
      <View style={styles.star}>
        <Ionicons name="star-outline" size={24} color={colors.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>Nenhuma mensagem favorita ainda</Text>
      <Text style={styles.emptyText}>No menu de uma mensagem, escolha Favoritar para guardar aqui e ver depois.</Text>
    </View>
  )
}

const remove = (id: string): void =>
  void useMessageFavoritesStore
    .getState()
    .toggle(id)
    .then((problem) => problem && showToast(problem, 'error'))

/** Lê de novo; a lista que já está na tela fica. */
async function reload(): Promise<void> {
  await useMessageFavoritesStore.getState().loadList()
  if (useMessageFavoritesStore.getState().listFailed) throw new Error('favoritas')
}

function FavoriteList({ items, onOpen }: { items: MessageFavorite[]; onOpen: (favorite: MessageFavorite) => void }) {
  const [query, setQuery] = useState('')
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const refreshControl = usePullToRefresh(reload)
  const shown = useMemo(() => filterFavorites(items, query, nicknames), [items, query, nicknames])
  return (
    <FlatList
      data={shown}
      keyExtractor={(f) => f.message_id}
      renderItem={({ item }) => <FavoriteCard favorite={item} onOpen={() => onOpen(item)} onRemove={() => remove(item.message_id)} />}
      ListHeaderComponent={
        <TextInput
          accessibilityLabel="Buscar nas favoritas"
          placeholder="Buscar nas favoritas"
          placeholderTextColor={colors.textFaint}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          style={styles.search}
        />
      }
      ListEmptyComponent={<Text style={styles.emptyText}>Nenhuma favorita com essa busca.</Text>}
      testID="favoritas"
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.list}
    />
  )
}

/** As mensagens favoritas (de canais e DMs), da mais recente à mais antiga. */
export function FavoritesPanel({ onOpen }: { onOpen: (favorite: MessageFavorite) => void }) {
  const items = useMessageFavoritesStore((s) => s.items)
  const failed = useMessageFavoritesStore((s) => s.listFailed)
  const load = useMessageFavoritesStore((s) => s.loadList)
  useEffect(() => void load(), [load])
  if (items?.length) return <FavoriteList items={items} onOpen={onOpen} />
  return (
    <View style={styles.list}>
      {items ? <EmptyState /> : null}
      {!items && failed ? <LoadFailed text="Não foi possível carregar as favoritas." onRetry={() => void load()} /> : null}
      {!items && !failed ? <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm, padding: spacing.md, width: '100%', maxWidth: 672, alignSelf: 'center' },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  empty: { alignItems: 'center', paddingVertical: 40, gap: spacing.xs },
  star: { width: 48, height: 48, marginBottom: spacing.sm, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: veil(0.05) },
  emptyTitle: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500', textAlign: 'center' },
  emptyText: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
