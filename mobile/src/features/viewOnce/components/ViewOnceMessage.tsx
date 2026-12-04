import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { useAuthStore } from '../../auth/store/authStore'
import type { Message, ViewOnceMedia } from '../../chat/api/messages'
import { mediaKey, outcomeState, pillLabel, shownPillState, type LocalPill, type PillState } from '../lib/viewOnce'
import { ViewOnceViewer, type ViewerOutcome } from './ViewOnceViewer'

/** A pílula no lugar da mídia: botão só quando ainda dá para abrir; nos outros estados, texto. */
function ViewOncePill({ state, media, onOpen }: { state: PillState; media: ViewOnceMedia; onOpen: () => void }) {
  const label = pillLabel(state, media.kind, media)
  if (state !== 'unseen') {
    return (
      <View accessible accessibilityLabel={label} style={styles.pill}>
        <Ionicons name="eye-outline" size={16} color={colors.textMuted} />
        <Text style={styles.muted}>{label}</Text>
      </View>
    )
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${label.toLowerCase()} de visualização única`} onPress={onOpen} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <Ionicons name="eye-outline" size={16} color={colors.textStrong} />
      <Text style={styles.strong}>{label}</Text>
    </Pressable>
  )
}

/** A mídia de visualização única na mensagem: a pílula e, ao tocar, o visualizador. */
export function ViewOnceMessage({ message }: { message: Message }) {
  const meId = useAuthStore((s) => s.user?.id ?? '')
  const [viewing, setViewing] = useState(false)
  // Até o servidor mandar outra versão da mídia (message:update), mostra o resultado da abertura daqui.
  const [local, setLocal] = useState<LocalPill | null>(null)
  const media = message.view_once
  if (!media) return null
  const state = shownPillState(local, media, message.author_id, meId)
  const done = (outcome: ViewerOutcome): void => {
    setViewing(false)
    const next = outcomeState(outcome)
    if (next) setLocal({ state: next, key: mediaKey(media) })
  }
  return (
    <>
      <ViewOncePill state={state} media={media} onOpen={() => setViewing(true)} />
      {viewing ? <ViewOnceViewer media={media} onDone={done} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: MIN_TOUCH - 4, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs, paddingHorizontal: spacing.lg, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.05)' },
  pressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  muted: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm },
  strong: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
