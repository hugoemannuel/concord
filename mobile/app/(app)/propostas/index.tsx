import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router'
import { ProposalsScreen } from '../../../src/features/proposals/components/ProposalsScreen'
import { tabFromParam } from '../../../src/features/proposals/lib/archive'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

/** ?aba=arquivadas abre nas arquivadas; ?proposal=<id> (o link do desktop) abre direto a proposta. */
export default function ProposalsRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { aba, proposal } = useLocalSearchParams<{ aba?: string; proposal?: string }>()
  if (proposal) return <Redirect href={`/propostas/${proposal}` as Href} />
  return (
    <ProposalsScreen
      initialTab={tabFromParam(aba)}
      onBack={goBack}
      onOpen={(id) => router.push(`/propostas/${id}` as Href)}
      onCreate={() => router.push('/propostas/nova')}
      onOpenChangelog={() => router.push('/novidades')}
    />
  )
}
