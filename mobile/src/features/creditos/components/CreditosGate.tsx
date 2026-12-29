import { useEffect } from 'react'
import { startCreditos } from '../store/creditosLive'
import { PresenteRecebidoSheet } from './PresenteRecebidoSheet'

/** Com a sessão aberta: saldo e presentes em dia, e a janela "Você ganhou um presente!" em qualquer tela. */
export function CreditosGate() {
  useEffect(() => startCreditos(), [])
  return <PresenteRecebidoSheet />
}
