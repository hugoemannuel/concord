import { useLocalSearchParams, useRouter } from 'expo-router'
import { RulesScreen } from '../../../../src/features/botRules/components/RulesScreen'

// As regras de um bot meu (Configurações → Bots e API → o bot → Começar).
export default function BotRulesRoute() {
  const router = useRouter()
  const { botId, servidor } = useLocalSearchParams<{ botId: string; servidor?: string }>()
  return (
    <RulesScreen
      key={botId}
      botId={botId}
      wanted={servidor ?? null}
      onBack={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/bots/[botId]', params: { botId } }))}
      onAdd={(server) => router.push({ pathname: '/bots/[botId]/adicionar', params: { botId, servidor: server } })}
    />
  )
}
