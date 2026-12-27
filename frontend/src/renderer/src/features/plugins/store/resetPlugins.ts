import { useMyPluginsStore } from './myPluginsStore'
import { useOfficialPluginStore } from './officialPluginStore'
import { usePluginEditorStore } from './pluginEditorStore'
import { usePluginReviewStore } from './pluginReviewStore'
import { usePluginsStore } from './pluginsStore'
import { usePluginTestStore } from './pluginTestStore'

/** Saiu da conta: o rascunho, o teste e o que ela ligou não passam para a próxima. */
export function resetPlugins(): void {
  usePluginEditorStore.getState().close()
  usePluginTestStore.getState().stop()
  useOfficialPluginStore.setState({ openId: null })
  useMyPluginsStore.setState({ plugins: null, failed: false })
  usePluginsStore.setState({ byServer: {}, catalog: null })
  usePluginReviewStore.setState({ pending: null, reports: [], failed: false })
}
