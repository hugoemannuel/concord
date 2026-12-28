import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { useAuthStore } from '../../auth/store/authStore'
import { T17, T20 } from '../lib/music'
import { useMusicPrefsStore } from '../store/musicPrefsStore'
import { useMusicStore } from '../store/musicStore'
import { MusicNowPlaying } from './MusicNowPlaying'
import { MusicQueue } from './MusicQueue'

/** Como eu ouço e vejo a música neste aparelho. */
function Preferences() {
  const { ducking, video, set } = useMusicPrefsStore()
  return (
    <View>
      <SwitchRow title={T20.showInPanel} value={video} onChange={(on) => set('video', on)} />
      <SwitchRow title={T17.ducking} value={ducking} onChange={(on) => set('ducking', on)} />
    </View>
  )
}

/** Painel "Tocando agora" do Maestro: folha de baixo com a faixa, o pular/votar e a fila. */
export function MusicPanel({ serverId }: { serverId: string }) {
  const state = useMusicStore((s) => s.state)
  const open = useMusicStore((s) => s.panelOpen)
  const close = useMusicStore((s) => s.closePanel)
  const meId = useAuthStore((s) => s.user?.id)
  const { bottom } = useSafeAreaInsets()
  if (!state || !open) return null
  return (
    <Modal visible transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Fechar painel de música" />
      <View style={[styles.sheet, { paddingBottom: Math.max(spacing.md, bottom) }]}>
        <View style={styles.header}>
          <Text style={styles.heading}>{T17.title}</Text>
          <IconButton icon="close" label="Fechar" onPress={close} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          {state.now ? <MusicNowPlaying state={state} serverId={serverId} meId={meId} /> : null}
          <Text style={styles.heading}>{T17.next}</Text>
          <MusicQueue queue={state.queue} serverId={serverId} meId={meId} />
          <Preferences />
        </ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '85%', alignSelf: 'center', backgroundColor: colors.bgFloating, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  content: { gap: spacing.md }
})
