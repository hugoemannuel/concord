import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { NoteMusicPlayer } from '../../../noteMusic/components/NoteMusicPlayer'
import type { NoteMusic } from '../../../noteMusic/lib/noteMusic'
import type { Ink } from '../../lib/profileInk'

// Tinta escura (fundo claro) = balão claro, como o desktop no tema claro do cartão.
const LIGHT_BUBBLE_BOX = { backgroundColor: '#ffffff', borderColor: 'rgba(0,0,0,0.12)' }
const LIGHT_BUBBLE_TEXT = { color: '#1f2937' }
const LIGHT_MUTED = '#4e5058'

/** A minha nota: tocar abre a edição; vazia, vira o convite. */
function EditableNote({ text, light, onPress }: { text?: string; light: boolean; onPress: () => void }) {
  const mutedColor = light ? LIGHT_MUTED : colors.textMuted
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text ? 'Editar nota' : 'Adicionar uma nota'}
      onPress={onPress}
      style={({ pressed }) => [styles.bubbleBox, styles.pressable, light && LIGHT_BUBBLE_BOX, pressed && styles.pressed]}
    >
      {text ? (
        <View style={styles.row}>
          <Text testID="card-status" style={[styles.bubbleText, light && LIGHT_BUBBLE_TEXT]} numberOfLines={4}>
            {text}
          </Text>
          <Ionicons name="pencil" size={12} color={mutedColor} />
        </View>
      ) : (
        <View style={styles.row}>
          <Ionicons name="add-circle" size={14} color={mutedColor} />
          <Text style={[styles.placeholder, light && { color: LIGHT_MUTED }]}>Adicionar uma nota</Text>
        </View>
      )}
    </Pressable>
  )
}

function NoteBubble({ text, light, onPress }: { text?: string; light: boolean; onPress?: () => void }) {
  if (onPress) return <EditableNote text={text} light={light} onPress={onPress} />
  if (!text) return null
  return (
    <Text testID="card-status" style={[styles.bubbleBox, styles.bubbleText, light && LIGHT_BUBBLE_BOX, light && LIGHT_BUBBLE_TEXT]} numberOfLines={4}>
      {text}
    </Text>
  )
}

function MusicBubble({ music, light }: { music?: NoteMusic | null; light: boolean }) {
  if (!music) return null
  return (
    <View style={[styles.bubbleBox, styles.music, light && LIGHT_BUBBLE_BOX]}>
      <NoteMusicPlayer music={music} tint={light ? LIGHT_BUBBLE_TEXT.color : undefined} />
    </View>
  )
}

interface CardNoteProps {
  note?: string
  music?: NoteMusic | null
  ink?: Ink
  onPress?: () => void
}

/** A nota (status) no balão ao lado da foto, como no desktop e no Discord: duas bolinhas apontando para o avatar. */
export function CardNote({ note, music, ink = 'light', onPress }: CardNoteProps) {
  const text = note?.trim()
  if (![text, music, onPress].some(Boolean)) return null
  const light = ink === 'dark'
  return (
    <View style={styles.wrap}>
      <View style={[styles.dot, styles.big, light && LIGHT_BUBBLE_BOX]} />
      <View style={[styles.dot, styles.small, light && LIGHT_BUBBLE_BOX]} />
      <NoteBubble text={text} light={light} onPress={onPress} />
      <MusicBubble music={music} light={light} />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexShrink: 1, marginTop: 40, marginLeft: spacing.md, alignItems: 'flex-start', gap: spacing.xs },
  music: { paddingVertical: 0, paddingHorizontal: spacing.sm },
  dot: { position: 'absolute', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgPrimary },
  big: { width: 12, height: 12, left: -10, top: 4 },
  small: { width: 6, height: 6, left: -16, top: -2 },
  bubbleBox: {
    maxWidth: 190,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgPrimary,
    overflow: 'hidden'
  },
  pressable: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  bubbleText: {
    flexShrink: 1,
    color: colors.textNormal,
    fontSize: fontSize.xs,
    lineHeight: 16
  },
  placeholder: { color: colors.textMuted, fontSize: fontSize.xs, fontStyle: 'italic' }
})
