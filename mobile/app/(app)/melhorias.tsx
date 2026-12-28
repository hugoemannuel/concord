import { useRouter } from 'expo-router'
import { ImprovementsHub } from '../../src/features/ranking/components/ImprovementsHub'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function ImprovementsRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  return (
    <ImprovementsHub
      onBack={goBack}
      onOpenProposals={() => router.push('/propostas')}
      onOpenRanking={() => router.push('/ranking')}
      onOpenChangelog={() => router.push('/novidades')}
      onOpenGameServers={() => router.push('/servidores-de-jogos')}
    />
  )
}
