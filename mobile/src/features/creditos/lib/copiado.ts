// Cópia do desktop (frontend/src/renderer/src/features/creditos/lib/copiado.ts): mantenha os dois iguais.
/** Tempo do "Copiado" no botão antes de voltar ao rótulo. */
export const COPIED_MS = 2000

export interface CopiedFlash {
  /** Copia `text`; se deu certo, marca o botão `key` por COPIED_MS. */
  copy(key: string, text: string): Promise<void>
  /** Para o tempo pendente (desmontou). */
  dispose(): void
}

/**
 * O "Copiado" dos botões de copiar: só marca quando a cópia deu certo; o
 * último botão copiado fica marcado pelo tempo inteiro e depois volta (null).
 */
export function copiedFlash(
  onChange: (key: string | null) => void,
  copy: (text: string) => Promise<boolean>,
  ms = COPIED_MS
): CopiedFlash {
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    async copy(key, text) {
      if (!(await copy(text))) return
      clearTimeout(timer)
      onChange(key)
      timer = setTimeout(() => onChange(null), ms)
    },
    dispose: () => clearTimeout(timer)
  }
}
