import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { GROW_ALL_EVENT, GROW_MARKER } from '../lib/gridNav'
import { observeOnce } from '../lib/observeOnce'

/** Quantos itens montam de cada vez. */
export const GROW_PAGE = 48

/**
 * Lista ou grade grande que monta aos poucos: a primeira página na hora e as
 * outras quando o fim do que já montou chega perto da área visível. O marcador
 * do fim ocupa o lugar estimado do resto, para a barra de rolagem não pular.
 * Cada item montado pode baixar uma imagem: assim só baixa o que se rola.
 */
export default function GrowingItems<T extends { id: string }>({
  items,
  heightOf,
  as: Marker = 'div',
  children
}: {
  items: T[]
  /** Altura estimada, em px, de `count` itens que ainda não montaram. */
  heightOf: (count: number) => number
  /** Elemento do marcador: `li` dentro de uma lista. */
  as?: 'div' | 'li'
  children: (item: T) => ReactNode
}): React.JSX.Element {
  const marker = useRef<HTMLElement | null>(null)
  const [shown, setShown] = useState(GROW_PAGE)
  const rest = items.length - shown

  useEffect(() => {
    const el = marker.current
    if (rest <= 0 || !el) return undefined
    // As setas do teclado pedem o resto na hora (ExpressionPicker): a célula tem de existir já.
    const growAll = (): void => flushSync(() => setShown(Infinity))
    el.addEventListener(GROW_ALL_EVENT, growAll)
    const stop = observeOnce(el, () => setShown((n) => n + GROW_PAGE))
    return () => {
      stop()
      el.removeEventListener(GROW_ALL_EVENT, growAll)
    }
  }, [rest])

  return (
    <>
      {items.slice(0, shown).map((item) => (
        <Fragment key={item.id}>{children(item)}</Fragment>
      ))}
      {rest > 0 && (
        <Marker
          key={shown}
          ref={(el: HTMLElement | null) => {
            marker.current = el
          }}
          aria-hidden="true"
          {...{ [GROW_MARKER]: '' }}
          className="col-span-full"
          style={{ height: heightOf(rest) }}
        />
      )}
    </>
  )
}
