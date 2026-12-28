import { ActivityIndicator } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'

/** Enquanto os ajustes do fórum não chegam, ou quando a busca falhou. */
export function ForumSettingsWait({ loaded, onRetry }: { loaded: boolean; onRetry: () => void }) {
  if (!loaded) return <ActivityIndicator accessibilityLabel="Carregando ajustes do fórum" color={colors.textMuted} />
  return <LoadFailed text="Não foi possível abrir os ajustes do fórum." onRetry={onRetry} />
}
