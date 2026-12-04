// Cópia do desktop (frontend/src/renderer/src/features/disappearing/lib/chooseDisappearing.ts): mantenha os dois iguais.
/** Texto do erro para o aviso: a mensagem do próprio erro ou o padrão. */
const errorMessage = (err: unknown, fallback: string): string => (err instanceof Error ? err.message : fallback)
import type { DisappearingSeconds } from './disappearing'

/** Salva o prazo escolhido no menu; repetir o atual não faz nada, falha vai para `onError`. */
export async function chooseDisappearing(
  deps: {
    set: (id: string, seconds: DisappearingSeconds | null) => Promise<void>
    onError: (message: string) => void
  },
  conversationId: string,
  current: DisappearingSeconds | null,
  seconds: DisappearingSeconds | null
): Promise<void> {
  if (seconds === current) return
  try {
    await deps.set(conversationId, seconds)
  } catch (err) {
    deps.onError(errorMessage(err, 'Sem conexão com o servidor'))
  }
}
