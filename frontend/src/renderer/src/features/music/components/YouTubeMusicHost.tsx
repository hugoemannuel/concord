import { useCallMusic } from '../hooks/useCallMusic'
import { useMusicStore } from '../store/musicStore'
import { useYouTubeMusicStore } from '../store/youtubeMusicStore'
import YouTubeMusicCard from './YouTubeMusicCard'

/** Sempre montado: mostra o player oficial quando a música da minha call depende dele. */
function YouTubeMusicHost(): React.JSX.Element | null {
  useCallMusic()
  const state = useMusicStore((s) => s.state)
  const stoppedId = useYouTubeMusicStore((s) => s.stoppedId)
  const now = state?.now
  if (!now?.item.embed || now.item.id === stoppedId) return null
  return <YouTubeMusicCard key={now.item.id} now={now} channelId={state!.channel_id} />
}

export default YouTubeMusicHost
