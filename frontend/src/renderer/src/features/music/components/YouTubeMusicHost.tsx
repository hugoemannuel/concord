import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useCallMusic } from '../hooks/useCallMusic'
import { useMusicStore } from '../store/musicStore'
import { useYouTubeMusicStore } from '../store/youtubeMusicStore'

const YouTubeMusicCard = lazy(() => import('./YouTubeMusicCard'))

/** Sempre montado: mostra o player oficial quando a música da minha call depende dele. */
function YouTubeMusicHost(): React.JSX.Element {
  useCallMusic()
  const state = useMusicStore((s) => s.state)
  const stoppedId = useYouTubeMusicStore((s) => s.stoppedId)
  const now = state?.now
  const show = Boolean(now?.item.embed && now.item.id !== stoppedId)
  return (
    <LazyMount when={show}>
      {now && state ? (
        <YouTubeMusicCard key={now.item.id} now={now} channelId={state.channel_id} />
      ) : null}
    </LazyMount>
  )
}

export default YouTubeMusicHost
