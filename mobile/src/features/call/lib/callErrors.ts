import { ApiError } from '../../../shared/api/client'

const GENERIC = 'Não foi possível entrar na chamada. Tente de novo.'

const BY_STATUS: Record<number, string> = {
  423: 'Sala trancada. Peça para alguém abrir.',
  403: 'Você não tem permissão para entrar nesse canal de voz.',
  409: 'Essa pessoa já está em outra chamada.',
  429: 'Você já ligou várias vezes seguidas. Espere alguns minutos para ligar de novo.'
}

/** O motivo que o servidor manda no `code` vale mais que o status. */
const BY_CODE: Record<string, string> = {
  channel_full: 'Esse canal está cheio.',
  // O balão do canal de voz abre o chat dele, que mostra o aviso de idade.
  age_restricted: 'Este canal é para maiores de 18 anos. Abra o chat dele para confirmar sua idade.'
}

/** O texto de uma recusa com motivo conhecido (cheio, 18+), ou null: outro erro não impede de tentar. */
export function refusalMessage(err: unknown): string | null {
  return err instanceof ApiError ? (BY_CODE[err.code ?? ''] ?? null) : null
}

const GROUP_BY_STATUS: Record<number, string> = {
  403: 'Você não faz mais parte desse grupo.',
  404: 'Essa chamada já acabou.'
}

/** O mesmo para a chamada de um grupo. */
export function groupCallErrorMessage(err: unknown): string {
  return (err instanceof ApiError && GROUP_BY_STATUS[err.status]) || callErrorMessage(err)
}

const DM_BY_STATUS: Record<number, string> = {
  403: 'Não foi possível entrar nessa chamada. Tente ligar de novo.',
  404: 'Essa chamada já acabou.',
  409: 'Você já está em outra chamada. Saia dela e tente de novo.'
}

/** O mesmo para a chamada direta: aqui não há canal de voz nem permissão. */
export function dmCallErrorMessage(err: unknown): string {
  return (err instanceof ApiError && DM_BY_STATUS[err.status]) || callErrorMessage(err)
}

/** Texto para o aviso quando `POST /calls` (ou o token) falha. */
export function callErrorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return GENERIC
  return refusalMessage(err) ?? BY_STATUS[err.status] ?? GENERIC
}
