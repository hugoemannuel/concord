import { useRouter } from 'expo-router'
import { GameServersScreen } from '../../src/features/gameservers/components/GameServersScreen'

export default function GameServersRoute() {
  const router = useRouter()
  return <GameServersScreen onBack={() => router.back()} />
}
