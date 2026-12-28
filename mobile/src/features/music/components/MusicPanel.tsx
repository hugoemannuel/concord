import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Sheet } from '../../../shared/ui/sheet/Sheet'
import { SheetHeader } from '../../../shared/ui/sheet/SheetHeader'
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
  if (!state || !open) return null
  return (
    <Sheet closeLabel="Fechar painel de música" onClose={close} header={<SheetHeader title={T17.title} onClose={close} />}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {state.now ? <MusicNowPlaying state={state} serverId={serverId} meId={meId} /> : null}
        <Text style={styles.heading}>{T17.next}</Text>
        <MusicQueue queue={state.queue} serverId={serverId} meId={meId} />
        <Preferences />
      </ScrollView>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  heading: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  content: { gap: spacing.md }
})
