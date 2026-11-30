import { useEffect, useState } from 'react'
import { Toggle } from '../Toggle'
import Button from '../../../../shared/ui/Button'
import IconButton from '../../../../shared/ui/IconButton'
import { UndoIcon, XIcon } from '../../../../shared/ui/icons'
import HotkeyKeys from '../../../../shared/ui/HotkeyKeys'
import { captureHotkey } from '../../../../shared/lib/hotkeys/captureHotkey'
import { bindingFromMouseButton, bindingLabels } from '../../lib/keybinds'
import { effectiveBindings, globalStatusWarning } from '../../lib/keybindPrefs'
import { recordingStep } from '../../lib/keybindRecording'
import {
  SHORTCUTS,
  SHORTCUT_GROUP_LABELS,
  findConflict,
  isMacPlatform,
  type ShortcutDef,
  type ShortcutGroup
} from '../../lib/shortcuts'
import { useKeybindStore } from '../../store/keybindStore'
import SectionHeader from '../../../../shared/ui/SectionHeader'

const GROUP_ORDER: ShortcutGroup[] = ['navigation', 'voice', 'chat']
function Keys({ binding }: { binding: string | null }): React.JSX.Element {
  if (!binding) return <span className="text-ds-xs text-faint">Sem atalho</span>
  return <HotkeyKeys labels={bindingLabels(binding, isMacPlatform())} className="justify-center" />
}

/**
 * Campo de um atalho: clica e aperta a tecla ou o botão do mouse (Esc cancela;
 * clicar fora também). Esquerdo e direito do mouse não podem ser atalho.
 */
