import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { fetchBotOnline } from '../lib/botOnline'

const CHECK_MS = 4000

/**
 * O bot está conectado agora? Pergunta de tempos em tempos enquanto a tela está
 * aberta e o app à vista; o aviso de presença só chega a quem divide servidor com ele.
 */
export function useBotOnline(botId: string): boolean {
  const [online, setOnline] = useState(false)
  useEffect(() => {
    let stopped = false
    const check = async (): Promise<void> => {
      if (AppState.currentState === 'background') return
      const now = await fetchBotOnline(botId)
      // Falha de rede não apaga o que já se sabia.
      if (!stopped) setOnline((before) => now ?? before)
    }
    void check()
    const timer = setInterval(() => void check(), CHECK_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [botId])
  return online
}
