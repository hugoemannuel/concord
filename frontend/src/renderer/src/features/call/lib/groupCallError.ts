import { ApiError } from '../../../shared/api/client'

const BY_STATUS: Record<number, string> = {
  403: 'Você não faz mais parte desse grupo.',
  404: 'Essa chamada já acabou.'
}

/** O erro do servidor ao entrar na chamada do grupo, com o texto que a pessoa lê. */
export function groupCallError(err: unknown): unknown {
  const text = err instanceof ApiError ? BY_STATUS[err.status] : undefined
  return text ? new Error(text) : err
}