function BindingField({
  def,
  onError
}: {
  def: ShortcutDef
  onError: (message: string | null) => void
}): React.JSX.Element {
  const overrides = useKeybindStore((s) => s.overrides)
  const setBinding = useKeybindStore((s) => s.setBinding)
  const setRecording = useKeybindStore((s) => s.setRecording)
  const [recording, setLocalRecording] = useState(false)
  const bindings = effectiveBindings(overrides)

  useEffect(() => {
    if (!recording) return
    setRecording(true)

    const finish = (binding: string | null | undefined): void => {
      setLocalRecording(false)
      if (binding === undefined) return
      const conflict = binding ? findConflict(def.id, binding, bindings) : null
      if (conflict) onError(`Esse atalho já é de "${conflict.label}". Tire-o de lá primeiro.`)
      else setBinding(def.id, binding)
    }

    const isMac = isMacPlatform()
    const onKeyDown = (e: KeyboardEvent): void => {
      // Gravando, a tecla é o atalho: nada chega ao resto do app (nem o Esc das configurações).
      e.preventDefault()
      e.stopPropagation()
      const step = recordingStep(captureHotkey(e, isMac), e.repeat)
      if (step.wait) return
      if (step.error) onError(step.error)
      finish(step.binding)
    }

    const onMouseDown = (e: MouseEvent): void => {
      const binding = bindingFromMouseButton(e.button)
      if (!binding) {
        // Botão esquerdo ou direito: cancela (o clique segue normalmente). Em cima do
        // próprio campo quem cancela é o onClick dele.
        if (!(e.target instanceof Element && e.target.closest('[data-binding-field]'))) {
          finish(undefined)
        }
        return
      }
      e.preventDefault()
      e.stopPropagation()
      // O voltar/avançar do mouse navegaria ao soltar: engole o fim do clique.
      const swallow = (ev: Event): void => ev.preventDefault()
      window.addEventListener('mouseup', swallow, { capture: true, once: true })
      window.addEventListener('auxclick', swallow, { capture: true, once: true })
      finish(binding)
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('mousedown', onMouseDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('mousedown', onMouseDown, true)
      setRecording(false)
    }
    // bindings muda a cada mudança; a gravação só precisa da versão do momento de gravar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording, def.id])

  return (
    <button
      type="button"
      data-binding-field
      aria-label={`Atalho de "${def.label}". Clique e aperte a tecla ou o botão do mouse.`}
      onClick={() => {
        onError(null)
        setLocalRecording((r) => !r)
      }}
      className={`flex min-h-10 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 transition-colors focus-ring sm:min-w-[10rem] sm:flex-none ${
        recording
          ? 'border-brand bg-brand/15 text-ds-xs font-semibold text-strong'
          : 'border-subtle bg-fg/10 hover:bg-fg/15'
      }`}
    >
      {recording ? 'Aperte a tecla ou o botão…' : <Keys binding={bindings[def.id]} />}
    </button>
  )
}

function GlobalWarning({ message }: { message: string | null }): React.JSX.Element | null {
  if (!message) return null
  return <p className="mt-2 text-ds-xs text-warning">{message}</p>
}

function Row({
  def,
  onError
}: {
  def: ShortcutDef
  onError: (message: string | null) => void
}): React.JSX.Element {
  const overrides = useKeybindStore((s) => s.overrides)
  const global = useKeybindStore((s) => s.global)
  const globalStatus = useKeybindStore((s) => s.globalStatus)
  const setBinding = useKeybindStore((s) => s.setBinding)
  const resetBinding = useKeybindStore((s) => s.resetBinding)
  const setGlobal = useKeybindStore((s) => s.setGlobal)
  const bindings = effectiveBindings(overrides)
  const changed = def.id in overrides
  const canGlobal = Boolean(def.canBeGlobal && window.api?.keybinds)

  return (
    <li className="flex flex-col gap-2">
      {/* Estreito: o nome em cima e o campo embaixo, na largura toda (atalho comprido quebra a linha). */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <span className="min-w-0 text-ds-md text-normal">{def.label}</span>
        <div className="flex min-w-0 items-center gap-1.5 sm:shrink-0">
          <BindingField def={def} onError={onError} />
          <IconButton
            icon={XIcon}
            size="sm"
            title="Tirar o atalho"
            label={`Tirar o atalho de "${def.label}"`}
            disabled={!bindings[def.id]}
            onClick={() => {
              onError(null)
              setBinding(def.id, null)
            }}
          />
          <IconButton
            icon={UndoIcon}
            size="sm"
            title="Voltar ao padrão"
            label={`Voltar ao padrão: "${def.label}"`}
            disabled={!changed}
            onClick={() => {
              onError(null)
              resetBinding(def.id)
            }}
          />
        </div>
      </div>
      {canGlobal && (
        <div className="rounded-lg bg-input px-3 py-2">
          <Toggle
            title="Funcionar com o app em segundo plano"
            description="Vale mesmo com a Salinha minimizada ou em outro programa (ex.: jogando)."
            checked={Boolean(global[def.id])}
            onChange={() => setGlobal(def.id, !global[def.id])}
          />
          <GlobalWarning
            message={global[def.id] && bindings[def.id] ? globalStatusWarning(globalStatus[def.id]) : null}
          />
        </div>
      )}
    </li>
  )
}

/** Configurações → Atalhos: tecla ou botão do mouse para cada ação. */
export function KeybindsSection(): React.JSX.Element {
  const overrides = useKeybindStore((s) => s.overrides)
  const global = useKeybindStore((s) => s.global)
  const resetAll = useKeybindStore((s) => s.resetAll)
  const [error, setError] = useState<string | null>(null)
  const customized = Object.keys(overrides).length > 0 || Object.keys(global).length > 0

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-subtle bg-fg/5 p-4">
        <p className="text-ds-md font-medium text-strong">Atalhos</p>
        <p className="mt-1 text-ds-sm text-muted">
          Clique em um atalho e aperte a nova tecla (sozinha ou com Ctrl, Alt e Shift) ou um botão
          do mouse (meio ou laterais). Esc cancela.
        </p>
        <p className="mt-1 text-ds-sm text-muted">
          Num campo de texto, atalhos de tecla que escreve (letras, números, Espaço, Delete…) sem
          Ctrl ou Alt não disparam.
        </p>
        {error && <p className="mt-2 text-ds-xs text-warning">{error}</p>}
      </div>

      {GROUP_ORDER.map((group) => (
        <section key={group} className="rounded-xl border border-subtle bg-fg/5 p-4">
          <SectionHeader className="mb-3">
            {SHORTCUT_GROUP_LABELS[group]}
          </SectionHeader>
          <ul className="flex flex-col gap-3">
            {SHORTCUTS.filter((d) => d.group === group).map((def) => (
              <Row key={def.id} def={def} onError={setError} />
            ))}
          </ul>
        </section>
      ))}

      <div>
        <Button
          variant="ghost"
          disabled={!customized}
          onClick={() => {
            setError(null)
            resetAll()
          }}
        >
          Restaurar padrões
        </Button>
      </div>
    </div>
  )
}
