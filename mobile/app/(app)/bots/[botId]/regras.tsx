import { useLocalSearchParams, useRouter } from 'expo-router'
import { RulesScreen } from '../../../../src/features/botRules/components/RulesScreen'
import { useGoBack } from '../../../../src/shared/hooks/useGoBack'

// As regras de um bot meu (Configurações → Bots e API → o bot → Começar).
export default function BotRulesRoute() {
  const router = useRouter()
  const goBack = useGoBack('/configuracoes/bots')
  const { botId, servidor } = useLocalSearchParams<{ botId: string; servidor?: string }>()
  return (
    <RulesScreen
      key={botId}
      botId={botId}
      wanted={servidor ?? null}
      onBack={goBack}
      onAdd={(server) => router.push({ pathname: '/bots/[botId]/adicionar', params: { botId, servidor: server } })}
    />
  )
}
