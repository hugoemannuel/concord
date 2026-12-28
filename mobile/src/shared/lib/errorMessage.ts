import { ApiError } from '../api/client'

/** Queda de rede, tempo esgotado e resposta sem texto vêm em inglês: ninguém deve ler isso. */
const isRaw = (err: Error): boolean => err instanceof TypeError || (err instanceof ApiError && (err.status === 0 || err.message === 'Request failed'))

/** Texto do erro para o aviso: a mensagem do próprio erro ou o padrão da tela. */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message && !isRaw(err) ? err.message : fallback
}
