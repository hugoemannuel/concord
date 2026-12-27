import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  isCardMenu,
  keepsCardOpen,
  placeProfileCard,
  PROFILE_CARD_WIDTH,
  typingIn
} from '../lib/profileCard'
import type { ProfileCardTarget } from '../store/profileCardStore'
import { useUserMenuStore } from '../store/userMenuStore'

/** A posição do cartão com a altura dele e a janela de agora. */
function placeNow(target: ProfileCardTarget, card: HTMLElement): { left: number; top: number } {
  const { height } = card.getBoundingClientRect()
  return placeProfileCard(
    target.anchor,
    target.side,
    { width: PROFILE_CARD_WIDTH, height },
    { width: window.innerWidth, height: window.innerHeight }
  )
}

/**
 * Posiciona o cartão ao lado do item clicado, dentro da janela, e fecha com
 * clique fora, Esc ou ao redimensionar (menos digitando nele: no celular o
 * teclado redimensiona a janela). `remeasure`: o que muda a altura do
 * cartão depois de aberto (perfil, badges, em comum, live...).
 */
export function useProfileCardPlacement(
  target: ProfileCardTarget,
  close: () => void,
  remeasure: readonly unknown[]
): { ref: React.RefObject<HTMLDivElement | null>; pos: { left: number; top: number } | null } {
  const ref = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  useLayoutEffect(() => {
    setPos(ref.current && placeNow(target, ref.current))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, ...remeasure])

  // O que cresce depois (a nota que chega, o texto digitado) não pode empurrar os
  // botões para fora da janela.
  useEffect(() => {
    const card = ref.current
    if (!card) return
    const observer = new ResizeObserver(() => setPos(placeNow(target, card)))
    observer.observe(card)
    return () => observer.disconnect()
  }, [target])

  useEffect(() => {
    const onDown = (e: MouseEvent): void => {
      if (!keepsCardOpen(e.target as Node, ref.current, target.anchorEl)) close()
    }
    const onKey = (e: KeyboardEvent): void => {
      if (!e.defaultPrevented && e.key === 'Escape') close()
    }
    const onResize = (): void => {
      const card = ref.current
      const field = typingIn(card, document.activeElement)
      if (!card || !field) return close()
      setPos(placeNow(target, card))
      // O cartão encolheu com a janela: o campo volta para a parte à vista.
      field.scrollIntoView({ block: 'nearest' })
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [target, close])

  // O menu "Mais" aberto por este cartão fecha junto com ele.
  useEffect(() => {
    return () => {
      if (isCardMenu(useUserMenuStore.getState().target, target.userId)) {
        useUserMenuStore.getState().close()
      }
    }
  }, [target.userId])

  return { ref, pos }
}
