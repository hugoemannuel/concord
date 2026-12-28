import { useRef, type ComponentRef, type RefObject } from 'react'
import type { ScrollView } from 'react-native'

type ScrollHandle = ComponentRef<typeof ScrollView>

interface ScrollToCurrent {
  ref: RefObject<ScrollHandle | null>
  /** O cartão da versão atual ficou nesta altura. */
  onCurrentAt: (y: number) => void
  onContentReady: () => void
}

/** Um respiro acima do cartão da versão atual ao rolar até ele. */
const ABOVE_CURRENT = 64

/** Com muitas versões a atual fica fora da tela: a lista abre nela (uma vez). */
export function useScrollToCurrent(): ScrollToCurrent {
  const ref = useRef<ScrollHandle | null>(null)
  const target = useRef<number | null>(null)
  const done = useRef(false)
  // A ordem dos avisos de medida não é garantida: rola quando já tem os dois (a posição e o conteúdo).
  const go = (): void => {
    if (done.current || target.current === null) return
    ref.current?.scrollTo({ y: Math.max(0, target.current - ABOVE_CURRENT), animated: false })
  }
  return {
    ref,
    onCurrentAt: (y) => {
      target.current = y
      go()
    },
    onContentReady: () => {
      go()
      if (target.current !== null) done.current = true
    }
  }
}
