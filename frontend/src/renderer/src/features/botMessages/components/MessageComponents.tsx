import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { Message } from '../../chat/api/messages'
import { componentRows, type ComponentView } from '../lib/componentView'
import type { BotIdentity } from '../lib/types'
import { componentKey, useInteractionStore } from '../store/interactionStore'
import { BotButton, BotLink } from './BotButton'
import BotSelect from './BotSelect'

interface Target {
  room: string
  messageId: string
  bot: BotIdentity
  /** Em resposta efêmera: a interação que a criou. */
  interactionId?: string
}

/** Um botão, link ou lista, com a espera dele. */
function Component({ view, target }: { view: ComponentView; target: Target }): React.JSX.Element {
  const key = view.kind === 'link' ? null : componentKey(target.messageId, view.customId)
  const status = useInteractionStore((s) => s.pending.find((p) => p.key === key)?.status)
  if (view.kind === 'link') return <BotLink view={view} />
  const waiting = status === 'waiting' || status === 'deferred'
  const press = (values?: string[]): void =>
    void useInteractionStore.getState().pressComponent({ ...target, customId: view.customId, values })
  return view.kind === 'select' ? (
    <BotSelect view={view} waiting={waiting} onChoose={press} />
  ) : (
    <BotButton view={view} waiting={waiting} onPress={() => press()} />
  )
}

/** "O bot não respondeu." (ou o motivo) embaixo dos botões da mensagem. */
function ComponentErrors({ messageId }: { messageId: string }): React.JSX.Element {
  const errors = useInteractionStore(
    useShallow((s) =>
      s.pending
        .filter((p) => p.status === 'failed' && p.key.startsWith(componentKey(messageId, '')))
        .map((p) => p.error)
    )
  )
  // Sempre montado: a região precisa existir antes para o leitor de tela avisar.
  return (
    <div role="status" className="text-ds-xs text-danger">
      {[...new Set(errors)].map((error) => (
        <p key={error}>{error}</p>
      ))}
    </div>
  )
}

/** Muda quando o bot troca as opções ou o padrão da lista: ela recomeça com o que ele mandou. */
const viewKey = (view: ComponentView, index: number): string => {
  if (view.kind === 'link') return String(index)
  return view.kind === 'button'
    ? view.customId
    : JSON.stringify([view.customId, view.max, view.options.map((o) => o.value), view.initial])
}

/** Botões e listas de uma mensagem de bot. */
export default function MessageComponents({
  message,
  room,
  interactionId
}: {
  message: Message
  room: string
  interactionId?: string
}): React.JSX.Element | null {
  const rows = useMemo(() => componentRows(message.components), [message.components])
  if (rows.length === 0) return null
  const bot: BotIdentity = {
    id: message.author_id,
    display_name: message.author?.display_name ?? 'Bot',
    avatar_url: message.author?.avatar_url
  }
  const target: Target = { room, messageId: message.id, bot, interactionId }
  return (
    <div className="mt-1.5 flex min-w-0 flex-col gap-2">
      {rows.map((row, i) => (
        <div key={i} className="flex min-w-0 flex-wrap gap-2">
          {row.map((view, j) => (
            <Component key={viewKey(view, j)} view={view} target={target} />
          ))}
        </div>
      ))}
      <ComponentErrors messageId={message.id} />
    </div>
  )
}
