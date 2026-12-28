import { useEffect } from 'react'
import { findOpenPlugin } from '../lib/openPlugin'
import { useOpenPluginStore } from '../store/openPluginStore'
import { usePluginsStore } from '../store/pluginsStore'
import { PluginScreen } from './PluginScreen'

/** O plugin que a pessoa abriu no canal. Desinstalado, desligado ou tirado do ar com a tela aberta: ela fecha. */
export function OpenPluginScreen({ onBack }: { onBack: () => void }) {
  const open = useOpenPluginStore((s) => s.open)
  const plugin = usePluginsStore((s) => findOpenPlugin(open, s.byServer))
  const gone = !open || !plugin
  useEffect(() => {
    if (gone) onBack()
  }, [gone, onBack])
  if (!open || !plugin) return null
  // Outra versão ou outro endereço: página nova, com as permissões de agora.
  return <PluginScreen key={`${plugin.id} ${plugin.panel_url}`} plugin={plugin} place={open.place} onBack={onBack} />
}
