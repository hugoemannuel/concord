// Cópia do desktop (frontend/src/renderer/src/features/conduta/lib/conductText.ts): mantenha os dois iguais.
import type { ConductAction } from '../api/conduta'

/** "Banimento" ou "Expulsão". */
export function actionLabel(action: ConductAction): string {
  return action === 'ban' ? 'Banimento' : 'Expulsão'
}

/** Data do registro, como "14/12/2026". */
export function recordDate(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))
}

/** O aviso da lista de pedidos: quantos registros a pessoa tem. */
export function historyWarning(count: number): string {
  return count === 1 ? 'Tem 1 registro de má conduta.' : `Tem ${count} registros de má conduta.`
}

/** Os registros de banimento que este servidor fez da pessoa (para perguntar ao desbanir). */
export function banRecordsOf<T extends { user_id: string; action: ConductAction }>(
  records: T[] | null | undefined,
  userId: string
): T[] {
  return records?.filter((r) => r.user_id === userId && r.action === 'ban') ?? []
}

/** Quando há mais registros do que a análise mostra. */
export function historyLimitNote(count: number, shown: number): string | null {
  return count > shown ? `Mostrando os ${shown} mais recentes.` : null
}
