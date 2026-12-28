import { RefreshControl, type RefreshControlProps } from 'react-native'
import { colors } from '../theme/tokens'

/** O "puxar para atualizar" nas cores do app (use em `refreshControl` das listas). */
export function PullRefresh(props: RefreshControlProps) {
  return <RefreshControl {...props} colors={[colors.brand]} progressBackgroundColor={colors.bgFloating} tintColor={colors.brand} />
}
