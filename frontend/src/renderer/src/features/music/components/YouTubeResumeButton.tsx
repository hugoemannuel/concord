import Button from '../../../shared/ui/Button'
import type { MusicItem } from '../api/music'
import { T21 } from '../lib/music'
import { useYouTubeMusicStore } from '../store/youtubeMusicStore'

/** No painel do Maestro: volta a ouvir a música do YouTube que parei só para mim. */
function YouTubeResumeButton({ item }: { item: MusicItem }): React.JSX.Element | null {
  const stopped = useYouTubeMusicStore((s) => s.stoppedId === item.id)
  const resume = useYouTubeMusicStore((s) => s.resume)
  if (!item.embed || !stopped) return null
  return (
    <Button variant="secondary" size="sm" onClick={resume}>
      {T21.resume}
    </Button>
  )
}

export default YouTubeResumeButton
