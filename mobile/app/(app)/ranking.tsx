import { useLocalSearchParams, useRouter } from 'expo-router'
import { useOpenProfile } from '../../src/features/profile/hooks/useOpenProfile'
import { RankingScreen } from '../../src/features/ranking/components/RankingScreen'
import { rankingTabFromParam } from '../../src/features/ranking/lib/serverRanking'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function RankingRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const openProfile = useOpenProfile()
  const { aba } = useLocalSearchParams<{ aba?: string }>()
  return <RankingScreen onBack={goBack} onOpenProfile={openProfile} initialTab={rankingTabFromParam(aba)} />
}
