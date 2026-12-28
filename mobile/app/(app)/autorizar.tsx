import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo } from 'react'
import { AuthorizeScreen } from '../../src/features/oauth/components/AuthorizeScreen'
import { requestFromHref } from '../../src/features/oauth/lib/authorizeRequest'

// Um programa pede para usar a conta (docs/adr/0130). Chega por link, sempre por features/links.
export default function AuthorizeRoute() {
  const router = useRouter()
  const { pedido } = useLocalSearchParams<{ pedido?: string }>()
  const request = useMemo(() => requestFromHref(pedido), [pedido])
  return <AuthorizeScreen request={request} onHome={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
}
