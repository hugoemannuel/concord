import { useEffect, useMemo } from 'react'
import type { SlashSuggestion } from '../../music/lib/music'
import { stepHighlight, type SuggestionMenu } from '../../../shared/lib/suggestionNav'
import { useRoomState } from '../../chat/hooks/useRoomState'
import {
  botMenuCommands,
  builtinMenuCommands,
  COMMAND_MENU_IDLE,
  commandMenuView,
  typedBotCommand,
  type MenuCommand
} from '../lib/commandMenu'
import type { CommandBot } from '../lib/types'
import { useCommandFormStore } from '../store/commandFormStore'
import { useCommandStore } from '../store/commandStore'

interface Options {
  room: string
  /** id do listbox (o campo aponta para ele). */
  listId: string
  draft: string
  /** Comandos do app que valem aqui (Maestro, /tts). */
  builtins: SlashSuggestion[]
  /** Outra lista está aberta (o @): esta não aparece. */
  hidden: boolean
  /** Troca o texto do campo. */
  setText: (text: string) => void
  focusInput: () => void
}

export interface CommandMenu extends SuggestionMenu {
  items: MenuCommand[]
  pick: (command: MenuCommand) => void
  setHighlight: (index: number) => void
  /** Texto digitado: esquece o destaque e o Esc; "/comando " de um bot abre o preenchimento. */
  onInput: (text: string) => void
}

const NO_BOTS: CommandBot[] = []

/** Menu do "/" no campo de mensagem: comandos do app e dos bots da sala (estado por sala). */
export function useCommandMenu(o: Options): CommandMenu {
  const { room, draft, builtins } = o
  const bots = useCommandStore((s) => s.byRoom[room] ?? NO_BOTS)
  const [state, setState] = useRoomState(room, COMMAND_MENU_IDLE)
  const commands = useMemo(
    () => [...botMenuCommands(bots), ...builtinMenuCommands(builtins)],
    [bots, builtins]
  )
  const typing = draft.startsWith('/')
  useEffect(() => {
    if (typing) void useCommandStore.getState().load(room)
  }, [typing, room])

  const { items, highlight } = commandMenuView(o.hidden ? '' : draft, commands, state)
  const setHighlight = (index: number): void =>
    setState((s) => ({ ...s, choice: { input: draft, index } }))

  const pick = (command: MenuCommand): void => {
    if (command.bot) {
      o.setText('')
      useCommandFormStore.getState().open(room, command.bot.bot, command.bot.command)
      return
    }
    o.setText(command.command + ' ')
    o.focusInput()
  }

  return {
    listId: o.listId,
    items,
    count: items.length,
    highlight,
    step: (step) => setHighlight(stepHighlight(highlight, step, items.length)),
    pick,
    pickHighlighted: () => pick(items[highlight]),
    setHighlight,
    onInput: (text) => {
      setState(COMMAND_MENU_IDLE)
      const typed = typedBotCommand(text, commands)
      if (typed) pick(typed)
    },
    close: () => setState((s) => ({ ...s, dismissed: draft }))
  }
}
