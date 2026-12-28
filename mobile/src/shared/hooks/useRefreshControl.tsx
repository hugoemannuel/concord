import { useState, type ReactElement } from 'react'
import { RefreshControl, type RefreshControlProps } from 'react-native'
import { colors } from '../theme/tokens'

/** "Puxar para atualizar" de uma lista: roda a ação e mostra o giro até ela terminar (com ou sem erro). */
export function useRefreshControl(action: () => Promise<unknown>): ReactElement<RefreshControlProps> {
  const [refreshing, setRefreshing] = useState(false)
  const run = (): void => {
    setRefreshing(true)
    const done = (): void => setRefreshing(false)
    action().then(done, done)
  }
  return <RefreshControl refreshing={refreshing} onRefresh={run} colors={[colors.textStrong]} progressBackgroundColor={colors.bgFloating} tintColor={colors.textMuted} />
}
