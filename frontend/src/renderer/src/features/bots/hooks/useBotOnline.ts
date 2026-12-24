import { useEffect, useState } from 'react'
import { getProfile } from '../../profile/api/users'

const CHECK_MS = 4000

/**
 * O bot está conectado agora? Pergunta de tempos em tempos enquanto a tela está
 * aberta e à vista; o aviso de presença só chega a quem divide servidor com ele.
 */
export function useBotOnline(botId: string): boolean {
  const [online, setOnline] = useState(false)
  useEffect(() => {
    let stopped = false
    const check = async (): Promise<void> => {
      if (document.hidden) return
      const status = await getProfile(botId).then(
        (p) => p.status,
        () => null
      )
      // Falha de rede não apaga o que já se sabia.
      if (!stopped && status) setOnline(status !== 'offline')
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
