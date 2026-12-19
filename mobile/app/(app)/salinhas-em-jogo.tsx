import { useRouter } from 'expo-router'
import { SalinhasScreen } from '../../src/features/salinhasEmJogo/components/SalinhasScreen'

export default function SalinhasEmJogoRoute() {
  const router = useRouter()
  return <SalinhasScreen onBack={() => router.back()} onOpenMatch={(id) => router.push({ pathname: '/salinhas/[id]', params: { id } })} />
}
