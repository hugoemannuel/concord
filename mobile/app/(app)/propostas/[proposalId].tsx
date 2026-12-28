import { useLocalSearchParams, useRouter } from 'expo-router'
import { ProposalDetailScreen } from '../../../src/features/proposals/components/ProposalDetailScreen'

export default function ProposalRoute() {
  const router = useRouter()
  const { proposalId } = useLocalSearchParams<{ proposalId: string }>()
  return (
    <ProposalDetailScreen
      proposalId={proposalId ?? ''}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/propostas'))}
      onEdit={() => router.push({ pathname: '/propostas/nova', params: { id: proposalId } })}
    />
  )
}
