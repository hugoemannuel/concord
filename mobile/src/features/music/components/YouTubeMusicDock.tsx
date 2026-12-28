import { Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { WebView } from 'react-native-webview'
import { API_BASE_URL } from '../../../shared/lib/config'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { outputVolume } from '../../call/lib/userVolume'
import { useUserAudioStore } from '../../call/store/userAudioStore'
import type { MusicState } from '../api/music'
import { useYouTubePlayer } from '../hooks/useYouTubePlayer'
import { maestroIdentity, T21 } from '../lib/music'
import { staysInPlayer, youtubePage } from '../lib/youtubePage'
import { useMusicStore } from '../store/musicStore'
import { useYouTubeMusicStore } from '../store/youtubeMusicStore'

/** O YouTube não deixa o player menor que isto. */
const MIN_HEIGHT = 200
/** O player recusa tocar sem saber de que site veio: a página leva o endereço do servidor. */
const BASE_URL = API_BASE_URL.replace(/\/api$/, '')

function Player({ now, channelId }: { now: NonNullable<MusicState['now']>; channelId: string }) {
  const { width } = useWindowDimensions()
  const { top } = useSafeAreaInsets()
  const volume = useUserAudioStore((s) => Math.round(outputVolume(s.settings[maestroIdentity(channelId)]) * 100))
  const { ref, src, blocked, onMessage } = useYouTubePlayer(now.item.video_id, now.started_at, volume)
  const stop = useYouTubeMusicStore((s) => s.stop)
  if (!src) return null
  return (
    <View testID="youtube-music" style={[styles.dock, { paddingTop: top }]}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {now.item.title}
        </Text>
        <IconButton icon="close" label={T21.stop} onPress={() => stop(now.item.id)} />
      </View>
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html: youtubePage(src), baseUrl: BASE_URL }}
        onMessage={(e) => onMessage(e.nativeEvent.data)}
        onShouldStartLoadWithRequest={({ url }) => {
          if (staysInPlayer(url, BASE_URL)) return true
          if (url.startsWith('https://')) void Linking.openURL(url).catch(() => undefined)
          return false
        }}
        setSupportMultipleWindows={false}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        scrollEnabled={false}
        style={{ height: Math.max(MIN_HEIGHT, Math.min((width * 9) / 16, MIN_HEIGHT * 1.2)), flex: 0, backgroundColor: '#000' }}
        containerStyle={styles.web}
      />
      {blocked ? <Text style={styles.hint}>{T21.blocked}</Text> : null}
    </View>
  )
}

/**
 * A música que só o YouTube toca, no player oficial dele, fixa no topo do app enquanto dura a
 * chamada: ele precisa ficar à vista e sem nada por cima (docs/adr/0156), então as telas encolhem.
 */
export function YouTubeMusicDock() {
  const state = useMusicStore((s) => s.state)
  const stoppedId = useYouTubeMusicStore((s) => s.stoppedId)
  if (!state?.now?.item.embed || state.now.item.id === stoppedId) return null
  return <Player key={state.now.item.id} now={state.now} channelId={state.channel_id} />
}

const styles = StyleSheet.create({
  dock: { backgroundColor: colors.bgFloating },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  web: { flex: 0 },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }
})
