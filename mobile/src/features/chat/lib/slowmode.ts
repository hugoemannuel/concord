// Porte do desktop (chat/lib/slowmode): modo lento do canal. Cada membro manda uma mensagem a cada `slowmode_seconds`;
// quem tem Gerenciar mensagens ou Gerenciar canais fica isento. O servidor é quem barra; aqui só os textos e contas.
import { slowmodeLabel } from '../../servers/lib/channelNames'

const two = (n: number): string => String(n).padStart(2, '0')

/** Espera como relógio: "0:12", "1:05", "1:00:00". */
export function formatWait(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}

/** A regra do modo lento na sala, para mim. */
export interface SlowmodeRule {
  /** Intervalo do canal (0 = desligado). */
  seconds: number
  /** Gerenciar mensagens ou Gerenciar canais no canal. */
  exempt: boolean
}

export const NO_SLOWMODE: SlowmodeRule = { seconds: 0, exempt: true }

/** Texto da faixa acima do campo de mensagem (null = sem faixa) e se o envio está travado. */
export function slowmodeView({ seconds, exempt }: SlowmodeRule, remaining: number): { text: string | null; blocked: boolean } {
  if (seconds <= 0) return { text: null, blocked: false }
  if (exempt) return { text: 'Modo lento ativado (você está isento)', blocked: false }
  if (remaining > 0) return { text: `Modo lento: aguarde ${formatWait(remaining)}`, blocked: true }
  return { text: `Modo lento: 1 mensagem a cada ${slowmodeLabel(seconds)}`, blocked: false }
}

/** Segundos inteiros (para cima) até `until`, em ms desde a época. */
export function remainingSeconds(until: number, now: number): number {
  return Math.max(0, Math.ceil((until - now) / 1000))
}

/** Aviso quando o servidor recusa a mensagem pelo modo lento. */
export function slowmodeErrorText(retryAfter: number): string {
  return `Modo lento: aguarde ${retryAfter} s para mandar outra mensagem.`
}

/** "/tts ..." vira mensagem; os outros comandos (Maestro) não, e não contam. */
export const isNonMessageCommand = (text: string): boolean => text.startsWith('/') && !/^\/tts(\s|$)/i.test(text)

/** Depois de um envio que deu certo, a vez conta? Não sem modo lento, para quem é isento nem em comando. */
export function locksAfterSend({ seconds, exempt }: SlowmodeRule, text: string): boolean {
  return seconds > 0 && !exempt && !isNonMessageCommand(text.trim())
}
