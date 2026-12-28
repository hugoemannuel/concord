// Porte do desktop (frontend/src/renderer/src/features/proposals/lib/commentComposer.ts e commentKeys.ts).
// Textos do campo de comentário (CommentComposer) que mudam com o estado.

/** Rótulo do botão de enviar. */
export function commentButtonLabel(uploading: boolean, sending: boolean): string {
  if (uploading) return 'Enviando arquivos…'
  return sending ? 'Enviando…' : 'Comentar'
}

/** Dica do campo: fala com quem está sendo respondido. */
export function commentPlaceholder(replyingTo: { author_name: string } | null): string {
  return replyingTo ? `Responder a @${replyingTo.author_name}…` : 'Comente, ou use @ para marcar alguém'
}

/** Salvar fica desabilitado enquanto salva, ou se o texto ficou vazio (só anexo pode ficar sem texto). */
export function commentSaveDisabled(draft: string, hasAttachments: boolean, busy: boolean): boolean {
  return busy || (draft.trim().length === 0 && !hasAttachments)
}
