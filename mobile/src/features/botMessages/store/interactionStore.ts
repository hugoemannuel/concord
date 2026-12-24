// Cópia do desktop (frontend/src/renderer/src/features/botMessages/store/interactionStore.ts)
// com uma diferença: o modal só abre no aparelho em que a pessoa usou o comando ou o botão.
import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import type { Message } from '../../chat/api/messages'
import { sendInteraction, type InteractionBody } from '../api/interactions'
import { readInteractionEvent, type InteractionEvent, type ModalRequest } from '../lib/interactionEvents'
import { failureText, invalidField, NO_ANSWER, sendErrorText } from '../lib/interactionText'
import type { BotIdentity, OptionValue } from '../lib/types'

/** O servidor avisa em 3 s; isto só vale se o aviso se perder (WebSocket caiu). */
const NO_EVENT_MS = 10_000
/** Quanto um bot que adiou a resposta ainda pode demorar. */
const DEFERRED_MS = 15 * 60_000
/** Eventos que chegaram antes da resposta do POST; só os últimos importam. */
const EARLY_MAX = 20

/** Um comando ou botão usado que o bot ainda não respondeu (ou não respondeu a tempo). */
export interface PendingInteraction {
  key: string
  kind: 'command' | 'component' | 'modal'
  room: string
  bot: BotIdentity
  /** "/comando" (vazio em botão, lista e modal). */
  label: string
  status: 'waiting' | 'deferred' | 'failed'
  error: string | null
  body: InteractionBody
  /** Id que o servidor deu; null até o POST responder. */
  id: string | null
}

/** Resposta que só eu vejo; não fica salva em lugar nenhum. */
export interface EphemeralReply {
  room: string
  interactionId: string
  message: Message
}

export interface OpenModal extends ModalRequest {
  status: 'idle' | 'sending'
  error: string | null
  fieldErrors: Record<string, string>
}

export interface CommandRun {
  room: string
  bot: BotIdentity
  command: string
  options: Record<string, OptionValue>
}

export interface ComponentUse {
  room: string
  bot: BotIdentity
  messageId: string
  customId: string
  values?: string[]
  /** Em resposta efêmera: a interação que a criou. */
  interactionId?: string
}

interface InteractionState {
  pending: PendingInteraction[]
  replies: EphemeralReply[]
  modal: OpenModal | null
  /** Usa um comando; recusado pelo servidor, o erro volta para quem chamou. */
  runCommand: (run: CommandRun) => Promise<void>
  /** Aperta um botão ou confirma uma lista; o erro fica na própria mensagem. */
  pressComponent: (use: ComponentUse) => Promise<void>
  submitModal: (values: Record<string, string>) => Promise<void>
  closeModal: () => void
  retry: (key: string) => Promise<void>
  dismissPending: (key: string) => void
  dismissReply: (messageId: string) => void
  handleWsEvent: (event: WsEvent) => void
  reset: () => void
}

export const componentKey = (messageId: string, customId: string): string => `${messageId}:${customId}`
const modalKey = (interactionId: string): string => `modal:${interactionId}`

const isOpen = (modal: OpenModal | null, key: string): boolean =>
  modal !== null && modalKey(modal.interactionId) === key

let nextRun = 0
const timers = new Map<string, ReturnType<typeof setTimeout>>()
let early: InteractionEvent[] = []

function stopTimer(key: string): void {
  clearTimeout(timers.get(key))
  timers.delete(key)
}

const IDLE = { pending: [], replies: [], modal: null }

