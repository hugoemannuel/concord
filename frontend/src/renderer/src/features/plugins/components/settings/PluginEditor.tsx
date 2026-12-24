import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import Button from '../../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../../shared/ui/icons'
import type { Plugin } from '../../api/plugins'
import { useAction } from '../../hooks/useAction'
import type { PluginSourceCode } from '../../lib/ai/source'
import { savedMessage } from '../../lib/pluginStatus'
import { startPluginTest } from '../../lib/startPluginTest'
import { useMyPluginsStore } from '../../store/myPluginsStore'
import { editorDirty, usePluginEditorStore } from '../../store/pluginEditorStore'
import PluginPreview from '../PluginPreview'
import StatusBadge from '../StatusBadge'
import ConfirmModal from './ConfirmModal'
import CreateWithAi from './CreateWithAi'
import EditorFields from './EditorFields'
import SharePanel from './SharePanel'
import VersionsPanel from './VersionsPanel'

/** A ficha mais nova do plugin aberto (o time pode ter decidido com o editor aberto). */
function useEditedPlugin(): Plugin | null {
  const plugin = usePluginEditorStore((s) => s.plugin)
  const fresh = useMyPluginsStore((s) => s.plugins?.find((p) => p.id === plugin?.id))
  return fresh ?? plugin
}

function EditorBar({ plugin, dirty }: { plugin: Plugin | null; dirty: boolean }): React.JSX.Element {
  const { save, close } = usePluginEditorStore.getState()
  const [leaving, setLeaving] = useState(false)
  const { busy, run } = useAction()
  const locked = plugin?.status === 'removed'
  return (
    <div className="flex flex-wrap items-center gap-2 md:pr-16">
      <Button variant="ghost" size="sm" icon={ArrowLeftIcon} onClick={() => (dirty ? setLeaving(true) : close())}>
        Voltar
      </Button>
      {plugin && <StatusBadge plugin={plugin} />}
      <span className="ml-auto flex flex-wrap gap-2">
        {plugin && !locked && (
          <Button
            variant="ghost"
            disabled={dirty || busy}
            title={dirty ? 'Salve antes de testar' : undefined}
            onClick={() => run(() => startPluginTest(plugin))}
          >
            Testar num canal
          </Button>
        )}
        {!locked && (
          <Button
            loading={busy}
            disabled={!dirty}
            onClick={() => run(async () => void showToast.success(savedMessage(await save())))}
          >
            Salvar
          </Button>
        )}
      </span>
      {leaving && (
        <ConfirmModal
          title="Sair sem salvar?"
          text="O que você mudou neste plugin vai ser perdido."
          confirm="Sair sem salvar"
          onConfirm={async () => close()}
          onClose={() => setLeaving(false)}
        />
      )}
    </div>
  )
}

/** Recado do time, com destaque quando o plugin saiu do ar. */
function TeamNote({ plugin }: { plugin: Plugin | null }): React.JSX.Element | null {
  if (!plugin) return null
  const removed = plugin.status === 'removed'
  if (!removed && !plugin.review_note) return null
  return (
    <p className={`break-words rounded-lg px-3 py-2 text-ds-sm text-normal ${removed ? 'bg-danger/10' : 'bg-fg/5'}`}>
      {removed && 'O time da Salinha tirou este plugin do ar. '}
      {plugin.review_note && `Motivo: ${plugin.review_note}`}
    </p>
  )
}

/** O código e a ficha de um lado, a página funcionando do outro (em cima, na tela estreita). */
function Workbench({ draft, plugin }: { draft: PluginSourceCode; plugin: Plugin | null }): React.JSX.Element {
  const change = usePluginEditorStore((s) => s.change)
  const [asking, setAsking] = useState(false)
  const [request, setRequest] = useState('')
  const applyAnswer = (source: PluginSourceCode): void => {
    // A IA pode devolver o arquivo sem a ficha: fica o que já estava escrito.
    change({ ...source, name: source.name || draft.name, description: source.description || draft.description })
    setAsking(false)
    setRequest('')
    showToast.success('Código novo no editor. Confira a prévia antes de salvar.')
  }
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-5">
        {draft.html.trim() !== '' &&
          (asking ? (
            <CreateWithAi request={request} onRequest={setRequest} onSource={applyAnswer} current={draft.html} />
          ) : (
            <Button variant="secondary" className="self-start" onClick={() => setAsking(true)}>
              Mudar com IA
            </Button>
          ))}
        <EditorFields draft={draft} onChange={change} readOnly={plugin?.status === 'removed'} />
      </div>
      <div className="min-w-0 max-lg:order-first lg:sticky lg:top-6 lg:self-start">
        <PluginPreview source={draft} />
      </div>
    </div>
  )
}

export default function PluginEditor(): React.JSX.Element | null {
  const draft = usePluginEditorStore((s) => s.draft)
  const dirty = usePluginEditorStore(editorDirty)
  const plugin = useEditedPlugin()
  if (!draft) return null
  return (
    <div className="flex flex-col gap-6">
      <EditorBar plugin={plugin} dirty={dirty} />
      <TeamNote plugin={plugin} />
      <Workbench draft={draft} plugin={plugin} />
      {plugin && <SharePanel plugin={plugin} dirty={dirty} />}
      {plugin && <VersionsPanel plugin={plugin} dirty={dirty} />}
    </div>
  )
}
