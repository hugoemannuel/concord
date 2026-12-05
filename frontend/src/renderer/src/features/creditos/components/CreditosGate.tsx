import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCreditosEvents } from '../hooks/useCreditosEvents'
import { useCreditosStore } from '../store/creditosStore'
import { reloadGiftsOnReconnect } from '../store/presentesReconnect'
import { usePresentesStore } from '../store/presentesStore'
import PresenteRecebidoModal from './PresenteRecebidoModal'

/**
 * Depois do login, carrega o saldo e os presentes recebidos ainda não
 * vistos (de novo quando o WS volta de uma queda) e liga os avisos do WS
 * (creditos:saldo, creditos:recarga e creditos:presente). Desenha só a
 * janela "Você ganhou um presente!", em qualquer tela; a seção e as outras
 * janelas moram nas Configurações.
 */
function CreditosGate(): React.JSX.Element | null {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  useCreditosEvents(logged)

  useEffect(() => {
    if (logged) {
      void useCreditosStore.getState().load()
      void usePresentesStore.getState().load()
      return
    }
    useCreditosStore.getState().reset()
    usePresentesStore.getState().reset()
  }, [logged])

  useEffect(() => (logged ? reloadGiftsOnReconnect() : undefined), [logged])

  return logged ? <PresenteRecebidoModal /> : null
}

export default CreditosGate
