import { create } from 'zustand'
import { formErrors, formValues, type FieldDraft, type FormDraft } from '../lib/commandForm'
import { invalidField, sendErrorText } from '../lib/interactionText'
import type { BotCommand, BotIdentity } from '../lib/types'
import { useInteractionStore } from './interactionStore'

/** Um comando de bot sendo preenchido no lugar do campo de mensagem. */
export interface CommandForm {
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

export const useCommandFormStore = create<CommandFormState>((set, get) => {
  /** Só mexe no formulário que ainda está aberto na sala. */
  const patch = (room: string, change: Partial<CommandForm>): void =>
    set((s) => {
      const form = s.byRoom[room]
      return form ? { byRoom: { ...s.byRoom, [room]: { ...form, ...change } } } : s
    })

  return {
    byRoom: {},

    open: (room, bot, command) =>
      set((s) => ({
        byRoom: {
          ...s.byRoom,
          [room]: { bot, command, draft: {}, errors: {}, error: null, sending: false }
        }
      })),

    change: (room, option, value) => {
      const form = get().byRoom[room]
      if (!form) return
      const errors = Object.fromEntries(Object.entries(form.errors).filter(([name]) => name !== option))
      patch(room, { draft: { ...form.draft, [option]: value }, errors })
    },

    submit: async (room) => {
      const form = get().byRoom[room]
      if (!form || form.sending) return null
      const options = form.command.options ?? []
      const errors = formErrors(options, form.draft)
      const wrong = firstError(form, errors)
      if (wrong) {
        patch(room, { errors, error: null })
        return wrong
      }
      patch(room, { sending: true, errors: {}, error: null })
      try {
        await useInteractionStore.getState().runCommand({
          room,
          bot: form.bot,
          command: form.command.name,
          options: formValues(options, form.draft)
        })
        get().close(room)
        return null
      } catch (err) {
        const field = invalidField(err)
        patch(room, {
          sending: false,
          errors: field ? { [field.name]: field.message } : {},
          error: field ? null : sendErrorText(err)
        })
        return field?.name ?? null
      }
    },

    close: (room) => set((s) => ({ byRoom: { ...s.byRoom, [room]: undefined } })),
    reset: () => set({ byRoom: {} })
  }
})
