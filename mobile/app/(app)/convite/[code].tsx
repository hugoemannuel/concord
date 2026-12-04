import { useLocalSearchParams, useRouter } from 'expo-router'
import { InviteScreen } from '../../../src/features/servers/components/invite/InviteScreen'
import { inviteRouteProps } from '../../../src/features/servers/lib/inviteRoute'

// salinha://convite/<código> e o "Entrar" do cartão de convite no chat caem aqui.
export default function InviteRoute() {
  const router = useRouter()
  const { code } = useLocalSearchParams<{ code: string }>()
  return <InviteScreen {...inviteRouteProps(code, router)} />
}
