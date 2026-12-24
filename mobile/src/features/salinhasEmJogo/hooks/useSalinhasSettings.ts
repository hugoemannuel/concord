import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { fetchSettings, saveSettings, type SalinhasSettings } from '../api/salinhas'
import { errorText } from '../lib/errorText'
import { applyChange } from '../lib/settings'

export interface SalinhasSettingsState {
  /** null enquanto carrega. */
  settings: SalinhasSettings | null
  saving: boolean
  save: (change: { enabled?: boolean; post_channel_id?: string }) => void
}

/** A opção do servidor e o canal dos convites: salva na hora e volta atrás se falhar. */
export function useSalinhasSettings(serverId: string | undefined): SalinhasSettingsState {
  const [settings, setSettings] = useState<SalinhasSettings | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!serverId) return
    let alive = true
    fetchSettings(serverId)
      .then((v) => alive && setSettings(v))
      .catch((err) => console.error('[salinhas] opção:', err))
    return () => {
      alive = false
    }
  }, [serverId])

  const save: SalinhasSettingsState['save'] = (change) => {
    if (!serverId || !settings) return
    const before = settings
    setSettings(applyChange(settings, change))
    setSaving(true)
    saveSettings(serverId, change)
      .then(setSettings)
      .catch((err: unknown) => {
        setSettings(before)
        showToast(errorText(err, 'Não deu para salvar.'), 'error')
      })
      .finally(() => setSaving(false))
  }

  return { settings, saving, save }
}
