// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/store/resetPlugins.ts): sem o editor nem o teste num canal, que ficam no computador; a fila do time se limpa sozinha (pluginReviewStore).
import { useMyPluginsStore } from './myPluginsStore'
import { useOpenPluginStore } from './openPluginStore'
import { usePluginsStore } from './pluginsStore'

/** Saiu da conta: o que estava aberto e o que ela ligou não passam para a próxima. */
export function resetPlugins(): void {
  useOpenPluginStore.getState().close()
  useMyPluginsStore.setState({ plugins: null, failed: false })
  usePluginsStore.setState({ byServer: {}, catalog: null })
}
