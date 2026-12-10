import { PictureInPictureIcon } from '../../../shared/ui/icons'
import { HOVER_REVEAL } from '../lib/hoverReveal'
import { pipButtonLabel } from '../lib/livePip'
import { livePipSupported, toggleLivePip } from '../lib/livePipBrowser'
import { useLivePipStore } from '../store/livePipStore'

/** Clique e arrasto aqui não abrem o foco nem arrastam a miniatura. */
const stop = (e: React.SyntheticEvent): void => e.stopPropagation()

export function PipToggle({
  active,
  onToggle
}: {
  active: boolean
  onToggle: () => void
}): React.JSX.Element {
  const label = pipButtonLabel(active)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      onDoubleClick={stop}
      onPointerDown={stop}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`on-media focus-ring absolute right-11 top-12 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md backdrop-blur-sm transition-colors ${HOVER_REVEAL} ${
        active
          ? 'bg-brand text-white'
          : 'bg-black/65 text-normal hover:bg-black/85 hover:text-white'
      }`}
    >
      <PictureInPictureIcon size={16} className="h-3.5 w-3.5" />
    </button>
  )
}

/** Botão no canto da live de outra pessoa: abre (ou fecha) a janela flutuante. */
export default function LivePipButton({ userId }: { userId: string }): React.JSX.Element | null {
  const active = useLivePipStore((s) => s.userId === userId)
  if (!livePipSupported()) return null
  return <PipToggle active={active} onToggle={() => void toggleLivePip(userId)} />
}
