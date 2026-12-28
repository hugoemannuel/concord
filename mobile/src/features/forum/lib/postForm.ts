import type { ForumSettings } from '../api/forum'
import { needsTag } from './forumTags'

export const MAX_POST_TAGS = 5

export interface PostDraft {
  title: string
  content: string
  tagIds: string[]
  /** Anexos já enviados. */
  attachments: number
  uploading: boolean
  /** Um anexo não subiu e continua no rascunho. */
  failed: boolean
}

/** O que falta para publicar (null = pode). As mesmas regras do servidor. */
export function postProblem({ title, content, tagIds, attachments, uploading, failed }: PostDraft, settings: ForumSettings | null): string | null {
  if (!title.trim()) return 'Dê um título ao post.'
  if (uploading) return 'Espere os anexos terminarem de subir.'
  if (failed) return 'Tire o anexo que não subiu.'
  if (!content.trim() && attachments === 0) return 'Escreva a mensagem ou anexe um arquivo.'
  if (needsTag(settings) && tagIds.length === 0) return 'Escolha pelo menos uma etiqueta.'
  return null
}

/** Marca ou desmarca a etiqueta; no limite, as novas não entram. */
export function toggleTag(tagIds: string[], id: string): string[] {
  if (tagIds.includes(id)) return tagIds.filter((t) => t !== id)
  return tagIds.length < MAX_POST_TAGS ? [...tagIds, id] : tagIds
}
