import { useLocalSearchParams, useRouter } from 'expo-router'
import { AddBotScreen } from '../../../../src/features/bots/components/add/AddBotScreen'
import { inviteRouteProps } from '../../../../src/features/servers/lib/inviteRoute'

// salinha://bots/<id>/adicionar, o link tocado no chat e o "Adicionar ao servidor" do perfil caem aqui.
export default function AddBotRoute() {
  const router = useRouter()
  const { botId, servidor } = useLocalSearchParams<{ botId: string; servidor?: string }>()
  const { onOpen, onClose } = inviteRouteProps(undefined, router)
  return <AddBotScreen key={botId} botId={botId} wanted={servidor ?? null} onOpenServer={onOpen} onClose={onClose} />
}
