// Contas da lista que só monta as linhas perto da tela (shared/ui/WindowedRows).
import { scrollParent } from './scrollParent'

/** Sem IntersectionObserver (testes) nada é adiado: tudo monta. */
export const canWatch = (): boolean => typeof IntersectionObserver !== 'undefined'

export function chunkRows<T>(rows: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size))
  return chunks
}

type Span = Pick<DOMRect, 'top' | 'bottom'>

/** O elemento está na área visível ou a até margin px dela? */
export function isNear(el: Span, view: Span, margin: number): boolean {
  return el.bottom >= view.top - margin && el.top <= view.bottom + margin
}

/** Altura de count linhas que ocupam step px cada uma, já com o vão. */
export function placeholderHeight(count: number, step: number, gap: number): number {
  return count > 0 ? count * step - gap : 0
}

/** Quanto cada linha montada ocupa, com o vão; null = nenhuma montada. */
export function rowStep(
  el: Pick<HTMLElement, 'offsetHeight' | 'childElementCount'>,
  gap: number
): number | null {
  return el.childElementCount > 0 ? (el.offsetHeight + gap) / el.childElementCount : null
}

/**
 * Avisa quando el chega perto da tela ou se afasta. A primeira resposta sai na
 * hora (no layout effect, antes de pintar): a lista não pisca vazia ao abrir.
 */
export function watchNear(el: Element, onChange: (near: boolean) => void, margin: number): () => void {
  const root = scrollParent(el)
  const view = root?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight }
  onChange(isNear(el.getBoundingClientRect(), view, margin))
  const observer = new IntersectionObserver(
    (entries) => onChange(entries[entries.length - 1].isIntersecting),
    { root, rootMargin: `${margin}px 0px` }
  )
  observer.observe(el)
  return () => observer.disconnect()
}
