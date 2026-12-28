import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router'
import { ProposalsScreen } from '../../../src/features/proposals/components/ProposalsScreen'
import { tabFromParam } from '../../../src/features/proposals/lib/archive'

/** ?aba=arquivadas abre nas arquivadas; ?proposal=<id> (o link do desktop) abre direto a proposta. */
export default function ProposalsRoute() {
  const router = useRouter()
  const { aba, proposal } = useLocalSearchParams<{ aba?: string; proposal?: string }>()
  if (proposal) return <Redirect href={`/propostas/${proposal}` as Href} />
  return (
    <ProposalsScreen
      initialTab={tabFromParam(aba)}
      onBack={() => router.back()}
      onOpen={(id) => router.push(`/propostas/${id}` as Href)}
      onCreate={() => router.push('/propostas/nova')}
      onOpenChangelog={() => router.push('/novidades')}
    />
  )
}
