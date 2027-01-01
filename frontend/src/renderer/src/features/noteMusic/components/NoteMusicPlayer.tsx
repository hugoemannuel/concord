import { useEffect } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import IconButton from '../../../shared/ui/IconButton'
import { PauseIcon, PlayIcon } from '../../../shared/ui/icons'
import { clock, noteMusicSrc, type NoteMusic } from '../lib/noteMusic'
import { useNoteMusicPlayer } from '../store/noteMusicPlayerStore'

/**
 * A música da nota: tocar e o nome dela. Só toca no clique, e para quando este
 * botão sai da tela (o perfil fechou ou a música mudou).
 */
export default function NoteMusicPlayer({ music }: { music: NoteMusic }): React.JSX.Element | null {
  const src = noteMusicSrc(music.url, API_BASE_URL)
  const playing = useNoteMusicPlayer((s) => s.playing === music.url)
  useEffect(() => () => useNoteMusicPlayer.getState().stop(music.url), [music.url])
  if (!src) return null

  const toggle = (): void =>
    useNoteMusicPlayer.getState().toggle(music.url, { src, startMs: 0, lengthMs: music.duration_ms })
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <IconButton
        icon={playing ? PauseIcon : PlayIcon}
        label={playing ? `Parar ${music.title}` : `Tocar ${music.title}`}
        size="xs"
        variant="filled"
        onClick={toggle}
      />
      <span className="min-w-0 truncate text-ds-xs text-normal" title={music.title}>
        {music.title}
      </span>
      <span className="shrink-0 text-ds-xs tabular-nums text-muted">{clock(music.duration_ms)}</span>
    </div>
  )
}
