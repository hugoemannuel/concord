import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from '../../../shared/ui/Button'
import { CheckIcon } from '../../../shared/ui/icons'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { insideAny } from '../../../shared/lib/dismiss'
import { menuPosition } from '../../../shared/lib/menuPosition'
import { optionId } from '../../../shared/lib/suggestionNav'
import { useIsMobile } from '../../navigation/hooks/useIsMobile'
import { emojiText, nextSelection, selectReady, type SelectView } from '../lib/componentView'
import { selectKeyAction } from '../lib/selectKeys'
import type { SelectOption } from '../lib/types'
import ComponentEmojiMark from './ComponentEmojiMark'

const PANEL = 'fixed z-50 flex flex-col border-subtle bg-floating shadow-2xl'
const POPOVER = 'max-h-[min(20rem,calc(100dvh-1rem))] max-w-[calc(100vw-1rem)] rounded-lg border'
const SHEET =
  'inset-x-0 bottom-0 max-h-[70dvh] rounded-t-xl border-t pb-[max(0.5rem,env(safe-area-inset-bottom))] motion-safe:animate-sheet-in'

function OptionRow({
  id,
  option,
  selected,
  active,
  onPick,
  onHover
}: {
  id: string
  option: SelectOption
  selected: boolean
  active: boolean
  onPick: () => void
  onHover: () => void
}): React.JSX.Element {
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      onClick={onPick}
      onMouseMove={onHover}
      className={`flex min-h-10 cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-ds-sm max-md:min-h-12 ${
        active ? 'bg-brand/30 text-strong' : 'text-secondary'
      }`}
    >
      <ComponentEmojiMark emoji={emojiText(option.emoji)} />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-medium text-strong">{option.label}</span>
        {option.description && (
          <span className="block break-words text-ds-xs text-muted">{option.description}</span>
        )}
      </span>
      <CheckIcon size={16} className={`shrink-0 text-brand ${selected ? '' : 'invisible'}`} />
    </li>
  )
}

/**
 * As opções da lista de um bot, num portal (o scroll do chat não corta): popover
 * no computador, folha de baixo no celular. Uma escolha só confirma na hora;
 * várias, pelo botão. O foco fica na lista e volta para o botão ao fechar.
 */
export default function BotSelectList({
  view,
  selected: initial,
  anchor,
  onConfirm,
  onClose
}: {
  view: SelectView
  selected: string[]
  anchor: HTMLElement
  onConfirm: (values: string[]) => void
  onClose: () => void
}): React.JSX.Element {
  const panelRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()
  const [selected, setSelected] = useState(initial)
  const [active, setActive] = useState(() =>
    Math.max(0, view.options.findIndex((o) => initial.includes(o.value)))
  )
  const [height, setHeight] = useState(0)
  const sheet = useIsMobile()
  const many = view.max > 1

  useLayoutEffect(() => {
    setHeight(panelRef.current?.offsetHeight ?? 0)
    listRef.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    document.getElementById(optionId(listId, active))?.scrollIntoView({ block: 'nearest' })
  }, [listId, active])
  useDismiss((target) => insideAny([panelRef.current, anchor], target), onClose, {
    event: 'pointerdown',
    escape: false,
    // Na folha quem fecha é o fundo, no clique: some só depois do toque, que não cai no botão de baixo.
    enabled: !sheet
  })

  const finish = (values: string[]): void => {
    onConfirm(values)
    anchor.focus()
  }
  const pick = (index: number): void => {
    const next = nextSelection(view.options, selected, view.options[index].value, view.max)
    setActive(index)
    setSelected(next)
    if (!many) finish(next)
  }
  const onListKey = (e: React.KeyboardEvent): void => {
    const action = selectKeyAction(e.key, active, view.options.length)
    if (action === null) return
    e.preventDefault()
    if (action === 'pick') pick(active)
    else setActive(action)
  }
  const onPanelKey = (e: React.KeyboardEvent): void => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    onClose()
    anchor.focus()
  }

  const rect = anchor.getBoundingClientRect()
  const width = Math.max(rect.width, 240)
  const place = menuPosition(rect, { width, height }, { width: window.innerWidth, height: window.innerHeight })

  return createPortal(
    <>
      {sheet && <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-50 bg-black/50" />}
      <div
        ref={panelRef}
        onKeyDown={onPanelKey}
        style={sheet ? undefined : { ...place, width }}
        className={`${PANEL} ${sheet ? SHEET : POPOVER}`}
      >
        <ul
          ref={listRef}
          role="listbox"
          tabIndex={0}
          aria-label={view.placeholder}
          aria-multiselectable={many || undefined}
          aria-activedescendant={optionId(listId, active)}
          onKeyDown={onListKey}
          className="focus-ring-inset min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
        >
          {view.options.map((option, i) => (
            <OptionRow
              key={`${option.value}:${i}`}
              id={optionId(listId, i)}
              option={option}
              selected={selected.includes(option.value)}
              active={i === active}
              onPick={() => pick(i)}
              onHover={() => setActive(i)}
            />
          ))}
        </ul>
        {many && (
          <div className="flex items-center justify-between gap-2 border-t border-subtle p-2">
            <span className="text-ds-xs text-muted" role="status">
              {selected.length} de {view.max}
            </span>
            <Button
              type="button"
              size="sm"
              disabled={!selectReady(selected, view.min)}
              onClick={() => finish(selected)}
              className="max-md:min-h-10"
            >
              Confirmar
            </Button>
          </div>
        )}
      </div>
    </>,
    document.body
  )
}
