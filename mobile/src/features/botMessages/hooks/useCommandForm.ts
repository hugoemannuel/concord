import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { BackHandler, Keyboard } from 'react-native'
import { nextField, pickerKind, type FieldDraft, type PickItem } from '../lib/commandForm'
import { itemsOf, pickerView, type OpenPicker, type PickerView } from '../lib/optionPicker'
import { exactItem } from '../lib/optionSources'
import type { CommandOption } from '../lib/types'
import { useCommandFormStore, type CommandForm } from '../store/commandFormStore'
import { useFieldRefs, type FieldRefs } from './useFieldRefs'
import { useOptionItems } from './useOptionItems'

const NO_OPTIONS: CommandOption[] = []

export interface CommandFormControls {
  options: CommandOption[]
  refs: FieldRefs
  /** O campo com o cursor: ele fica à vista quando a lista abre. */
  focused: string | null
  /** A lista aberta agora, se houver. */
  picker: PickerView | null
  change: (option: CommandOption, value: FieldDraft) => void
  /** Texto digitado; num campo de lista, filtra e, com o nome inteiro, já escolhe. */
  type: (option: CommandOption, text: string) => void
  /** O cursor entrou no campo: abre a lista dele (ou fecha a do outro). */
  onFocus: (option: CommandOption) => void
  pick: (item: PickItem) => void
  /** "Próximo" no teclado: o campo que falta, ou manda. */
  onNext: (option: CommandOption) => void
  submit: () => Promise<void>
  close: () => void
}

/** Foco, teclado e lista do preenchimento de um comando (os valores ficam no commandFormStore). */
export function useCommandForm(room: string, serverId: string | undefined, form: CommandForm): CommandFormControls {
  const options = form.command.options ?? NO_OPTIONS
  const refs = useFieldRefs()
  const [open, setOpen] = useState<OpenPicker | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const sources = useOptionItems(room, serverId)
  const picker = pickerView(open, options, sources)
  const store = useCommandFormStore.getState()

  // Abriu: o cursor já vai para o primeiro campo; sem campo de digitar, o teclado sai da frente.
  useEffect(() => {
    if (!options[0] || !refs.focus(options[0].name)) Keyboard.dismiss()
  }, [options, refs])

  // O voltar do Android fecha o formulário, não a conversa; com outra tela por cima (um perfil), volta dela.
  const onScreen = useIsFocused()
  useEffect(() => {
    if (!onScreen) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      useCommandFormStore.getState().close(room)
      return true
    })
    return () => sub.remove()
  }, [room, onScreen])

  const change = (option: CommandOption, value: FieldDraft): void => store.change(room, option.name, value)
  /** O próximo campo em branco. Sim ou não não tem cursor: o teclado fecha e ele fica à vista. */
  const goTo = (name: string): void => {
    setOpen(null)
    if (!refs.focus(name)) Keyboard.dismiss()
  }
  const nextOf = (option: CommandOption): string | null => nextField(options, useCommandFormStore.getState().byRoom[room]?.draft ?? {}, option.name)

  const submit = async (): Promise<void> => {
    setOpen(null)
    const wrong = await store.submit(room)
    if (wrong) goTo(wrong)
  }

  return {
    options,
    refs,
    focused,
    picker,
    change,
    type: (option, text) => {
      if (!pickerKind(option)) return change(option, { text })
      change(option, { text, value: exactItem(itemsOf(option, sources), text)?.value })
      setOpen({ name: option.name, query: text })
    },
    onFocus: (option) => {
      setFocused(option.name)
      setOpen(pickerKind(option) ? { name: option.name, query: '' } : null)
    },
    pick: (item) => {
      if (!picker) return
      change(picker.option, { text: item.label, value: item.value })
      setOpen(null)
      // O último campo não manda sozinho: a pessoa confere e toca em "Usar comando".
      const next = nextOf(picker.option)
      if (next) goTo(next)
      else Keyboard.dismiss()
    },
    onNext: (option) => {
      const next = nextOf(option)
      if (next) goTo(next)
      else void submit()
    },
    submit,
    close: () => store.close(room)
  }
}
