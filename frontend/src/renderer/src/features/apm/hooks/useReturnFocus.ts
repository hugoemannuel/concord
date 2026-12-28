import { useEffect, useRef } from 'react'

/**
 * Fechou o detalhe: o foco volta para a linha dele (ver ItemButton). Quem abriu
 * o detalhe direto (um aviso, um link) ainda não tem a lista: espera ela chegar.
 */
export function useReturnFocus(item: string, listReady: boolean): void {
  const last = useRef('')
  useEffect(() => {
    if (item) {
      last.current = item
      return
    }
    if (!listReady || !last.current) return
    const row = `[data-apm-item="${CSS.escape(last.current)}"]`
    last.current = ''
    // Quem já foi para outro lugar enquanto a lista chegava fica onde está.
    if (document.activeElement === document.body) document.querySelector<HTMLElement>(row)?.focus()
  }, [item, listReady])
}
