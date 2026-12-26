import { useScreenEngine } from '../hooks/useScreenEngine'
import { CHROMIUM_PROFILE, sourceLimit } from '../lib/screenProfile'
import { qualityFor, type ScreenShareQuality } from '../lib/screenShareQuality'
import CaptureBorderSetting from './CaptureBorderSetting'
import ScreenSimulcastToggle from './ScreenSimulcastToggle'

const SLOW_TITLE = 'Sem uma placa de vídeo compatível, esta resolução vai só até 30 FPS.'

export default function ScreenQualityControls({
  value,
  onChange,
  compact = false
}: {
  value: ScreenShareQuality
  onChange: (value: ScreenShareQuality) => void
  /** Painel da chamada: uma coluna, legenda só para leitor de tela e sem nota. */
  compact?: boolean
}): React.JSX.Element {
  // Na chamada (compact) a live está no ar; no seletor, vale o motor da próxima.
  const profile = useScreenEngine(compact)
  const chosen = qualityFor(value, profile)
  const slow = (frameRate: number): boolean =>
    frameRate === 60 && !profile.fast.includes(chosen.resolution)
  const choose = (next: Partial<ScreenShareQuality>): void =>
    onChange(qualityFor({ ...value, ...next }, profile))
  // Dividem a linha por igual: pouco respiro nos lados para quatro caberem no celular.
  const buttonClass = (selected: boolean): string =>
    `focus-ring-inset flex-1 cursor-pointer font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      compact ? 'px-1 py-1.5 text-ds-xs' : 'px-1 py-2 text-ds-sm'
    } ${selected ? 'bg-brand text-white focus-visible:outline-white' : 'bg-fg/5 text-secondary hover:bg-fg/10'}`
  const labelClass = compact
    ? 'mb-1.5 text-ds-xs font-semibold text-muted'
    : 'mb-2 text-ds-xs font-semibold text-muted'
  return (
    <fieldset className={compact ? 'mt-3' : 'mt-5 rounded-lg border border-subtle p-4'}>
      <legend className={compact ? 'sr-only' : 'px-1 text-ds-xs font-bold uppercase text-muted'}>
        Qualidade da transmissão
      </legend>
      <div className={compact ? 'flex flex-col gap-3' : 'grid gap-4 sm:grid-cols-2'}>
        <div role="group" aria-label="Resolução">
          <p className={labelClass}>Resolução</p>
          <div className="flex overflow-hidden rounded-md">
            {profile.resolutions.map((resolution) => (
              <button
                key={resolution}
                type="button"
                aria-pressed={chosen.resolution === resolution}
                className={buttonClass(chosen.resolution === resolution)}
                onClick={() => choose({ resolution })}
              >
                {resolution === 'source' ? 'Fonte' : resolution}
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Taxa de quadros">
          <p className={labelClass}>Taxa de quadros</p>
          <div className="flex overflow-hidden rounded-md">
            {([30, 60] as const).map((frameRate) => (
              <button
                key={frameRate}
                type="button"
                aria-pressed={chosen.frameRate === frameRate}
                disabled={slow(frameRate)}
                title={slow(frameRate) ? SLOW_TITLE : undefined}
                className={buttonClass(chosen.frameRate === frameRate)}
                onClick={() => choose({ frameRate })}
              >
                {frameRate} FPS
              </button>
            ))}
          </div>
        </div>
      </div>
      <ScreenSimulcastToggle compact={compact} />
      {/* Só existe na captura do Chromium. */}
      {profile === CHROMIUM_PROFILE && <CaptureBorderSetting compact={compact} />}
      {!compact && (
        <p className="mt-3 text-ds-xs text-faint">
          Fonte mantém a resolução original, até {sourceLimit(profile)}. Se a conexão ou o PC não
          derem conta, a qualidade baixa sozinha, sem passar de 720p 30, e volta quando puder.
        </p>
      )}
    </fieldset>
  )
}
