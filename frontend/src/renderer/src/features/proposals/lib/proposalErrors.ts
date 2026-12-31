import { ApiError } from '../../../shared/api/client'
import { sendErrorMessage } from '../../chat/lib/attachments'
import { uploadFailure } from '../../chat/lib/draftUpload'
import { MAX_OPEN_PER_USER } from './proposals'

/** Texto do aviso quando o comentário não sai. */
export function commentError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'rate_limited') return 'Calma! Você está comentando rápido demais.'
    if (err.status === 400 && err.message === 'invalid reply') {
      return 'O comentário que você respondia não existe mais.'
    }
    if (err.status === 400) return sendErrorMessage(err.status, err.message)
  }
  return err instanceof Error && err.message ? err.message : 'Não foi possível comentar.'
}

/** O áudio não subiu, ou subiu e o comentário foi recusado: cada um com o seu aviso. */
export function voiceCommentError(err: unknown): string {
  return err instanceof ApiError && err.status !== 400 ? uploadFailure(err, 'media') : commentError(err)
}

/** Texto do aviso quando criar ou salvar a proposta falha. */
export function saveProposalError(err: unknown, editing: boolean): string {
  if (err instanceof ApiError) {
    if (err.code === 'too_many_open') {
      return `Você já tem ${MAX_OPEN_PER_USER} propostas em votação. Espere uma terminar para criar outra.`
    }
    if (err.status === 403) return 'Você não pode editar esta proposta.'
  }
  if (err instanceof Error && err.message) return err.message
  return editing ? 'Não foi possível salvar a proposta.' : 'Não foi possível criar a proposta.'
}

/** Texto do aviso quando uma imagem da proposta não sobe. */
export function proposalImageError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 413) return 'A imagem tem mais de 8 MB.'
    if (err.status === 415) return 'Tipo de imagem não suportado.'
  }
  return 'Não foi possível enviar a imagem.'
}
