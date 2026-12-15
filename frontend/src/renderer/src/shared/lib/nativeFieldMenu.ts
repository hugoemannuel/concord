// Em campo de escrever vale o menu nativo (do navegador, ou o do main no
// desktop): é nele que estão as sugestões do corretor. Os menus do app (linha
// da mensagem, área da lista de canais...) envolvem campos e, pelos portais,
// também os modais: aqui o evento para antes de chegar neles.

const NOT_WRITING = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit'
])

interface FieldLike {
  tagName?: string
  type?: string
  isContentEditable?: boolean
}

/** O alvo é um campo onde se escreve texto? */
export function isWritingField(target: EventTarget | null | undefined): boolean {
  const el = target as FieldLike | null | undefined
  if (!el) return false
  if (el.tagName === 'INPUT') return !NOT_WRITING.has(el.type ?? 'text')
  return el.tagName === 'TEXTAREA' || Boolean(el.isContentEditable)
}

type CaptureHost = {
  addEventListener: (
    type: 'contextmenu',
    listener: (e: Pick<Event, 'target' | 'stopPropagation'>) => void,
    capture: true
  ) => void
}

/** Na fase de captura da janela, antes do React: ninguém cancela o menu nativo. */
export function keepNativeFieldMenu(host: CaptureHost): void {
  host.addEventListener(
    'contextmenu',
    (e) => {
      if (isWritingField(e.target)) e.stopPropagation()
    },
    true
  )
}
