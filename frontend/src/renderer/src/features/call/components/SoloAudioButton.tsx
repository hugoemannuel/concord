import IconButton from '../../../shared/ui/IconButton'
import { HeadsetIcon } from '../../../shared/ui/icons'
import { useLiveSoloStore } from '../store/liveSoloStore'

/**
 * "Só esta": com várias lives, ouvir só a desta pessoa (as outras ficam mudas
 * para mim). O segundo clique volta a ouvir todas. Não deixa o clique chegar no
 * tile (que abriria o foco).
 */
export function SoloAudioButton({ userId }: { userId: string }): React.JSX.Element {
  const on = useLiveSoloStore((s) => s.soloId === userId)
  const toggle = useLiveSoloStore((s) => s.toggle)
  return (
    <IconButton
      icon={HeadsetIcon}
      label={on ? 'Voltar a ouvir todas' : 'Ouvir só esta live'}
      aria-pressed={on}
      size="sm"
      className={on ? '!bg-brand !text-white' : ''}
      onClick={(e) => {
        e.stopPropagation()
        toggle(userId)
      }}
    />
  )
}

/** Marcador sobre a live em "só esta" (sempre à vista: diz de onde vem o som). */
export function SoloAudioChip({ userId }: { userId: string }): React.JSX.Element | null {
  const on = useLiveSoloStore((s) => s.soloId === userId)
  if (!on) return null
  return (
    <span className="flex h-5 items-center gap-1 rounded-md bg-brand px-1.5 text-ds-xxs font-bold uppercase tracking-wide text-white">
      <HeadsetIcon size={12} />
      Só esta
    </span>
  )
}
