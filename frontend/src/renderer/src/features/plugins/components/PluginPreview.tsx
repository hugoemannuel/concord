import { useCallback, useRef, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { usePluginPreview } from '../hooks/usePluginPreview'
import type { PluginSourceCode } from '../lib/ai/source'
import { createPreviewHost } from '../lib/bridge/previewHost'
import type { PluginHost } from '../lib/bridge/methods'
import { DEFAULT_PANEL_SIZE, resizePanel, type PanelSize } from '../lib/panelSize'
import { hostedFrame } from '../lib/pluginFrame'
import type { PluginPermission } from '../lib/permissions'
import PluginFrame, { type EmitToPlugin } from './PluginFrame'

/** Quantas linhas do que o plugin faria ficam na tela. */
const KEPT_ACTIONS = 4

interface Action {
  id: number
  text: string
}

const sampleMessage = (): Record<string, unknown> => ({
  id: crypto.randomUUID(),
  texto: 'eu',
  criadaEm: new Date().toISOString(),
  autor: { id: 'previa-amiga', nome: 'Bia' }
})

function ActionLog({ actions }: { actions: Action[] }): React.JSX.Element | null {
  if (actions.length === 0) return null
  return (
    <ul aria-live="polite" className="flex flex-col gap-1">
      {actions.map((a) => (
        <li key={a.id} className="line-clamp-3 whitespace-pre-wrap break-words rounded-md bg-fg/5 px-3 py-2 text-ds-xs text-normal">
          {a.text}
        </li>
      ))}
    </ul>
  )
}

/** A página rodando de verdade no isolamento de sempre, com um canal de mentira em volta. */
function LivePreview({ path, permissions }: { path: string; permissions: PluginPermission[] }): React.JSX.Element {
  const [size, setSize] = useState<PanelSize>(DEFAULT_PANEL_SIZE)
  const [actions, setActions] = useState<Action[]>([])
  const emit = useRef<EmitToPlugin>(() => undefined)

  const createHost = useCallback((send: EmitToPlugin): PluginHost => {
    emit.current = send
    let id = 0
    return createPreviewHost({
      emit: send,
      resize: (asked) => setSize((s) => resizePanel(s, asked)),
      onAction: (text) => setActions((list) => [{ id: ++id, text }, ...list].slice(0, KEPT_ACTIONS))
    })
  }, [])

  return (
    <>
      <div style={size} className="mx-auto max-w-full overflow-hidden rounded-xl border border-normal">
        <PluginFrame
          title="Prévia do plugin"
          spec={hostedFrame(path, permissions)}
          permissions={permissions}
          createHost={createHost}
        />
      </div>
      {permissions.includes('mensagens.ler') && (
        <Button size="sm" variant="ghost" className="self-center" onClick={() => emit.current('mensagem', sampleMessage())}>
          Simular uma mensagem no canal
        </Button>
      )}
      <ActionLog actions={actions} />
    </>
  )
}

/** Prévia ao lado do código. Nada do que o plugin faz aqui sai para o servidor. */
export default function PluginPreview({
  source
}: {
  source: Pick<PluginSourceCode, 'html' | 'permissions'>
}): React.JSX.Element {
  const { path, error } = usePluginPreview(source)
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {error && (
        <p role="alert" className="text-ds-sm text-danger">
          {error}
        </p>
      )}
      {path ? (
        <LivePreview key={path} path={path} permissions={source.permissions} />
      ) : (
        <p className="flex min-h-48 items-center justify-center rounded-xl border border-dashed border-normal p-6 text-center text-ds-sm text-muted">
          {source.html.trim() ? 'Preparando a prévia…' : 'A prévia aparece aqui assim que houver código.'}
        </p>
      )}
    </div>
  )
}
