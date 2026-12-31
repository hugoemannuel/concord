import { useState } from 'react'
import { useShiftHeld } from '../../../shared/hooks/useShiftHeld'
import { createLongPress, swallowNextClick, type LongPress } from '../../../shared/lib/longPress'
import { isTextField } from '../lib/composerFocus'
import { useReactionPicker } from './useReactionPicker'

export interface MessageActionsState {
  /**
   * A barra de ações aparece: mouse em cima (no toque, ao tocar), foco do
   * teclado dentro da linha, seletor de emoji ou menu "Mais" abertos.
   */
  showBar: boolean
  /** Mouse em cima com o Shift apertado: a barra mostra a versão completa. */
  expanded: boolean
  pickerOpen: boolean
  /** O seletor abriu para mandar super reação. */
  pickerSuper: boolean
  /** Botão que abriu o seletor (o "+" dos chips); null = a barra de ações. */
  pickerAnchor: HTMLElement | null
  /** Sem `anchor`, o seletor abre no canto da linha, junto da barra de ações. */
  togglePicker: (anchor?: HTMLElement | null, isSuper?: boolean) => void
  closePicker: () => void
  menuOpen: boolean
  setMenuOpen: (open: boolean) => void
  /**
   * contextmenu da linha vindo do toque (segurar o dedo no Android): abre o
   * menu "Mais" no lugar do menu do autor. Devolve se tratou.
   */
  touchMenu: (e: React.MouseEvent) => boolean
  /** Vai na linha da mensagem. */
  rowProps: {
    onMouseEnter: () => void
    onMouseLeave: () => void
    onFocus: (e: React.FocusEvent<HTMLElement>) => void
    onBlur: (e: React.FocusEvent<HTMLElement>) => void
    /** Segurar o dedo na mensagem abre o "Mais" (no iOS não há contextmenu). */
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void
    onPointerUp: () => void
    onPointerCancel: () => void
  }
}

/** O contextmenu veio de um dedo (o Chrome manda como PointerEvent)? */
function fromTouch(e: React.MouseEvent): boolean {
  return (e.nativeEvent as Partial<PointerEvent>).pointerType === 'touch'
}

/**
 * contextmenu da linha: se veio do toque (ou logo depois de segurar o dedo),
 * abre o "Mais" e diz que tratou; senão deixa para o menu do autor.
 */
export function touchMenuHandler(
  longPress: Pick<LongPress, 'firedRecently'>,
  openMenu: () => void
): (e: React.MouseEvent) => boolean {
  return (e) => {
    if (!fromTouch(e) && !longPress.firedRecently()) return false
    e.preventDefault()
    openMenu()
    return true
  }
}

/** O foco saiu da linha (e não foi para outro elemento dentro dela)? */
function focusLeft(e: React.FocusEvent<HTMLElement>): boolean {
  return !e.currentTarget.contains(e.relatedTarget as Node | null)
}

/**
 * Só o foco do teclado (Tab): clicar no nome ou no avatar não prende a barra. O
 * campo de edição também não conta: ele some ao salvar sem avisar que perdeu o foco.
 */
export function isKeyboardFocus(el: HTMLElement): boolean {
  return el.matches(':focus-visible') && !isTextField(el)
}

/**
 * A barra completa é só do mouse: trocar os botões tiraria o foco de quem anda
 * por eles com Tab e Shift+Tab, e a âncora do "Mais" ou do seletor aberto.
 */
export function isExpanded(s: {
  hover: boolean
  focused: boolean
  pickerOpen: boolean
  menuOpen: boolean
  shiftHeld: boolean
}): boolean {
  return s.shiftHeld && s.hover && !(s.focused || s.pickerOpen || s.menuOpen)
}

/** Estado da barra de ações de uma mensagem, do seletor de emoji e do menu "Mais". */
export function useMessageActionsState(): MessageActionsState {
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const picker = useReactionPicker()
  const [menuOpen, setMenuOpen] = useState(false)
  const shiftHeld = useShiftHeld(hover)
  const [longPress] = useState(() =>
    createLongPress(() => {
      setMenuOpen(true)
      // O clique do mesmo toque cairia num item do menu que abriu embaixo do dedo.
      swallowNextClick(window)
    })
  )
  return {
    showBar: hover || focused || picker.open || menuOpen,
    expanded: isExpanded({ hover, focused, pickerOpen: picker.open, menuOpen, shiftHeld }),
    pickerOpen: picker.open,
    pickerSuper: picker.isSuper,
    pickerAnchor: picker.anchor,
    togglePicker: picker.toggle,
    closePicker: picker.close,
    menuOpen,
    setMenuOpen,
    touchMenu: touchMenuHandler(longPress, () => setMenuOpen(true)),
    rowProps: {
      onMouseEnter: () => setHover(true),
      onMouseLeave: () => setHover(false),
      onFocus: (e) => setFocused(isKeyboardFocus(e.target)),
      onBlur: (e) => {
        if (focusLeft(e)) setFocused(false)
      },
      onPointerDown: (e) => longPress.down(e),
      onPointerMove: (e) => longPress.move(e),
      onPointerUp: longPress.cancel,
      onPointerCancel: longPress.cancel
    }
  }
}
