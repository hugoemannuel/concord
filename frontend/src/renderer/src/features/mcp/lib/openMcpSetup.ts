import { useSettingsStore } from '../../settings/store/settingsStore'

/** Abre Configurações → IA (MCP). */
export function openMcpSetup(): void {
  useSettingsStore.getState().openSettings('ia')
}
