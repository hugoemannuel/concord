import { useEffect, useMemo } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { useEmojiImage } from '../../chat/components/MessageText'
import { customEmojiSections, type PickerEmoji } from '../lib/customEmojiSections'
import { useCustomEmojisStore } from '../store/customEmojisStore'

function EmojiCell({ emoji, onSelect }: { emoji: PickerEmoji; onSelect: (emoji: PickerEmoji) => void }) {
  const src = useEmojiImage(emoji.id, true)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`:${emoji.name}:`} onPress={() => onSelect(emoji)} style={styles.cell}>
      {src ? <Image source={{ uri: src }} style={styles.image} resizeMode="contain" /> : <View style={styles.loading} />}
    </Pressable>
  )
}

/** Os emojis dos meus servidores no seletor (o servidor atual primeiro), acima dos emojis comuns. */
export function CustomEmojiSections({ serverId, search, onSelect }: { serverId?: string | null; search: string; onSelect: (emoji: PickerEmoji) => void }) {
  const groups = useCustomEmojisStore((s) => s.groups)
  const load = useCustomEmojisStore((s) => s.load)
  useEffect(() => {
    void load()
  }, [load])
  const sections = useMemo(() => customEmojiSections(groups, serverId, search), [groups, serverId, search])
  return (
    <>
      {sections.map((section) => (
        <View key={section.serverId}>
          <Text accessibilityRole="header" style={styles.category}>
            {section.serverName.toUpperCase()}
          </Text>
          <View style={styles.grid}>
            {section.emojis.map((emoji) => (
              <EmojiCell key={emoji.id} emoji={emoji} onSelect={onSelect} />
            ))}
          </View>
        </View>
      ))}
    </>
  )
}

const styles = StyleSheet.create({
  category: { color: colors.textSecondary, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '16.66%', height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  image: { width: 28, height: 28 },
  loading: { width: 24, height: 24, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.1)' }
})
