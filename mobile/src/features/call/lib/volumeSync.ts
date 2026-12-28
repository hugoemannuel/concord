import { useMusicGainStore } from '../../music/store/musicGainStore'
import { useOutputVolumeStore } from '../../voice/store/outputVolumeStore'
import { useLiveSoloStore } from '../store/liveSoloStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { useUserAudioStore } from '../store/userAudioStore'
import type { CallMedia } from './callMedia'
import { remoteVolumes } from './userVolume'

/** Manda para a mídia o volume que eu escolhi para cada pessoa e cada transmissão, e de novo quando algo muda. */
export function bindVolumes(media: Pick<CallMedia, 'setVolumes'>): () => void {
  const apply = (): void =>
    media.setVolumes(
      remoteVolumes({
        settings: useUserAudioStore.getState().settings,
        master: useOutputVolumeStore.getState().volume,
        music: useMusicGainStore.getState().gain,
        sharers: useScreenShareStore.getState().sharers,
        soloId: useLiveSoloStore.getState().soloId
      })
    )
  const offs = [
    useUserAudioStore.subscribe((now, before) => {
      if (now.settings !== before.settings) apply()
    }),
    useLiveSoloStore.subscribe(apply),
    useMusicGainStore.subscribe(apply),
    useOutputVolumeStore.subscribe(apply),
    useScreenShareStore.subscribe((now, before) => {
      if (now.watching !== before.watching) useLiveSoloStore.getState().prune(now.watching)
      // Uma transmissão nova com o "Ouvir só esta live" ligado já chega muda.
      if (now.sharers !== before.sharers && useLiveSoloStore.getState().soloId !== null) apply()
    })
  ]
  apply()
  return () => offs.forEach((off) => off())
}
