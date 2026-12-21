import { useEffect, useState } from 'react'
import HotkeyKeys from '../../../shared/ui/HotkeyKeys'
import { useShortcutRecording } from '../hooks/useShortcutRecording'
import { captureBinding } from '../lib/captureBinding'
import { bindingLabels, type Binding } from '../lib/keybinds'
import { isMacPlatform } from '../lib/shortcuts'

/**
 * Campo de um atalho: clica e aperta a tecla ou o botão do mouse (Esc cancela;
 * clicar fora também). Esquerdo e direito do mouse não podem ser atalho.
 */
function BindingCaptureButton({
  binding,
  label,
  emptyLabel = 'Sem atalho',
  onCapture,
  onError
}: {
  binding: Binding | null
  /** Nome acessível do campo. */
  label: string
  /** O que mostrar sem atalho. */
  emptyLabel?: string
  onCapture: (binding: Binding) => void
  /** Aviso para mostrar perto do campo; null limpa. */
  onError: (message: string | null) => void
}): React.JSX.Element {
  const [recording, setRecording] = useState(false)
  useShortcutRecording(recording)

  useEffect(() => {
    if (!recording) return
    return captureBinding(window, isMacPlatform(), (result) => {
      setRecording(false)
      if (result.error) onError(result.error)
      if (result.binding) onCapture(result.binding)
    })
    // Só a gravação liga e desliga os ouvintes: as funções valem as do momento de gravar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording])

  return (
    <button
      type="button"
      data-binding-field
      aria-label={label}
      onClick={() => {
        onError(null)
        setRecording((r) => !r)
      }}
      className={`flex min-h-10 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 transition-colors focus-ring sm:min-w-[10rem] sm:flex-none ${
        recording
          ? 'border-brand bg-brand/15 text-ds-xs font-semibold text-strong'
          : 'border-subtle bg-fg/10 hover:bg-fg/15'
      }`}
    >
      {recording ? 'Aperte a tecla ou o botão…' : <BindingKeys binding={binding} emptyLabel={emptyLabel} />}
    </button>
  )
}

function BindingKeys({
  binding,
  emptyLabel
}: {
  binding: Binding | null
  emptyLabel: string
}): React.JSX.Element {
  if (!binding) return <span className="text-ds-xs text-faint">{emptyLabel}</span>
  return <HotkeyKeys labels={bindingLabels(binding, isMacPlatform())} className="justify-center" />
}

export default BindingCaptureButton
