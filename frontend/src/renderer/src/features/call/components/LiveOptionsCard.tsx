import Button from '../../../shared/ui/Button'
import { MonitorIcon, XIcon } from '../../../shared/ui/icons'
import { adaptStatusText } from '../lib/screenAdaptNotice'
import { DEFAULT_SCREEN_QUALITY } from '../lib/screenShareQuality'
import { useCallStore } from '../store/callStore'
import { useScreenAdaptStore } from '../store/screenAdaptStore'
import ScreenQualityControls from './ScreenQualityControls'

/** O que dá para fazer com a minha live no ar: trocar o que ela mostra, parar e a qualidade. */
export default function LiveOptionsCard({
  onSwitch,
  onStop
}: {
  onSwitch: () => void
  onStop: () => void
}): React.JSX.Element {
  const applied = useCallStore((s) => s.screenShareQuality ?? DEFAULT_SCREEN_QUALITY)
  const pending = useCallStore((s) => s.pendingScreenQuality)
  const update = useCallStore((s) => s.updateScreenQuality)
  return (
    <div
      role="dialog"
      aria-label="Opções da transmissão"
      aria-busy={pending !== null}
      className="max-h-[60dvh] w-64 overflow-y-auto overscroll-contain rounded-xl border border-subtle bg-floating p-3 shadow-2xl"
    >
      <div className="flex flex-col gap-2">
        <Button type="button" variant="secondary" icon={MonitorIcon} onClick={onSwitch}>
          Trocar tela ou janela
        </Button>
        <Button type="button" variant="danger" icon={XIcon} onClick={onStop}>
          Parar transmissão
        </Button>
      </div>
      <p className="mt-3 border-t border-subtle pt-3 text-ds-sm font-bold text-strong">
        Qualidade da transmissão
      </p>
      <ScreenQualityControls compact value={pending ?? applied} onChange={update} />
      <AdaptStatus />
      <p className="mt-2 text-ds-xs text-faint">
        {pending ? 'Aplicando…' : 'Não interrompe quem está assistindo.'}
      </p>
    </div>
  )
}

/** O controlador baixou a qualidade (ou está no limite): diz o que está saindo e por quê. */
function AdaptStatus(): React.JSX.Element | null {
  const text = useScreenAdaptStore((s) => adaptStatusText(s.view))
  if (!text) return null
  return (
    <p role="status" className="mt-2 text-ds-xs font-semibold text-warning">
      {text}
    </p>
  )
}
