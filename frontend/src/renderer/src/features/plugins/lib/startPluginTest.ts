import { showToast } from '../../../shared/store/toastStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import type { Plugin } from '../api/plugins'
import { usePluginTestStore } from '../store/pluginTestStore'

/** Fecha as configurações e abre o plugin, só para o autor, no canal em que ele estiver. */
export async function startPluginTest(plugin: Plugin): Promise<void> {
  await usePluginTestStore.getState().start(plugin)
  useSettingsStore.getState().close()
  showToast.info('Teste ligado, só para você. O plugin abre no canal de texto em que você estiver.')
}
