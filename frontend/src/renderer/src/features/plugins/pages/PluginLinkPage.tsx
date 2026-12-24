import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PuzzleIcon } from '../../../shared/ui/icons'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { fetchPlugin, type Plugin } from '../api/plugins'
import InstallPlugin from '../components/InstallPlugin'
import PluginHeading from '../components/PluginHeading'
import { pluginErrorText } from '../lib/pluginErrors'

interface LinkedPlugin {
  plugin: Plugin | null
  error: string | null
}

function useLinkedPlugin(pluginId: string): LinkedPlugin {
  const [plugin, setPlugin] = useState<Plugin | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    setPlugin(null)
    setError(null)
    fetchPlugin(pluginId).then(
      (p) => current && setPlugin(p),
      (err: unknown) => current && setError(pluginErrorText(err))
    )
    return () => {
      current = false
    }
  }, [pluginId])
  return { plugin, error }
}

/** O plugin do link: o que ele é, o que pede e onde instalar. */
export function PluginLinkView({ plugin, error }: LinkedPlugin): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <PuzzleIcon size={24} className="text-brand" />
        <h1 className="text-ds-md font-bold text-strong">Plugin</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex max-w-xl flex-col gap-6">
          {error && <p className="text-ds-sm text-muted">{error}</p>}
          {!error && !plugin && <PersonListSkeleton count={2} />}
          {plugin && (
            <>
              <PluginHeading plugin={plugin} />
              <InstallPlugin plugin={plugin} />
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default function PluginLinkPage(): React.JSX.Element {
  const { pluginId } = useParams()
  return <PluginLinkView {...useLinkedPlugin(pluginId ?? '')} />
}
