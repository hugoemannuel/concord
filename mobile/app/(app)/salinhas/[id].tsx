import { useLocalSearchParams, useRouter } from 'expo-router'
import { MatchScreen } from '../../../src/features/salinhasEmJogo/components/MatchScreen'

// Mesmo caminho do link da DM do Salinha Bot (/salinhas/<id>).
export default function MatchRoute() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  return <MatchScreen id={id ?? ''} onBack={() => router.back()} />
}
