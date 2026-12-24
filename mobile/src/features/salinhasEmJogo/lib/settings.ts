import type { SalinhasSettings } from '../api/salinhas'

export interface SettingsChange {
  enabled?: boolean
  /** "" volta ao padrão (null). */
  post_channel_id?: string
}

/** O estado esperado depois de salvar (para mostrar na hora, antes da resposta). */
export function applyChange(s: SalinhasSettings, change: SettingsChange): SalinhasSettings {
  return {
    enabled: change.enabled ?? s.enabled,
    post_channel_id: change.post_channel_id === undefined ? s.post_channel_id : change.post_channel_id || null
  }
}
