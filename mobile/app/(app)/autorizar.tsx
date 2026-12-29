import { useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { AuthorizeScreen } from '../../src/features/oauth/components/AuthorizeScreen'
import { requestFromHref } from '../../src/features/oauth/lib/authorizeRequest'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

// Um programa pede para usar a conta (docs/adr/0130). Chega por link, sempre por features/links.
export default function AuthorizeRoute() {
  const goBack = useGoBack()
  const { pedido } = useLocalSearchParams<{ pedido?: string }>()
  const request = useMemo(() => requestFromHref(pedido), [pedido])
  return <AuthorizeScreen request={request} onHome={goBack} />
}
