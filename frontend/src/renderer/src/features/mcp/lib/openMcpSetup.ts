import { useOfficialPluginStore } from '../../plugins/store/officialPluginStore'
import { useSettingsStore } from '../../settings/store/settingsStore'

/** Abre Configurações → Plugins já com o passo a passo de ligar a IA à mostra. */
export function openMcpSetup(): void {
  useOfficialPluginStore.setState({ openId: 'mcp' })
  useSettingsStore.getState().openSettings('plugins')
}
