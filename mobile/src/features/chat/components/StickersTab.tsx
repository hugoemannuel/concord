import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { ServerSticker, StickerPack } from '../api/stickers'
import { useStickerSrc } from '../hooks/useStickerSrc'
import { filterPacks, filterStickers } from '../lib/stickerPacks'

function StickerThumb({ sticker, onSelect }: { sticker: ServerSticker; onSelect: (sticker: ServerSticker) => void }) {
  const { src } = useStickerSrc(sticker.id)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={sticker.name} onPress={() => onSelect(sticker)} style={styles.cell}>
      {src ? <Image source={{ uri: src }} style={styles.image} resizeMode="contain" /> : <View style={styles.loading} />}
    </Pressable>
  )
}

function StickerGrid({ stickers, onSelect }: { stickers: ServerSticker[]; onSelect: (sticker: ServerSticker) => void }) {
  return (
    <View style={styles.grid}>
      {stickers.map((s) => (
        <StickerThumb key={s.id} sticker={s} onSelect={onSelect} />
      ))}
    </View>
  )
}

interface StickersTabProps {
  serverId?: string | null
  stickers: ServerSticker[]
  /** Pacotes do app na temporada: valem em qualquer conversa. */
  packs: StickerPack[]
  loading: boolean
  search: string
  onSelect: (sticker: ServerSticker) => void
}

/** Por que não há figurinhas do servidor para mostrar (null = há). */
function serverNotice({ serverId, stickers, loading }: Pick<StickersTabProps, 'serverId' | 'stickers' | 'loading'>): string | null {
  if (!serverId) return 'Figurinhas ficam disponíveis em canais de servidores.'
  if (loading) return 'Carregando figurinhas…'
  return stickers.length === 0 ? 'Nenhuma figurinha no servidor ainda.' : null
}

/** Aba "Figurinhas" do seletor: os pacotes do app e as figurinhas do servidor, 3 por linha, filtrados pela busca. */
export function StickersTab({ serverId, stickers, packs, loading, search, onSelect }: StickersTabProps) {
  const shownPacks = filterPacks(packs, search)
  const shown = filterStickers(stickers, search)
  const notice = serverNotice({ serverId, stickers, loading })
  if (shownPacks.length === 0 && notice) return <Message text={notice} />
  if (shownPacks.length + shown.length === 0) return <Message text="Nenhuma figurinha encontrada." />
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {shownPacks.map((pack) => (
        <View key={pack.id} style={styles.section}>
          <Text accessibilityRole="header" style={styles.title}>
            {pack.name.toUpperCase()}
          </Text>
          <StickerGrid stickers={pack.stickers} onSelect={onSelect} />
        </View>
      ))}
      {serverId ? <ServerSection notice={notice} total={stickers.length} shown={shown} onSelect={onSelect} /> : null}
    </ScrollView>
  )
}

function ServerSection({ notice, total, shown, onSelect }: { notice: string | null; total: number; shown: ServerSticker[]; onSelect: (sticker: ServerSticker) => void }) {
  if (notice) return <Text style={[styles.emptyText, styles.notice]}>{notice}</Text>
  return (
    <View style={styles.section}>
      <Text style={styles.count}>{total} / 60 figurinhas</Text>
      <StickerGrid stickers={shown} onSelect={onSelect} />
    </View>
  )
}

function Message({ text }: { text: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  section: { gap: spacing.sm },
  // O mesmo título de seção da aba de emojis.
  title: { color: colors.textSecondary, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  notice: { padding: spacing.md },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  emptyText: { color: colors.textFaint, fontSize: fontSize.xs, textAlign: 'center' },
  count: { color: colors.textMuted, fontSize: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: '31%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.05)', padding: 4 },
  image: { width: '100%', height: '100%' },
  loading: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.1)' }
})
