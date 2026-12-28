import { useRouter } from 'expo-router'
import { ChangelogScreen } from '../../src/features/changelog/components/ChangelogScreen'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function ChangelogRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  return <ChangelogScreen onBack={goBack} />
}
