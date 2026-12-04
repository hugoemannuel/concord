import { useLocalSearchParams, useRouter } from 'expo-router'
import { InviteScreen } from '../../../src/features/servers/components/invite/InviteScreen'
import { parseInviteInput } from '../../../src/features/servers/lib/inviteLink'
import { useSelectedServerStore } from '../../../src/features/servers/store/selectedServerStore'

// salinha://convite/<código> e o "Entrar" do cartão de convite no chat caem aqui.
export default function InviteRoute() {
  const router = useRouter()
  const { code } = useLocalSearchParams<{ code: string }>()
  const close = (): void => (router.canGoBack() ? router.back() : router.replace('/'))
  const open = (serverId: string): void => {
    useSelectedServerStore.getState().select(serverId)
    router.dismissTo('/')
  }
  return <InviteScreen code={parseInviteInput(code ?? '') ?? (code ?? '')} onOpen={open} onClose={close} />
}
