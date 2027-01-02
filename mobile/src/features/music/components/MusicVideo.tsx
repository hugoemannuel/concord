import { useVideoPlayer, VideoView } from 'expo-video'
import { useEffect, useRef, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { ensureMediaToken } from '../../chat/store/mediaToken'
import { musicVideoUrl, setVideoWatching, type MusicItem } from '../api/music'
import { T20 } from '../lib/music'
import { alignVideo, videoTargetSec } from '../lib/musicVideo'
import { useMusicPrefsStore } from '../store/musicPrefsStore'
import { useMusicStore } from '../store/musicStore'

const CHECK_MS = 2000
// Isola o toque reenviado pelo expo-video no Android para não vazar para a folha ou rolagem; o botão por cima segue clicável.
const claimTouch = (): boolean => true

interface MusicVideoProps {
  serverId: string
  item: MusicItem
  startedAt: number
}

/** O vídeo sem som, alinhado ao que o Maestro toca na chamada a cada 2 s. */
function SyncedVideo({ src, title, startedAt }: { src: string; title: string; startedAt: number }) {
  const view = useRef<VideoView>(null)
  const player = useVideoPlayer(src, (p) => {
    p.muted = true
    p.play()
  })
  useEffect(() => {
    const sync = (): void => alignVideo(player, videoTargetSec(startedAt, useMusicStore.getState().serverOffsetMs))
    const timer = setInterval(sync, CHECK_MS)
    const ready = player.addListener('statusChange', sync)
    return () => {
      clearInterval(timer)
      ready.remove()
    }
  }, [player, startedAt])
  return (
    <>
      <View testID="music-video-caixa" onStartShouldSetResponder={claimTouch} onResponderTerminationRequest={claimTouch} style={StyleSheet.absoluteFill}>
        <VideoView ref={view} testID="music-video" accessibilityLabel={title} player={player} nativeControls={false} surfaceType="textureView" contentFit="contain" style={StyleSheet.absoluteFill} />
      </View>
      <View style={styles.full}>
        <IconButton icon="expand" label={T20.fullscreen} onMedia onPress={() => void view.current?.enterFullscreen()} />
      </View>
    </>
  )
}

/** Capa da música ou, com "Mostrar vídeo no painel" ligado, o vídeo dela. */
export function MusicVideo({ serverId, item, startedAt }: MusicVideoProps) {
  const [token, setToken] = useState<string | null>(null)
  const watching = useMusicPrefsStore((s) => s.video) && item.has_video

  // O servidor só prepara o vídeo enquanto alguém está vendo.
  useEffect(() => {
    if (!watching) return
    void setVideoWatching(serverId, true).catch(() => {})
    return () => void setVideoWatching(serverId, false).catch(() => {})
  }, [serverId, watching])

  useEffect(() => {
    if (!watching || !item.video_ready) return
    let alive = true
    ensureMediaToken().then((t) => alive && setToken(t), () => {})
    return () => {
      alive = false
    }
  }, [item.id, item.video_ready, watching])

  return (
    <View style={styles.box}>
      {item.thumbnail ? <Image source={{ uri: item.thumbnail }} accessibilityElementsHidden importantForAccessibility="no" style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      {watching && item.video_ready && token ? <SyncedVideo key={item.id} src={musicVideoUrl(item.id, token)} title={item.title} startedAt={startedAt} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden', borderRadius: radius.lg, backgroundColor: '#000' },
  full: { position: 'absolute', right: spacing.xs, bottom: spacing.xs, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.55)' }
})
