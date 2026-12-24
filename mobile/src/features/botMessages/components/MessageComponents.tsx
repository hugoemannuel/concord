import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useShallow } from 'zustand/react/shallow'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import type { Message } from '../../chat/api/messages'
import { componentRows, type ComponentView } from '../lib/componentView'
import type { BotIdentity } from '../lib/types'
import { componentKey, useInteractionStore } from '../store/interactionStore'
import { BotButton, BotLink } from './BotButton'
import { BotSelect } from './BotSelect'

interface Target {
  room: string
  messageId: string
  bot: BotIdentity
  /** Em resposta efêmera: a interação que a criou. */
  interactionId?: string
}

/** Um botão, link ou lista, com a espera dele. */
function Component({ view, target }: { view: ComponentView; target: Target }) {
  const key = view.kind === 'link' ? null : componentKey(target.messageId, view.customId)
  const status = useInteractionStore((s) => s.pending.find((p) => p.key === key)?.status)
  if (view.kind === 'link') return <BotLink view={view} />
  const waiting = status === 'waiting' || status === 'deferred'
  const press = (values?: string[]): void => void useInteractionStore.getState().pressComponent({ ...target, customId: view.customId, values })
  return view.kind === 'select' ? <BotSelect view={view} waiting={waiting} onChoose={press} /> : <BotButton view={view} waiting={waiting} onPress={() => press()} />
}

/** "O bot não respondeu." (ou o motivo) embaixo dos botões da mensagem. */
function ComponentErrors({ messageId }: { messageId: string }) {
  const errors = useInteractionStore(useShallow((s) => s.pending.filter((p) => p.status === 'failed' && p.key.startsWith(componentKey(messageId, ''))).map((p) => p.error)))
  return (
    <>
      {[...new Set(errors)].map((error) => (
        <Text key={error} accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ))}
    </>
  )
}

/** Muda quando o bot troca as opções ou o padrão da lista: ela recomeça com o que ele mandou. */
const viewKey = (view: ComponentView, index: number): string => {
  if (view.kind === 'link') return String(index)
  return view.kind === 'button' ? view.customId : JSON.stringify([view.customId, view.max, view.options.map((o) => o.value), view.initial])
}

const botOf = (message: Message): BotIdentity => ({ id: message.author_id, display_name: message.author?.display_name ?? 'Bot', avatar_url: message.author?.avatar_url })

/** Botões e listas de uma mensagem de bot. */
export function MessageComponents({ message, room, interactionId }: { message: Message; room: string; interactionId?: string }) {
  const rows = useMemo(() => componentRows(message.components), [message.components])
  if (rows.length === 0) return null
  const target: Target = { room, messageId: message.id, bot: botOf(message), interactionId }
  return (
    <View style={styles.rows}>
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((view, j) => (
            <Component key={viewKey(view, j)} view={view} target={target} />
          ))}
        </View>
      ))}
      <ComponentErrors messageId={message.id} />
    </View>
  )
}

const styles = StyleSheet.create({
  rows: { marginTop: spacing.sm, gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.textDanger, fontSize: fontSize.xs }
})
