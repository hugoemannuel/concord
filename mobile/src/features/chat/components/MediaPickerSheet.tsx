import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { PickerSheet } from '../../emojis/components/PickerSheet'
import { messageToken } from '../../emojis/lib/customEmoji'
import type { GifItem } from '../api/gifs'
import type { ServerSticker } from '../api/stickers'
import { useGifFavorites } from '../hooks/useGifFavorites'
import { useGifSearch } from '../hooks/useGifSearch'
import { EmojisTab } from './EmojisTab'
import { GifsTab } from './GifsTab'
import { StickersTab } from './StickersTab'

type TabId = 'emojis' | 'gifs' | 'stickers'

// Mesmas abas e textos do seletor do desktop.
const TABS: { id: TabId; icon: keyof typeof Ionicons.glyphMap; label: string; placeholder: string }[] = [
  { id: 'emojis', icon: 'happy-outline', label: 'Emojis', placeholder: 'Buscar emoji…' },
  { id: 'gifs', icon: 'film-outline', label: 'GIFs', placeholder: 'Search KLIPY' },
  { id: 'stickers', icon: 'albums-outline', label: 'Figurinhas', placeholder: 'Filtrar figurinhas…' }
]

interface MediaPickerSheetProps {
  /** Servidor do canal aberto (os emojis e figurinhas dele vêm primeiro); ausente na DM. */
  serverId?: string | null
  /** Emojis e figurinhas de outros servidores liberados (USE_EXTERNAL_EMOJIS no canal). */
  allowExternalEmojis?: boolean
  onSelectEmoji: (emoji: string) => void
  onSelectGif: (gif: GifItem) => void
  onSelectSticker: (sticker: ServerSticker) => void
  onClose: () => void
}

function Tabs({ tab, onChange }: { tab: TabId; onChange: (tab: TabId) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {TABS.map((t) => {
        const on = tab === t.id
        return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => onChange(t.id)} style={[styles.tab, on && styles.tabOn]}>
            <Ionicons name={t.icon} size={18} color={on ? colors.textStrong : colors.textMuted} />
            <Text numberOfLines={1} style={[styles.tabText, on && styles.tabTextOn]}>
              {t.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function GifsPanel({ search, onSelect }: { search: string; onSelect: (gif: GifItem) => void }) {
  const { gifs, loading, unavailable } = useGifSearch(true, search)
  const { favorites, toggle } = useGifFavorites(true)
  return (
    <>
      <GifsTab gifs={gifs} loading={loading} unavailable={unavailable} favorites={favorites} searching={search.trim() !== ''} onSelect={onSelect} onToggleFavorite={(gif) => void toggle(gif)} />
      <Text style={styles.attribution}>Powered by KLIPY</Text>
    </>
  )
}

/** Seletor de emoji, GIF e figurinha: no celular a web abre como folha de baixo (MobileSheet), com fundo escurecido. */
export function MediaPickerSheet({ serverId, allowExternalEmojis, onSelectEmoji, onSelectGif, onSelectSticker, onClose }: MediaPickerSheetProps) {
  const [tab, setTab] = useState<TabId>('emojis')
  const [search, setSearch] = useState('')

  const pick = <T,>(handler: (value: T) => void) => (value: T): void => {
    handler(value)
    onClose()
  }
  const change = (next: TabId): void => {
    setTab(next)
    setSearch('')
  }

  return (
    <PickerSheet closeLabel="Fechar seletor" onClose={onClose} header={<Tabs tab={tab} onChange={change} />} search={search} placeholder={TABS.find((t) => t.id === tab)!.placeholder} onSearch={setSearch}>
      {tab === 'emojis' ? (
        <EmojisTab creates search={search} serverId={serverId} allowExternal={allowExternalEmojis} onSelect={pick(onSelectEmoji)} onSelectCustom={(e) => pick(onSelectEmoji)(messageToken(e))} />
      ) : null}
      {tab === 'gifs' ? <GifsPanel search={search} onSelect={pick(onSelectGif)} /> : null}
      {tab === 'stickers' ? <StickersTab serverId={serverId} search={search} allowExternal={allowExternalEmojis} onSelect={pick(onSelectSticker)} /> : null}
    </PickerSheet>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.xs },
  tab: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.md },
  tabOn: { backgroundColor: veil(0.1) },
  tabText: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  tabTextOn: { color: colors.textStrong, fontWeight: '600' },
  attribution: { color: colors.textFaint, fontSize: fontSize.xs, textAlign: 'center' }
})
