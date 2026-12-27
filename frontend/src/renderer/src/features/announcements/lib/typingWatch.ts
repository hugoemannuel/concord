/** Quanto tempo sem tecla conta como "parou de digitar". */
export const QUIET_MS = 2000

const inField = (target: EventTarget | null): boolean => {
  const closest = (target as Partial<Element> | null)?.closest
  return Boolean(closest?.call(target, 'input, textarea, [contenteditable="true"]'))
}

/**
 * Avisa quando a pessoa começa e para de digitar num campo. Um aviso chega a
 * qualquer momento e o modal leva o foco: sem esperar, o Enter de quem está
 * escrevendo uma mensagem fecharia o aviso sem ler. Devolve a função que desliga.
 */
export function watchTyping(win: EventTarget, onChange: (typing: boolean) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const onKey = (e: Event): void => {
    if (!inField(e.target)) return
    onChange(true)
    clearTimeout(timer)
    timer = setTimeout(() => onChange(false), QUIET_MS)
  }
  // Em objeto: o removeEventListener do Node 22 ignora o `true` e não desliga nada.
  win.addEventListener('keydown', onKey, { capture: true })
  return () => {
    clearTimeout(timer)
    win.removeEventListener('keydown', onKey, { capture: true })
  }
}
