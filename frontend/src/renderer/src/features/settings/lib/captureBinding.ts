import { captureHotkey } from '../../../shared/lib/hotkeys/captureHotkey'
import { recordingStep } from './keybindRecording'
import { bindingFromMouseButton, type Binding } from './keybinds'

interface CaptureTarget {
  addEventListener: Window['addEventListener']
  removeEventListener: Window['removeEventListener']
}

/** Esta parte da tela é o próprio campo (o clique nela já cancela pelo onClick). */
function isBindingField(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-binding-field]') !== null
}

/**
 * Escuta a próxima tecla ou botão do mouse. `onDone` recebe o atalho, um aviso
 * (tecla que não serve) ou nada (Esc, ou clique com o esquerdo ou o direito).
 */
export function captureBinding(
  target: CaptureTarget,
  isMac: boolean,
  onDone: (result: { binding?: Binding; error?: string }) => void
): () => void {
  const onKeyDown = (e: KeyboardEvent): void => {
    // Gravando, a tecla é o atalho: nada chega ao resto do app (nem o Esc das configurações).
    e.preventDefault()
    e.stopPropagation()
    const step = recordingStep(captureHotkey(e, isMac), e.repeat)
    if (!step.wait) onDone({ binding: step.binding, error: step.error })
  }

  const onMouseDown = (e: MouseEvent): void => {
    const binding = bindingFromMouseButton(e.button)
    if (!binding) {
      // Botão esquerdo ou direito: cancela (o clique segue normalmente). Em cima do
      // próprio campo quem cancela é o onClick dele.
      if (!isBindingField(e.target)) onDone({})
      return
    }
    e.preventDefault()
    e.stopPropagation()
    // O voltar/avançar do mouse navegaria ao soltar: engole o fim do clique.
    const swallow = (ev: Event): void => ev.preventDefault()
    target.addEventListener('mouseup', swallow, { capture: true, once: true })
    target.addEventListener('auxclick', swallow, { capture: true, once: true })
    onDone({ binding })
  }

  target.addEventListener('keydown', onKeyDown, true)
  target.addEventListener('mousedown', onMouseDown, true)
  return () => {
    target.removeEventListener('keydown', onKeyDown, true)
    target.removeEventListener('mousedown', onMouseDown, true)
  }
}
