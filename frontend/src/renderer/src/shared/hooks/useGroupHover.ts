import { useEffect, useState, type RefObject } from 'react'

type Linked<T> = { parentElement: T | null; classList: Pick<DOMTokenList, 'contains'> }

/** O ancestral "group" mais de fora (o que vale no group-hover do CSS), ou null. */
export function outermostGroup<T extends Linked<T>>(el: T | null): T | null {
  let found: T | null = null
  for (let at = el; at; at = at.parentElement) if (at.classList.contains('group')) found = at
  return found
}

/**
 * O mouse ou o foco está na linha (classe "group") em volta do elemento? É o group-hover do
 * CSS para o que nem deve existir na página fora dele. Só escuta com watch.
 */
export function useGroupHover(ref: RefObject<HTMLElement | null>, watch: boolean): boolean {
  const [hover, setHover] = useState(false)
  useEffect(() => {
    const group = watch ? outermostGroup<HTMLElement>(ref.current) : null
    if (!group) return
    const on = (): void => setHover(true)
    const off = (): void => setHover(false)
    group.addEventListener('mouseenter', on)
    group.addEventListener('mouseleave', off)
    group.addEventListener('focusin', on)
    group.addEventListener('focusout', off)
    return () => {
      group.removeEventListener('mouseenter', on)
      group.removeEventListener('mouseleave', off)
      group.removeEventListener('focusin', on)
      group.removeEventListener('focusout', off)
      setHover(false)
    }
  }, [ref, watch])
  return hover
}
