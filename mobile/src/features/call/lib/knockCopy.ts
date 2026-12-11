/** Textos da sala trancada no app (os do desktop, num lugar só para aprovar). */
export const KNOCK_COPY = {
  locked: 'Sala trancada.',
  ask: 'Pedir para entrar',
  waiting: 'Pedido enviado. Esperando alguém abrir…',
  cancel: 'Cancelar pedido',
  dismiss: 'Fechar aviso',
  askFailed: 'Não foi possível pedir para entrar. Tente de novo.',
  callGone: 'A chamada acabou.',
  wantsIn: (name: string): string => `${name} quer entrar`,
  accept: 'Aceitar',
  decline: 'Recusar'
} as const

/** Por que o pedido não deu (call:knock_declined). */
export function declinedText(reason: string): string {
  if (reason === 'expired') return 'Ninguém respondeu ao seu pedido.'
  if (reason === 'ended') return KNOCK_COPY.callGone
  return 'Seu pedido para entrar foi recusado.'
}
