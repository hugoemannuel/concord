// Porte do desktop (chat/lib/composerDraft): o texto sai do campo na hora de enviar (o que for digitado durante o envio
// não se perde). Se o envio falhar, o texto que falhou também não se perde: volta sozinho se o campo continua vazio; se
// a pessoa já começou outra mensagem, o aviso oferece "Restaurar".

export type SendFailureAction = 'restore' | 'offer' | 'nothing'

/**
 * O que fazer depois de um envio que falhou. restore: devolve o texto ao campo; offer: mantém o texto novo e oferece
 * restaurar; nothing: não havia texto (os anexos continuam no campo).
 */
export function afterSendFailure(sentText: string, currentText: string): SendFailureAction {
  if (sentText.trim() === '') return 'nothing'
  return currentText.trim() === '' ? 'restore' : 'offer'
}

/** "Restaurar": o texto que falhou vem antes do que foi digitado depois. */
export function restoreFailedText(sentText: string, currentText: string): string {
  if (sentText.trim() === '') return currentText
  if (currentText.trim() === '') return sentText
  return `${sentText.trimEnd()} ${currentText.trimStart()}`
}
