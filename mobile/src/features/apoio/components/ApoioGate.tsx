import { useApoioSync } from '../hooks/useApoioSync'
import { useApoioStore } from '../store/apoioStore'
import { ApoioSheet } from './ApoioSheet'

/** Carrega a campanha (a tela só existe logado) e mostra a janela quando aberta. */
export function ApoioGate() {
  const view = useApoioStore((s) => s.view)
  const open = useApoioStore((s) => s.open)
  useApoioSync()
  if (!open || !view) return null
  return <ApoioSheet view={view} />
}
