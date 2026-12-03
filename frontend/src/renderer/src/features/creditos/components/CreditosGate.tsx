import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCreditosEvents } from '../hooks/useCreditosEvents'
import { useCreditosStore } from '../store/creditosStore'

/**
 * Carrega o saldo depois do login e liga os avisos do WS (creditos:saldo e
 * creditos:recarga). Não desenha nada: a seção e a janela moram nas
 * Configurações.
 */
function CreditosGate(): null {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  useCreditosEvents(logged)

  useEffect(() => {
    if (logged) void useCreditosStore.getState().load()
    else useCreditosStore.getState().reset()
  }, [logged])

  return null
}

export default CreditosGate
