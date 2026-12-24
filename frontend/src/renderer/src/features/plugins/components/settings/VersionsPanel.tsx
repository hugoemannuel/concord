import { useEffect, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { fetchVersions, type PluginVersion } from '../../api/authoring'
import type { Plugin } from '../../api/plugins'
import { useAction } from '../../hooks/useAction'
import { orToast } from '../../lib/pluginErrors'
import { usePluginEditorStore } from '../../store/pluginEditorStore'
import ConfirmModal from './ConfirmModal'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

function versionMark(plugin: Plugin, version: number): string {
  if (version === plugin.review_version) return ' · esperando o time'
  return version === plugin.live_version ? ' · no ar' : ''
}

/** As versões guardadas. Abrir uma antiga e salvar a põe no ar de novo, como a mais nova. */
export default function VersionsPanel({ plugin, dirty }: { plugin: Plugin; dirty: boolean }): React.JSX.Element {
  const [versions, setVersions] = useState<PluginVersion[]>([])
  const [leaving, setLeaving] = useState<number | null>(null)
  const { busy, run } = useAction()
  const open = (version: number): Promise<void> => usePluginEditorStore.getState().openPlugin(plugin, version)

  useEffect(() => {
    let current = true
    void orToast(() => fetchVersions(plugin.id)).then((list) => {
      if (current && list) setVersions(list)
    })
    return () => {
      current = false
    }
  }, [plugin.id, plugin.version])

  return (
    <section className="flex flex-col gap-2 border-t border-subtle pt-6">
      <SectionHeader as="h2">Versões</SectionHeader>
      <p className="text-ds-xs text-muted">Guardamos as 10 últimas. Para voltar a uma, abra e salve.</p>
      <ul className="flex flex-col">
        {versions.map((v) => (
          <li key={v.version} className="flex min-h-12 items-center gap-3 border-b border-subtle last:border-b-0">
            <span className="min-w-0 flex-1">
              <span className="block text-ds-sm text-strong">
                Versão {v.version}
                <span className="text-muted">{versionMark(plugin, v.version)}</span>
              </span>
              <span className="block truncate text-ds-xs text-muted">
                {DATE.format(new Date(v.created_at))} · {v.name}
              </span>
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => (dirty ? setLeaving(v.version) : run(() => open(v.version)))}
            >
              Abrir
            </Button>
          </li>
        ))}
      </ul>
      {leaving !== null && (
        <ConfirmModal
          title={`Abrir a versão ${leaving}?`}
          text="O que você mudou e não salvou vai ser perdido."
          confirm="Abrir assim mesmo"
          onConfirm={() => open(leaving)}
          onClose={() => setLeaving(null)}
        />
      )}
    </section>
  )
}
