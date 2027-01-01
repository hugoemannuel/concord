import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { EmojisTab } from '../../chat/components/EmojisTab'
import { StickersTab } from '../../chat/components/StickersTab'
import { PickerSheet } from '../../emojis/components/PickerSheet'
import { customEmojiPicture, emojiPicture, stickerPicture, type PickedPicture } from '../lib/pictures'

const TABS = [
  { id: 'stickers', label: 'Figurinhas', placeholder: 'Filtrar figurinhas…' },
  { id: 'emojis', label: 'Emojis', placeholder: 'Buscar emoji…' }
] as const

type Tab = (typeof TABS)[number]

function Tabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {TABS.map((t) => (
        <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: t === tab }} onPress={() => onChange(t)} style={[styles.tab, t === tab && styles.on]}>
          <Text style={[styles.text, t === tab && styles.textOn]}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

interface PicturePickerProps {
  onPick: (picture: Promise<PickedPicture>) => void
  onClose: () => void
}

/** As figurinhas e os emojis que a pessoa já tem, para pôr por cima da foto. */
export function PicturePicker({ onPick, onClose }: PicturePickerProps) {
  const [tab, setTab] = useState<Tab>(TABS[0])
  const [search, setSearch] = useState('')
  const change = (next: Tab): void => {
    setTab(next)
    setSearch('')
  }
  return (
    <PickerSheet closeLabel="Fechar figurinhas e emojis" onClose={onClose} header={<Tabs tab={tab} onChange={change} />} search={search} placeholder={tab.placeholder} onSearch={setSearch}>
      {tab.id === 'stickers' ? (
        <StickersTab search={search} onSelect={(sticker) => onPick(stickerPicture(sticker))} />
      ) : (
        <EmojisTab search={search} onSelect={(emoji) => onPick(emojiPicture(emoji))} onSelectCustom={(emoji) => onPick(customEmojiPicture(emoji))} />
      )}
    </PickerSheet>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.xs },
  tab: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  on: { backgroundColor: veil(0.1) },
  text: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  textOn: { color: colors.textStrong }
})
