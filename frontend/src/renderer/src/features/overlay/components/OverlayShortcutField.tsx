import { useEffect, useState } from 'react'
import HotkeyKeys from '../../../shared/ui/HotkeyKeys'
import { hotkeyLabel, hotkeyLabels } from '../../../shared/lib/hotkeys/hotkey'
import { acceleratorFromKey } from '../lib/overlayShortcut'
import {
  overlayRecordingStep,
  overlayShortcutHelp,
  overlayShortcutWarnings,
  type OverlayRecordingStep
} from '../lib/overlayShortcutField'
import { useOverlayPrefsStore } from '../store/overlayPrefsStore'
import { useShortcutRecording } from '../../settings/hooks/useShortcutRecording'

/** Atalho e se outro programa já tem ele. */
interface ShortcutStatus {
  accelerator: string
  taken: boolean
}

/** Outro programa já tem o atalho? O main tenta registrar ao abrir, a cada troca e ao segurar no jogo. */
function useShortcutTaken(shortcut: string): boolean {
  const overlay = window.api?.overlay
  const [status, setStatus] = useState<ShortcutStatus | null>(null)
  useEffect(() => {
    if (!overlay) return
    let alive = true
    void overlay.checkShortcut(shortcut).then((result) => {
      if (alive && result) setStatus(result)
    })
    const off = overlay.onShortcutStatus(setStatus)
    return () => {
      alive = false
      off()
    }
  }, [overlay, shortcut])
  return status?.accelerator === shortcut && status.taken
}

function FieldNotes({ lines }: { lines: string[] }): React.JSX.Element {
  return (
    <>
      {lines.map((line) => (
        <p key={line} className="text-ds-xs text-warning">
          {line}
        </p>
      ))}
    </>
  )
}

/**
 * "Atalho para mover o overlay": clica e aperta a tecla ou a combinação (Esc
 * cancela). Avisa se outro programa já tem o atalho (o main tenta registrar).
 */
function OverlayShortcutField({ disabled }: { disabled: boolean }): React.JSX.Element {
  const shortcut = useOverlayPrefsStore((s) => s.shortcut)
  const setShortcut = useOverlayPrefsStore((s) => s.setShortcut)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const taken = useShortcutTaken(shortcut)
  useShortcutRecording(recording)

  const toggle = (): void => {
    setError(null)
    setRecording((r) => !r)
  }

  const finish = (step: OverlayRecordingStep & { wait: false }): void => {
    setRecording(false)
    setError(step.error ?? null)
    if (step.shortcut) setShortcut(step.shortcut)
  }

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (!recording) return
    // Gravando: a tecla é o atalho, não navegação (Tab não muda o foco, Enter não clica).
    e.preventDefault()
    e.stopPropagation()
    const step = overlayRecordingStep(acceleratorFromKey(e), e.repeat)
    if (!step.wait) finish(step)
  }

  const label = hotkeyLabel(shortcut)
  return (
    <div className="mt-4 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-ds-sm font-semibold text-strong">Atalho para mover o overlay</span>
        <button
          type="button"
          disabled={disabled}
          aria-label={`Atalho para mover o overlay: ${label}. Clique e aperte a tecla nova.`}
          onClick={toggle}
          onKeyDown={onKeyDown}
          onBlur={() => setRecording(false)}
          className={`flex min-h-10 min-w-36 shrink-0 cursor-pointer select-none items-center justify-center rounded-lg border px-3 py-2 text-ds-xs font-semibold text-strong transition-colors focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${
            recording ? 'border-brand bg-brand/15' : 'border-subtle bg-fg/10 hover:bg-fg/15'
          }`}
        >
          {recording ? 'Aperte a tecla…' : <HotkeyKeys labels={hotkeyLabels(shortcut, false)} />}
        </button>
      </div>
      <span className="text-ds-xs text-muted">{overlayShortcutHelp(shortcut, recording)}</span>
      <FieldNotes lines={[...(error ? [error] : []), ...overlayShortcutWarnings(shortcut, taken)]} />
      <span className="text-ds-xs text-faint">
        Shift+Tab também abre o overlay da Steam e pode atrapalhar jogos que usam Shift (correr) +
        Tab (placar)
      </span>
    </div>
  )
}

export default OverlayShortcutField
