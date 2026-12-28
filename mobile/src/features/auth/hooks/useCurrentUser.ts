import { useEffect } from 'react'
import { AppState } from 'react-native'
import { onRealtimeReconnect, realtime } from '../../../shared/api/realtime'
import { getMe } from '../api/auth'
import { useAuthStore } from '../store/authStore'

let loading = false

/** Busca a própria conta. Falha de rede não derruba nada: a próxima conexão aberta tenta de novo. */
async function refreshMe(): Promise<void> {
  if (loading) return
  loading = true
  try {
    const user = await getMe()
    const { status, user: current, setUser } = useAuthStore.getState()
    // Saiu (ou trocou de conta) enquanto a resposta vinha: ela não é mais de quem está aqui.
    if (status === 'signedIn' && (!current || current.id === user.id)) setUser(user)
  } catch {
    // O servidor recusou: o cliente já encerra a sessão. Sem rede: o onRealtimeReconnect chama de novo.
  } finally {
    loading = false
  }
}

/**
 * A sessão restaurada do Keystore vem sem o usuário: busca /users/me ao abrir. Relê quando a conexão volta (o app
 * abriu sem internet, ou voltou do segundo plano): quem confirmou o e-mail no navegador deixa de ver o aviso. Em
 * chamada a conexão não fecha em segundo plano, então ali quem avisa é a volta do app.
 */
export function useCurrentUser(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const hasUser = useAuthStore((s) => s.user !== null)

  useEffect(() => {
    if (signedIn && !hasUser) void refreshMe()
  }, [signedIn, hasUser])

  useEffect(() => {
    if (!signedIn) return
    const offReconnect = onRealtimeReconnect(() => void refreshMe())
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active' && realtime.isConnected()) void refreshMe()
    })
    return () => {
      offReconnect()
      app.remove()
    }
  }, [signedIn])
}
