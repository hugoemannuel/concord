import { useLocalSearchParams, useRouter } from 'expo-router'
import { ProposalDetailScreen } from '../../../src/features/proposals/components/ProposalDetailScreen'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

export default function ProposalRoute() {
  const router = useRouter()
  const goBack = useGoBack('/propostas')
  const { proposalId } = useLocalSearchParams<{ proposalId: string }>()
  return (
    <ProposalDetailScreen
      proposalId={proposalId ?? ''}
      onBack={goBack}
      onEdit={() => router.push({ pathname: '/propostas/nova', params: { id: proposalId } })}
    />
  )
}
