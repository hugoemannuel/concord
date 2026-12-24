import { useEffect, useState } from 'react'
import { fetchVersion, type PluginVersion } from '../../api/authoring'
import type { Plugin } from '../../api/plugins'
import { createPreviewHost } from '../../lib/bridge/previewHost'
import { pluginErrorText } from '../../lib/pluginErrors'
import { pluginFrame } from '../../lib/pluginFrame'
import PermissionList from '../PermissionList'
import PluginFrame from '../PluginFrame'
import PluginPreview from '../PluginPreview'

/** A página do autor (url), no mesmo isolamento do painel e sem nenhuma permissão. */
function ExternalPage({ plugin }: { plugin: Plugin }): React.JSX.Element {
  return (
    <div className="mx-auto h-[30rem] w-full max-w-[22.5rem] overflow-hidden rounded-xl border border-normal">
      <PluginFrame
        title={plugin.name}
        spec={pluginFrame(plugin)}
        permissions={[]}
        createHost={(emit) => createPreviewHost({ emit, onAction: () => undefined, resize: () => undefined })}
      />
    </div>
  )
}

function HostedPage({ plugin, version }: { plugin: Plugin; version: number }): React.JSX.Element {
  const [source, setSource] = useState<(PluginVersion & { html: string }) | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let current = true
    fetchVersion(plugin.id, version).then(
      (v) => current && setSource(v),
      (err: unknown) => current && setError(pluginErrorText(err))
    )
    return () => {
      current = false
    }
  }, [plugin.id, version])

  if (error) return <p className="text-ds-sm text-danger">{error}</p>
  if (!source) return <p className="text-ds-sm text-muted">Abrindo a versão {version}…</p>
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <p className="break-words text-ds-sm text-strong">
          {source.name}: <span className="text-secondary">{source.description}</span>
        </p>
        <p className="text-ds-xs text-muted">Esta versão pede:</p>
        <PermissionList permissions={source.permissions} />
        <textarea
          readOnly
          value={source.html}
          rows={16}
          wrap="off"
          spellCheck={false}
          aria-label={`Código da versão ${version}`}
          className="glass-input resize-y overflow-auto font-mono text-ds-xs!"
        />
      </div>
      <PluginPreview source={source} />
    </div>
  )
}

/** O que o time olha antes de decidir: a página funcionando, isolada, e o código. */
export default function ReviewCode({ plugin, version }: { plugin: Plugin; version: number }): React.JSX.Element {
  return plugin.source === 'url' ? <ExternalPage plugin={plugin} /> : <HostedPage plugin={plugin} version={version} />
}
