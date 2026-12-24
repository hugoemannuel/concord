import { useLocalSearchParams, useRouter } from 'expo-router'
import { MyBotScreen } from '../../../../src/features/bots/components/settings/MyBotScreen'

// A ficha de um bot meu (Configurações → Bots e API).
export default function MyBotRoute() {
  const router = useRouter()
  const { botId } = useLocalSearchParams<{ botId: string }>()
  return (
    <MyBotScreen
      key={botId}
      botId={botId}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/configuracoes/bots'))}
      onAdd={() => router.push({ pathname: '/bots/[botId]/adicionar', params: { botId } })}
    />
  )
}
