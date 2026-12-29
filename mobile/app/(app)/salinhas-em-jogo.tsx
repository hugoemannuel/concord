import { useRouter } from 'expo-router'
import { SalinhasScreen } from '../../src/features/salinhasEmJogo/components/SalinhasScreen'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function SalinhasEmJogoRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  return <SalinhasScreen onBack={goBack} onOpenMatch={(id) => router.push({ pathname: '/salinhas/[id]', params: { id } })} />
}