export const useInteractionStore = create<InteractionState>((set, get) => {
  const drop = (key: string): void => {
    stopTimer(key)
    set((s) => ({ pending: s.pending.filter((p) => p.key !== key) }))
  }

  const patch = (key: string, change: Partial<PendingInteraction>): void =>
    set((s) => ({ pending: s.pending.map((p) => (p.key === key ? { ...p, ...change } : p)) }))

  /** Modal que falhou volta a aceitar o envio, com o que a pessoa escreveu. */
  const failModal = (key: string, error: string | null, fieldErrors: Record<string, string> = {}): void =>
    set((s) => (isOpen(s.modal, key) ? { modal: { ...s.modal!, status: 'idle', error, fieldErrors } } : s))

  const fail = (p: PendingInteraction, error: string): void => {
    if (p.kind === 'modal') {
      drop(p.key)
      failModal(p.key, error)
      return
    }
    stopTimer(p.key)
    patch(p.key, { status: 'failed', error })
  }

  const giveUpIn = (key: string, ms: number): void => {
    stopTimer(key)
    timers.set(
      key,
      setTimeout(() => {
        const p = get().pending.find((x) => x.key === key)
        if (p) fail(p, NO_ANSWER)
      }, ms)
    )
  }

  const finish = (p: PendingInteraction): void => {
    drop(p.key)
    set((s) => (isOpen(s.modal, p.key) ? { modal: null } : s))
  }

  /** O bot vai demorar: o modal sai da frente e a espera continua no fim da conversa. */
  const defer = (p: PendingInteraction): void => {
    const { modal } = get()
    const moved = isOpen(modal, p.key) ? { kind: 'command' as const, label: modal!.title } : {}
    patch(p.key, { status: 'deferred', ...moved })
    giveUpIn(p.key, DEFERRED_MS)
    if (moved.kind) set({ modal: null })
  }

  /** O que o evento muda na espera de quem usou. */
  const settle = (event: InteractionEvent, p: PendingInteraction): void => {
    if (event.kind === 'failed') return fail(p, failureText(event.reason))
    if (event.kind === 'deferred') return defer(p)
    finish(p)
    // O evento chega a todos os aparelhos da conta; só este tem a espera, então só ele abre.
    if (event.kind === 'modal') set({ modal: { ...event.request, status: 'idle', error: null, fieldErrors: {} } })
  }

  const settleById = (event: InteractionEvent): void => {
    const p = get().pending.find((x) => x.id === event.id && x.status !== 'failed')
    if (p) settle(event, p)
    else early = [...early, event].slice(-EARLY_MAX)
  }

  /** O POST respondeu com o id: começa o prazo, e valem os eventos que chegaram antes, na ordem. */
  const identify = (key: string, id: string): void => {
    patch(key, { id })
    if (!get().pending.some((p) => p.key === key)) return
    giveUpIn(key, NO_EVENT_MS)
    const arrived = early.filter((e) => e.id === id)
    early = early.filter((e) => e.id !== id)
    arrived.forEach(settleById)
  }

  const send = async (p: Omit<PendingInteraction, 'status' | 'error' | 'id'>): Promise<void> => {
    stopTimer(p.key)
    set((s) => ({
      pending: [
        ...s.pending.filter((x) => x.key !== p.key),
        { ...p, status: 'waiting', error: null, id: null }
      ]
    }))
    const { interaction_id: id } = await sendInteraction(p.room, p.body)
    identify(p.key, id)
  }

  /** Como send, mas a recusa aparece onde a pessoa clicou. */
  const sendInPlace = async (p: Parameters<typeof send>[0]): Promise<void> => {
    try {
      await send(p)
    } catch (err) {
      patch(p.key, { status: 'failed', error: sendErrorText(err) })
    }
  }

  const APPLY: { [K in InteractionEvent['kind']]?: (e: Extract<InteractionEvent, { kind: K }>) => void } = {
    reply: (e) =>
      set((s) => ({
        replies: [
          ...s.replies.filter((r) => r.message.id !== e.message.id),
          { room: e.room, interactionId: e.id, message: e.message }
        ]
      })),
    edit: (e) =>
      set((s) => ({
        replies: s.replies.map((r) => (r.message.id === e.message.id ? { ...r, message: e.message } : r))
      })),
    delete: (e) => get().dismissReply(e.messageId)
  }

  return {
    ...IDLE,

    runCommand: async ({ room, bot, command, options }) => {
      const key = `command:${nextRun++}`
      try {
        await send({
          key,
          kind: 'command',
          room,
          bot,
          label: `/${command}`,
          body: { type: 'command', bot_id: bot.id, command, options }
        })
      } catch (err) {
        drop(key)
        throw err
      }
    },

    pressComponent: async ({ room, bot, messageId, customId, values, interactionId }) => {
      const key = componentKey(messageId, customId)
      if (get().pending.some((p) => p.key === key && p.status !== 'failed')) return
      await sendInPlace({
        key,
        kind: 'component',
        room,
        bot,
        label: '',
        body: {
          type: 'component',
          message_id: messageId,
          custom_id: customId,
          ...(values && { values }),
          ...(interactionId && { interaction_id: interactionId })
        }
      })
    },

    submitModal: async (values) => {
      const { modal } = get()
      if (!modal || modal.status === 'sending') return
      const key = modalKey(modal.interactionId)
      set({ modal: { ...modal, status: 'sending', error: null, fieldErrors: {} } })
      try {
        await send({
          key,
          kind: 'modal',
          room: modal.room,
          bot: modal.bot,
          label: '',
          body: {
            type: 'modal',
            interaction_id: modal.interactionId,
            custom_id: modal.customId,
            values
          }
        })
      } catch (err) {
        drop(key)
        const field = invalidField(err)
        if (field && modal.fields.some((f) => f.id === field.name)) {
          failModal(key, null, { [field.name]: field.message })
        } else failModal(key, sendErrorText(err))
      }
    },

    closeModal: () => {
      const { modal } = get()
      if (modal) drop(modalKey(modal.interactionId))
      set({ modal: null })
    },

    retry: async (key) => {
      const p = get().pending.find((x) => x.key === key)
      if (p) await sendInPlace(p)
    },

    dismissPending: drop,
    dismissReply: (messageId) =>
      set((s) => ({ replies: s.replies.filter((r) => r.message.id !== messageId) })),

    handleWsEvent: (raw) => {
      const event = readInteractionEvent(raw)
      if (!event) return
      settleById(event)
      APPLY[event.kind]?.(event as never)
    },

    reset: () => {
      timers.forEach((t) => clearTimeout(t))
      timers.clear()
      early = []
      set(IDLE)
    }
  }
})
