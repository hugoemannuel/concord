import { useState, type ReactElement } from 'react'
import { RefreshControl, type RefreshControlProps } from 'react-native'
import { showToast } from '../store/toastStore'
import { colors } from '../theme/tokens'

/**
 * Puxar para atualizar, com as cores do app: `refreshControl={usePullToRefresh(reload)}` num ScrollView ou numa lista. O
 * que já está na tela continua nela; se `reload` rejeitar, sai um aviso.
 */
export function usePullToRefresh(reload: () => Promise<unknown>): ReactElement<RefreshControlProps> {
  const [refreshing, setRefreshing] = useState(false)
  const refresh = async (): Promise<void> => {
    setRefreshing(true)
    try {
      await reload()
    } catch {
      showToast('Não foi possível atualizar. Tente de novo.', 'error')
    } finally {
      setRefreshing(false)
    }
  }
  return <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[colors.brand]} tintColor={colors.brand} progressBackgroundColor={colors.bgFloating} />
}
