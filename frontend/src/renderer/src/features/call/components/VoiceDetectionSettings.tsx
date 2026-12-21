import { useVoiceAudioStore } from '../store/voiceAudioStore'
import { thresholdDb } from '../lib/voiceActivity'
import SensitivityMeter from './SensitivityMeter'
import Switch from '../../../shared/ui/Switch'

/** Detecção de voz: liga ou não o corte pela sensibilidade, e o ajuste dela com o medidor. */
function VoiceDetectionSettings(): React.JSX.Element {
  const detectionEnabled = useVoiceAudioStore((s) => s.detectionEnabled)
  const setDetectionEnabled = useVoiceAudioStore((s) => s.setDetectionEnabled)
  const sensitivity = useVoiceAudioStore((s) => s.sensitivity)
  const setSensitivity = useVoiceAudioStore((s) => s.setSensitivity)
  const threshold = thresholdDb(sensitivity)

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-ds-sm font-medium text-strong">Usar a sensibilidade</p>
          <p className="text-ds-xs text-muted">
            Envia sua voz só quando ela passa da sensibilidade. Desligado, o microfone fica sempre
            aberto.
          </p>
        </div>
        <Switch
          checked={detectionEnabled}
          onChange={setDetectionEnabled}
          label="Usar a sensibilidade"
        />
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center justify-between text-ds-sm font-medium text-muted">
          Sensibilidade
          <span className="text-strong">{Math.round(threshold)} dB</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={sensitivity}
          onChange={(e) => setSensitivity(Number(e.target.value))}
          className="w-full cursor-pointer accent-brand"
        />
        <span className="text-ds-xs text-muted">Mais à direita, capta vozes mais baixas.</span>
      </label>
      <SensitivityMeter thresholdDb={threshold} />
    </>
  )
}

export default VoiceDetectionSettings
