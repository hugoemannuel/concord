import { useEffect, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { PersonListSkeleton } from '../../../../shared/ui/skeleton/layouts'
import type { Plugin } from '../../api/plugins'
import { usePluginsStore } from '../../store/pluginsStore'
import PluginHeading from '../PluginHeading'
import InstallPluginModal from './InstallPluginModal'

function ShowcaseCard({ plugin }: { plugin: Plugin }): React.JSX.Element {
  const [installing, setInstalling] = useState(false)
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-3">
      <PluginHeading plugin={plugin} />
      <Button size="sm" className="mt-auto self-start" onClick={() => setInstalling(true)}>
        Instalar num servidor
      </Button>
      {installing && <InstallPluginModal plugin={plugin} onClose={() => setInstalling(false)} />}
    </li>
  )
}

/** A vitrine: o que o time da Salinha conferiu e aprovou. */
export default function ShowcaseTab(): React.JSX.Element {
  const catalog = usePluginsStore((s) => s.catalog)
  const [failed, setFailed] = useState(false)
  const load = (): void => {
    setFailed(false)
    usePluginsStore.getState().loadCatalog().catch(() => setFailed(true))
  }
  useEffect(load, [])

  if (failed) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-muted">Não foi possível carregar a vitrine.</p>
        <Button variant="ghost" onClick={load}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (!catalog) return <PersonListSkeleton count={3} />
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-secondary">O time da Salinha conferiu cada um destes.</p>
      {catalog.length === 0 ? (
        <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
          Ainda não há plugins na vitrine. O seu pode ser o primeiro.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {catalog.map((p) => (
            <ShowcaseCard key={p.id} plugin={p} />
          ))}
        </ul>
      )}
    </div>
  )
}
