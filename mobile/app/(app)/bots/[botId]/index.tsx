import { useLocalSearchParams, useRouter } from 'expo-router'
import { MyBotScreen } from '../../../../src/features/bots/components/settings/MyBotScreen'
import { useGoBack } from '../../../../src/shared/hooks/useGoBack'

// A ficha de um bot meu (Configurações → Bots e API).
export default function MyBotRoute() {
  const router = useRouter()
  const goBack = useGoBack('/configuracoes/bots')
  const { botId } = useLocalSearchParams<{ botId: string }>()
  return (
    <MyBotScreen
      key={botId}
      botId={botId}
      onBack={goBack}
      onAdd={(servidor) => router.push({ pathname: '/bots/[botId]/adicionar', params: servidor ? { botId, servidor } : { botId } })}
      onRules={(servidor) => router.push({ pathname: '/bots/[botId]/regras', params: servidor ? { botId, servidor } : { botId } })}
    />
  )
}
