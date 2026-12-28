import { useEffect, useRef } from 'react'

/** Fechou o detalhe: o foco volta para a linha que o abriu (ver ItemButton). */
export function useReturnFocus(item: string): void {
  const last = useRef('')
  useEffect(() => {
    if (!item && last.current) {
      document.querySelector<HTMLElement>(`[data-apm-item="${CSS.escape(last.current)}"]`)?.focus()
    }
    last.current = item
  }, [item])
}
