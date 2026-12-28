import { useRouter } from 'expo-router'
import { SettingsHome } from '../../../src/features/settings/components/SettingsHome'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

export default function SettingsRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  return <SettingsHome onBack={goBack} onOpenSection={(id) => router.push(`/configuracoes/${id}`)} />
}
