import { useId, useRef, useState } from 'react'
import { nextField, type FieldDraft, type PickItem } from '../lib/commandForm'
import {
  itemsOf,
  movePicker,
  openPicker,
  pickerKeyAction,
  pickerView,
  type OpenPicker,
  type PickerView
} from '../lib/optionPicker'
import { exactItem } from '../lib/optionSources'
import type { CommandOption } from '../lib/types'
import { useCommandFormStore, type CommandForm } from '../store/commandFormStore'
import { useOptionItems } from './useOptionItems'

const NO_OPTIONS: CommandOption[] = []

export interface CommandFormControls {
  formRef: React.RefObject<HTMLFormElement | null>
  options: CommandOption[]
  /** id do listbox (o campo aponta para ele). */
  listId: string
  /** A lista aberta agora, se houver. */
  picker: PickerView | null
  change: (option: CommandOption, value: FieldDraft) => void
  /** Texto num campo de lista: filtra e, com o nome inteiro, já escolhe. */
  typeInPicker: (option: CommandOption, text: string) => void
  showPicker: (option: CommandOption) => void
  hidePicker: () => void
  pick: (item: PickItem) => void
  setHighlight: (index: number) => void
  onPickerKey: (e: React.KeyboardEvent, option: CommandOption) => void
  /** Enter num campo de texto: o próximo que falta, ou manda. */
  onTextKey: (e: React.KeyboardEvent, option: CommandOption) => void
  /** Esc: fecha a lista; sem lista, volta para a mensagem. */
  onFormKey: (e: React.KeyboardEvent) => void
  submit: () => Promise<void>
  close: () => void
}

/** Teclado, foco e lista do preenchimento de um comando (os valores ficam no commandFormStore). */
export function useCommandForm(
  room: string,
  serverId: string | undefined,
  form: CommandForm
): CommandFormControls {
  const formRef = useRef<HTMLFormElement>(null)
  const listId = useId()
  const [open, setOpen] = useState<OpenPicker | null>(null)
  const sources = useOptionItems(room, serverId)
  const options = form.command.options ?? NO_OPTIONS
  const picker = pickerView(open, options, sources)
  const store = useCommandFormStore.getState()

  const focus = (selector: string): void =>
    formRef.current?.querySelector<HTMLElement>(selector)?.focus()
  const focusField = (name: string): void => focus(`[data-option="${CSS.escape(name)}"]`)
  const nextOf = (option: CommandOption): string | null =>
    nextField(options, useCommandFormStore.getState().byRoom[room]?.draft ?? {}, option.name)

  const change = (option: CommandOption, value: FieldDraft): void => store.change(room, option.name, value)

  const submit = async (): Promise<void> => {
    const wrong = await store.submit(room)
    if (wrong) focusField(wrong)
  }

  const pick = (item: PickItem): void => {
    if (!picker) return
    change(picker.option, { text: item.label, value: item.value })
    setOpen(null)
    // O último campo não manda sozinho: o foco vai para o botão, e Enter confirma.
    const next = nextOf(picker.option)
    if (next) focusField(next)
    else focus('[type="submit"]')
  }

  const pickHighlighted = (): void => {
    if (picker) pick(picker.items[picker.highlight])
  }

  const advance = (option: CommandOption): void => {
    const next = nextOf(option)
    if (next) focusField(next)
    else void submit()
  }

  const onTextKey = (e: React.KeyboardEvent, option: CommandOption): void => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    advance(option)
  }

  const onPickerKey = (e: React.KeyboardEvent, option: CommandOption): void => {
    const action = pickerKeyAction(e, picker)
    if (action === null) return onTextKey(e, option)
    e.preventDefault()
    if (action === 'pick') pickHighlighted()
    else setOpen(movePicker(open, option, sources, action))
  }

  return {
    formRef,
    options,
    listId,
    picker,
    change,
    typeInPicker: (option, text) => {
      change(option, { text, value: exactItem(itemsOf(option, sources), text)?.value })
      setOpen(openPicker(option.name, text))
    },
    showPicker: (option) => setOpen(openPicker(option.name, '')),
    hidePicker: () => setOpen(null),
    pick,
    setHighlight: (index) => setOpen((o) => o && { ...o, highlight: index }),
    onPickerKey,
    onTextKey,
    onFormKey: (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      if (open) setOpen(null)
      else store.close(room)
    },
    submit,
    close: () => store.close(room)
  }
}
