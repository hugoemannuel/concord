import { useEffect, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { PlusIcon } from '../../../../shared/ui/icons'
import { PersonListSkeleton } from '../../../../shared/ui/skeleton/layouts'
import type { Plugin } from '../../api/plugins'
import { useAction } from '../../hooks/useAction'
import { startPluginTest } from '../../lib/startPluginTest'
import { useMyPluginsStore } from '../../store/myPluginsStore'
import { usePluginEditorStore } from '../../store/pluginEditorStore'
import PluginHeading from '../PluginHeading'
import StatusBadge from '../StatusBadge'
import CreatePlugin from './CreatePlugin'
import InstallPluginModal from './InstallPluginModal'

/** Editar, testar e instalar: só nos guardados na Salinha que não foram tirados do ar. */
function RowActions({ plugin, onInstall }: { plugin: Plugin; onInstall: () => void }): React.JSX.Element | null {
  const { busy, run } = useAction()
  if (plugin.source !== 'hosted') return null
  const removed = plugin.status === 'removed'
  return (
    <div className="flex flex-wrap gap-2 sm:justify-end">
      <Button
        size="sm"
        variant="secondary"
        disabled={busy}
        onClick={() => run(() => usePluginEditorStore.getState().openPlugin(plugin))}
      >
        {removed ? 'Ver' : 'Editar'}
      </Button>
      {!removed && (
        <>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => startPluginTest(plugin))}>
            Testar num canal
          </Button>
          <Button size="sm" variant="ghost" onClick={onInstall}>
            Instalar
          </Button>
        </>
      )}
    </div>
  )
}

function MyPluginRow({ plugin }: { plugin: Plugin }): React.JSX.Element {
  const [installing, setInstalling] = useState(false)
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-3">
      <PluginHeading plugin={plugin}>
        <StatusBadge plugin={plugin} />
      </PluginHeading>
      {plugin.review_note && (
        <p className="break-words rounded-md bg-fg/5 px-3 py-2 text-ds-xs text-normal">
          Recado do time: {plugin.review_note}
        </p>
      )}
      <RowActions plugin={plugin} onInstall={() => setInstalling(true)} />
      {installing && <InstallPluginModal plugin={plugin} onClose={() => setInstalling(false)} />}
    </li>
  )
}

function MyPluginsList(): React.JSX.Element {
  const plugins = useMyPluginsStore((s) => s.plugins)
  const failed = useMyPluginsStore((s) => s.failed)
  if (failed) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-muted">Não foi possível carregar os seus plugins.</p>
        <Button variant="ghost" onClick={() => void useMyPluginsStore.getState().load()}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (!plugins) return <PersonListSkeleton count={2} />
  return (
    <ul className="flex flex-col gap-2">
      {plugins.map((p) => (
        <MyPluginRow key={p.id} plugin={p} />
      ))}
    </ul>
  )
}

/** Meus plugins: a lista e o caminho para criar. Sem nenhum, já abre o criar. */
export default function MyPluginsTab(): React.JSX.Element {
  const empty = useMyPluginsStore((s) => s.plugins?.length === 0)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    void useMyPluginsStore.getState().load()
  }, [])

  if (creating || empty) return <CreatePlugin onCancel={empty ? undefined : () => setCreating(false)} />
  return (
    <div className="flex flex-col gap-4">
      <Button icon={PlusIcon} className="self-start" onClick={() => setCreating(true)}>
        Criar plugin
      </Button>
      <MyPluginsList />
    </div>
  )
}
