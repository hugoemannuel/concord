import { useLocalSearchParams, useRouter } from 'expo-router'
import { ProposalFormScreen } from '../../../src/features/proposals/components/ProposalFormScreen'

/** Proposta nova; com `id`, a edição dela. */
export default function ProposalFormRoute() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id?: string }>()
  return <ProposalFormScreen proposalId={id} onClose={() => router.back()} />
}
