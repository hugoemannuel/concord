import { useLocalSearchParams, useRouter } from 'expo-router'
import { useOpenProfile } from '../../src/features/profile/hooks/useOpenProfile'
import { RankingScreen } from '../../src/features/ranking/components/RankingScreen'
import { rankingTabFromParam } from '../../src/features/ranking/lib/serverRanking'

export default function RankingRoute() {
  const router = useRouter()
  const openProfile = useOpenProfile()
  const { aba } = useLocalSearchParams<{ aba?: string }>()
  return <RankingScreen onBack={() => router.back()} onOpenProfile={openProfile} initialTab={rankingTabFromParam(aba)} />
}
