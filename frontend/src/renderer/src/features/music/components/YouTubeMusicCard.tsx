import type { NowPlaying } from '../api/music'
import { T17, T21, maestroIdentity } from '../lib/music'
import { playerVolume } from '../lib/youtubeSync'
import { loadYouTubeCardOffset, saveYouTubeCardOffset, youtubeCardSize } from '../lib/youtubeCard'
import { useMusicDucking } from '../hooks/useMusicDucking'
import { useYouTubePlayer } from '../hooks/useYouTubePlayer'
import { useYouTubeMusicStore } from '../store/youtubeMusicStore'
import { useCallStore } from '../../call/store/callStore'
import { outputVolume, useUserAudioStore } from '../../call/store/userAudioStore'
import { useVoiceAudioStore } from '../../call/store/voiceAudioStore'
import { useFloatingDrag } from '../../call/hooks/useFloatingDrag'
import CloseButton from '../../../shared/ui/CloseButton'

/** O volume da música para mim: o do Maestro, o de saída, o ensurdecer e o de quando alguém fala. */
function useMusicVolume(channelId: string): number {
  const deafened = useCallStore((s) => s.deafened)
  const maestro = useUserAudioStore((s) => outputVolume(s.get(maestroIdentity(channelId))))
  const output = useVoiceAudioStore((s) => s.outputVolume)
  return playerVolume({ deafened, maestro, output, gain: useMusicDucking(true) })
}

/**
 * A música que só o YouTube toca, no player oficial dele. As regras do YouTube
 * pedem o vídeo à vista, com pelo menos 200 px de altura e nada por cima: por isso
 * o cartão flutua inteiro, em qualquer tela, e o título fica fora do vídeo.
 */
function YouTubeMusicCard({ now, channelId }: { now: NowPlaying; channelId: string }): React.JSX.Element | null {
  const { ref: playerRef, src, blocked } = useYouTubePlayer(now.item.video_id, now.started_at, useMusicVolume(channelId))
  const stop = useYouTubeMusicStore((s) => s.stop)
  const { ref, shown, dragging, handlers } = useFloatingDrag({
    visible: true,
    size: youtubeCardSize(window.innerWidth),
    load: loadYouTubeCardOffset,
    save: saveYouTubeCardOffset
  })
  if (!src) return null

  return (
    <section
      ref={ref}
      aria-label={`${T17.title}: ${now.item.title}`}
      style={{ right: shown.right, bottom: shown.bottom }}
      className="fixed z-40 w-[min(22.5rem,calc(100vw-1rem))] overflow-hidden rounded-lg border border-subtle bg-floating shadow-xl"
    >
      <div className="flex items-center gap-2 pl-3 pr-1">
        <div
          {...handlers}
          title={T21.drag}
          className={`min-w-0 flex-1 touch-none select-none py-2 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        >
          <p className="truncate text-ds-sm font-semibold text-strong">{now.item.title}</p>
        </div>
        <CloseButton size="sm" label={T21.stop} onClick={() => stop(now.item.id)} />
      </div>
      <iframe
        ref={playerRef}
        src={src}
        title={now.item.title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="block aspect-video min-h-[200px] w-full border-0 bg-black"
      />
      {blocked && (
        <p role="status" className="px-3 py-2 text-ds-xs text-normal">
          {T21.blocked}
        </p>
      )}
    </section>
  )
}

export default YouTubeMusicCard
