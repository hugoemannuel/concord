import { useRouter } from 'expo-router'
import { GameServersScreen } from '../../src/features/gameservers/components/GameServersScreen'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function GameServersRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  return <GameServersScreen onBack={goBack} />
}
