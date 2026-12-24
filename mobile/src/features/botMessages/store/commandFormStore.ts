// Cópia do desktop (frontend/src/renderer/src/features/botMessages/store/commandFormStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import { formErrors, formValues, type FieldDraft, type FormDraft } from '../lib/commandForm'
import { invalidField, sendErrorText } from '../lib/interactionText'
import type { BotCommand, BotIdentity } from '../lib/types'
import { useInteractionStore } from './interactionStore'

/** Um comando de bot sendo preenchido no lugar do campo de mensagem. */
export interface CommandForm {
  /** Muda a cada abertura: o fim de um envio antigo não mexe no formulário novo. */
  id: number
  bot: BotIdentity
  command: BotCommand
  draft: FormDraft
  /** Erro de cada campo. */
  errors: Record<string, string>
  /** Erro do comando inteiro. */
  error: string | null
  sending: boolean
}

interface CommandFormState {
  /** Por sala, como o rascunho: trocar de canal e voltar não perde nada. */
  byRoom: Record<string, CommandForm | undefined>
  open: (room: string, bot: BotIdentity, command: BotCommand) => void
  change: (room: string, option: string, value: FieldDraft) => void
  /** Manda; devolve o campo com erro para receber o foco, se houver. */
  submit: (room: string) => Promise<string | null>
  close: (room: string) => void
  reset: () => void
}

const firstError = (form: CommandForm, errors: Record<string, string>): string | null =>
  form.command.options?.find((o) => errors[o.name])?.name ?? null

let nextId = 0

export const useCommandFormStore = create<CommandFormState>((set, get) => {
  /** Troca o formulário da sala, só se ainda é o mesmo; `null` fecha. */
  const patch = (room: string, id: number, change: Partial<CommandForm> | null): void =>
    set((s) => {
      const form = s.byRoom[room]
      if (form?.id !== id) return s
      return { byRoom: { ...s.byRoom, [room]: change ? { ...form, ...change } : undefined } }
    })

  /** O envio foi recusado: o motivo vai para o campo, se ele está na tela. */
  const refuse = (room: string, form: CommandForm, err: unknown): string | null => {
    const field = invalidField(err)
    const shown = field && form.command.options?.some((o) => o.name === field.name) ? field : null
    patch(room, form.id, {
      sending: false,
      errors: shown ? { [shown.name]: shown.message } : {},
      error: shown ? null : sendErrorText(err)
    })
    return shown?.name ?? null
  }

  return {
    byRoom: {},

    open: (room, bot, command) =>
      set((s) => ({
        byRoom: {
          ...s.byRoom,
          [room]: { id: nextId++, bot, command, draft: {}, errors: {}, error: null, sending: false }
        }
      })),

    change: (room, option, value) => {
      const form = get().byRoom[room]
      if (!form) return
      const errors = Object.fromEntries(Object.entries(form.errors).filter(([name]) => name !== option))
      patch(room, form.id, { draft: { ...form.draft, [option]: value }, errors })
    },

    submit: async (room) => {
      const form = get().byRoom[room]
      if (!form || form.sending) return null
      const options = form.command.options ?? []
      const errors = formErrors(options, form.draft)
      const wrong = firstError(form, errors)
      if (wrong) {
        patch(room, form.id, { errors, error: null })
        return wrong
      }
      patch(room, form.id, { sending: true, errors: {}, error: null })
      try {
        await useInteractionStore.getState().runCommand({
          room,
          bot: form.bot,
          command: form.command.name,
          options: formValues(options, form.draft)
        })
        patch(room, form.id, null)
        return null
      } catch (err) {
        return refuse(room, form, err)
      }
    },

    close: (room) => set((s) => ({ byRoom: { ...s.byRoom, [room]: undefined } })),
    reset: () => set({ byRoom: {} })
  }
})
