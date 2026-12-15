import { useReportsSync } from '../hooks/useReportsSync'

/** Escuta alterações na fila de denúncias em tempo real enquanto logado. */
export function ReportsSync() {
  useReportsSync()
  return null
}
