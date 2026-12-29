import { useLocalSearchParams } from 'expo-router'
import { ProposalFormScreen } from '../../../src/features/proposals/components/ProposalFormScreen'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

/** Proposta nova; com `id`, a edição dela. */
export default function ProposalFormRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  return <ProposalFormScreen proposalId={id} onClose={useGoBack('/propostas')} />
}
