import { useLocalSearchParams, useRouter } from 'expo-router'
import { EffectsFocusProvider } from '../../../src/features/profile/components/EffectsFocus'
import { SettingsSectionScreen } from '../../../src/features/settings/components/SettingsSectionScreen'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

export default function SettingsSectionRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { secao, servidor } = useLocalSearchParams<{ secao: string; servidor?: string }>()
  return (
    <EffectsFocusProvider>
      <SettingsSectionScreen id={secao} serverId={servidor} onBack={goBack} />
    </EffectsFocusProvider>
  )
}
