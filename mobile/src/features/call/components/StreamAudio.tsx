import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { DEFAULT_USER_AUDIO, streamAudioKey, USER_VOLUME_MAX } from '../lib/userVolume'
import { useLiveSoloStore } from '../store/liveSoloStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { VolumeSlider } from './VolumeSlider'

/** "Ouvir só esta live": só faz sentido com mais de uma aberta. */
export function SoloAudioButton({ userId, onMedia }: { userId: string; onMedia?: boolean }) {
  const on = useLiveSoloStore((s) => s.soloId === userId)
  const toggle = useLiveSoloStore((s) => s.toggle)
  const several = useScreenShareStore((s) => s.watching.length > 1)
  if (!several) return null
  return <IconButton icon={on ? 'headset' : 'headset-outline'} label={on ? 'Voltar a ouvir todas' : 'Ouvir só esta live'} onMedia={onMedia} onPress={() => toggle(userId)} />
}

/** O som da transmissão de alguém, só para mim: silenciar e volume, separados da voz da pessoa. */
export function StreamAudio({ userId, onMedia = false }: { userId: string; onMedia?: boolean }) {
  const key = streamAudioKey(userId)
  const audio = useUserAudioStore((s) => s.settings[key] ?? DEFAULT_USER_AUDIO)
  const setVolume = useUserAudioStore((s) => s.setVolume)
  const toggleMuted = useUserAudioStore((s) => s.toggleMuted)
  const change = (volume: number): void => {
    if (audio.muted && volume > 0) toggleMuted(key)
    setVolume(key, volume)
  }
  return (
    <View style={styles.row}>
      <IconButton icon={audio.muted ? 'volume-mute' : 'volume-high'} label={audio.muted ? 'Ouvir transmissão' : 'Silenciar transmissão para você'} danger={audio.muted} onMedia={onMedia} onPress={() => toggleMuted(key)} />
      <View style={styles.slider}>
        <VolumeSlider label="Volume da transmissão (só para você)" value={audio.volume} max={USER_VOLUME_MAX} muted={audio.muted} onMedia={onMedia} onChange={change} />
      </View>
      <SoloAudioButton userId={userId} onMedia={onMedia} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  slider: { flex: 1 }
})
