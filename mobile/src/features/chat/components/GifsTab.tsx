import { useMemo, type ReactNode } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { GifItem } from '../api/gifs'
import { GifFavoriteButton } from './GifFavoriteButton'

function emptyMessage(loading: boolean, unavailable: boolean): string {
  if (loading) return 'Carregando GIFs…'
  return unavailable ? 'GIFs indisponíveis.' : 'Nenhum GIF encontrado.'
}

interface GifsTabProps {
  gifs: GifItem[]
  loading: boolean
  /** A busca falhou ou o servidor não tem chave da KLIPY. */
  unavailable?: boolean
  favorites: GifItem[]
  /** Tem texto na busca: os favoritos saem e só aparece o resultado. */
  searching: boolean
  onSelect: (gif: GifItem) => void
  onToggleFavorite: (gif: GifItem) => void
}

type GridProps = Pick<GifsTabProps, 'gifs' | 'onSelect' | 'onToggleFavorite'> & { favoriteIds: ReadonlySet<string> }

/** Grade de 2 colunas: tocar envia, a estrela favorita. */
function GifGrid({ gifs, favoriteIds, onSelect, onToggleFavorite }: GridProps) {
  return (
    <View style={styles.grid}>
      {gifs.map((gif) => (
        <View key={gif.id} style={styles.cell}>
          <Pressable accessibilityRole="button" accessibilityLabel={gif.title || 'GIF'} onPress={() => onSelect(gif)} style={styles.image}>
            <Image source={{ uri: gif.preview_url || gif.url }} style={styles.image} resizeMode="cover" />
          </Pressable>
          <GifFavoriteButton gif={gif} favorite={favoriteIds.has(gif.id)} onToggle={onToggleFavorite} />
        </View>
      ))}
    </View>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {children}
    </View>
  )
}

/** Aba "GIFs" do seletor. Com a busca vazia mostra primeiro os favoritos da pessoa e depois os GIFs em alta. */
export function GifsTab({ gifs, loading, unavailable = false, favorites, searching, onSelect, onToggleFavorite }: GifsTabProps) {
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites])
  const showFavorites = !searching && favorites.length > 0
  const grid = (list: GifItem[]) => <GifGrid gifs={list} favoriteIds={favoriteIds} onSelect={onSelect} onToggleFavorite={onToggleFavorite} />
  const results =
    loading || gifs.length === 0 ? (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>{emptyMessage(loading, unavailable)}</Text>
      </View>
    ) : (
      grid(gifs)
    )
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {showFavorites ? (
        <>
          <Section title="Favoritos">{grid(favorites)}</Section>
          <Section title="Em alta">{results}</Section>
        </>
      ) : (
        results
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: spacing.md },
  section: { gap: spacing.xs },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  empty: { flexGrow: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.textFaint, fontSize: fontSize.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: '48%', height: 112, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: veil(0.05) },
  image: { width: '100%', height: '100%' }
})
