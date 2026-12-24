import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useSettingsStore } from '../../settings/store/settingsStore'

/** Com mudanças por salvar, sair da tela é travado, e a tentativa vira um aviso. */
export function useUnsavedGuard(dirty: boolean): void {
  const blockedAt = useSettingsStore((s) => s.blockedAt)
  const [seen] = useState(blockedAt)
  useEffect(() => {
    useSettingsStore.getState().setDirty(dirty)
    return () => useSettingsStore.getState().setDirty(false)
  }, [dirty])
  useEffect(() => {
    if (blockedAt !== seen) showToast.error('Salve ou redefina as mudanças antes de sair.')
  }, [blockedAt, seen])
}
