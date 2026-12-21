import { usePushToTalkStore } from '../store/pushToTalkStore'
import type { InputMode } from '../lib/pushToTalk'
import PushToTalkSettings from './PushToTalkSettings'
import VoiceDetectionSettings from './VoiceDetectionSettings'

const MODES: { id: InputMode; label: string; description: string }[] = [
  {
    id: 'voice',
    label: 'Detecção de voz',
    description: 'O microfone abre quando você fala.'
  },
  {
    id: 'push',
    label: 'Apertar para falar',
    description: 'O microfone só abre enquanto você segura uma tecla.'
  }
]

/** Modo de entrada: como o microfone abre na chamada, e os ajustes do modo escolhido. */
function VoiceInputMode(): React.JSX.Element {
  const mode = usePushToTalkStore((s) => s.mode)
  const setMode = usePushToTalkStore((s) => s.setMode)
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-ds-sm font-medium text-strong">Modo de entrada</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {MODES.map(({ id, label, description }) => (
            <label
              key={id}
              className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors focus-within:ring-2 focus-within:ring-brand ${
                mode === id ? 'border-brand bg-brand/10' : 'border-subtle bg-fg/5 hover:bg-fg/10'
              }`}
            >
              <input
                type="radio"
                name="voice-input-mode"
                value={id}
                checked={mode === id}
                onChange={() => setMode(id)}
                className="size-4 shrink-0 cursor-pointer accent-brand"
              />
              <span className="min-w-0">
                <span className="block text-ds-sm font-medium text-strong">{label}</span>
                <span className="block text-ds-xs text-muted">{description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {mode === 'push' ? <PushToTalkSettings /> : <VoiceDetectionSettings />}
    </>
  )
}

export default VoiceInputMode
