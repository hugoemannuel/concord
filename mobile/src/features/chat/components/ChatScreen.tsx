import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors } from '../../../shared/theme/tokens'
import { useActiveRoom } from '../hooks/useActiveRoom'
import { useChatActions } from '../hooks/useChatActions'
import { useRoomMessages, type ChatTarget } from '../hooks/useRoomMessages'
import { CommandGate } from '../../botMessages/components/CommandGate'
import { RulesGate } from '../../boasvindas/components/RulesGate'
import { TopicsButton } from '../../topics/components/TopicsButton'
import { ChatTop, type OpenChannel, type TopicTop } from './ChatTop'
import { useSearchJump } from '../../search/hooks/useSearchJump'
import { Composer } from './Composer'
import { useSuperBursts } from '../hooks/useSuperBursts'
import { SuperReactionBursts } from './SuperReactionBursts'
import { MessageActionsLayer } from './MessageActionsLayer'
import { MessageList } from './MessageList'
import { ServerBackdrop } from '../../serverprofile/components/ServerBackdrop'
import { MessageRowContext } from './messageRowContext'
import { MessageTextContext } from './markdown/messageTextContext'
import { TypingIndicator } from './TypingIndicator'
import { useViewOnceAllowed } from '../../viewOnce/hooks/useViewOnceAllowed'
import { ChannelDisappearingMark } from '../../disappearing/components/ChannelDisappearingMark'
import { DisappearingBanner } from '../../disappearing/components/DisappearingBanner'
import { DisappearingButton } from '../../disappearing/components/DisappearingButton'
import { useHideExpired } from '../../disappearing/hooks/useHideExpired'
import { useRoomDisappearing } from '../../disappearing/hooks/useRoomDisappearing'

export type ChatVariant = 'channel' | 'topic' | 'dm' | 'group'

export interface ChatScreenProps {
  variant: ChatVariant
  /** Id do canal ou da conversa. */
  id: string
  /** Nome do canal, da pessoa ou do grupo. */
  title: string
  /** Servidor do canal (para descontar a não lida do servidor ao abrir). */
  serverId?: string
  /** Só na DM 1 a 1: a outra pessoa (o nome do cabeçalho abre o perfil dela). */
  peerId?: string
  onOpenProfile?: (userId: string) => void
  /** Liga para a outra pessoa ou para o grupo (canal não liga). */
  onCall?: () => void
  /** Resultado da busca em outro canal do servidor: abre esse canal (ou tópico). */
  onOpenChannel?: OpenChannel
  onBack: () => void
  /** Botões a mais no cabeçalho (no grupo, os detalhes). */
  headerTools?: ReactNode
  /** Faixa embaixo do cabeçalho (no grupo, a chamada em andamento). */
  banner?: ReactNode
  /** Só no tópico: o que muda no topo e em volta do campo de envio. */
  topic?: TopicTop & { notice?: ReactNode; readOnly?: boolean }
}

const FORBIDDEN: Partial<Record<ChatVariant, string>> = {
  channel: 'Você não tem permissão para enviar mensagens neste canal.',
  topic: 'Você não tem permissão para enviar mensagens neste tópico.'
}

const PRESENTATION: Record<ChatVariant, { prefix: string; label: (title: string) => string; target: ChatTarget['kind'] }> = {
  channel: { prefix: '#', label: (t) => `Mensagem para #${t}`, target: 'channel' },
  topic: { prefix: '', label: (t) => `Mensagem em ${t}`, target: 'channel' },
  dm: { prefix: '@', label: (t) => `Mensagem para @${t}`, target: 'conversation' },
  group: { prefix: '', label: () => 'Mensagem para o grupo', target: 'conversation' }
}

/** Chat em tela cheia de um canal de texto, de um tópico, de uma DM ou de um grupo: cabeçalho, histórico e campo de envio. */
export function ChatScreen({ variant, id, title, serverId, peerId, onOpenProfile, onCall, onOpenChannel, onBack, headerTools, banner, topic }: ChatScreenProps) {
  const { prefix, label, target } = PRESENTATION[variant]

  useActiveRoom(target, id, serverId)
  const { messages, status, hasMore, loadMore, send, retry, patchMessage, dropMessage } = useRoomMessages({ kind: target, id })
  const { meId, permissions, actions, listRef, rowActions, textInfo, typing, composer } = useChatActions({ target: { kind: target, id }, serverId, messages, send, patchMessage, dropMessage })
  useSuperBursts({ kind: target, id }, messages)
  // O layout do app tem paddingTop (área segura): o KeyboardAvoidingView mede a posição relativa ao pai
  // e não a conta, então sem este deslocamento o campo de envio ficava atrás do teclado.
  const { top } = useSafeAreaInsets()
  const room = `${target}:${id}`
  const viewOnceAllowed = useViewOnceAllowed(room, serverId)
  const disappearing = useRoomDisappearing(room, serverId)
  // O servidor apaga as vencidas no próximo ciclo; aqui elas somem na hora.
  const visibleMessages = useHideExpired(messages)
  // Resultado da busca que pediu esta sala: pula até a mensagem quando ela carrega.
  useSearchJump(room, status === 'ready', rowActions.jumpTo)
  const clock = target === 'conversation' ? <DisappearingButton conversationId={id} current={disappearing} /> : <ChannelDisappearingMark seconds={disappearing} />
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={top}
    >
      <ServerBackdrop serverId={serverId} />
      <ChatTop
        kind={target}
        id={id}
        title={title}
        prefix={prefix}
        serverId={serverId}
        onBack={onBack}
        onPressName={peerId && onOpenProfile ? () => onOpenProfile(peerId) : undefined}
        onCall={target === 'conversation' ? onCall : undefined}
        onOpenProfile={onOpenProfile}
        onOpenChannel={onOpenChannel}
        clock={clock}
        canPin={permissions.canPin}
        jumpTo={rowActions.jumpTo}
        tools={variant === 'channel' ? <TopicsButton serverId={serverId} channelId={id} canCreate={permissions.canCreateTopic} /> : headerTools}
        topic={topic}
      />
      {banner}
      <MessageRowContext.Provider value={rowActions}>
        <MessageTextContext.Provider value={textInfo}>
          <MessageList
            listRef={listRef}
            messages={visibleMessages}
            status={status}
            hasMore={hasMore}
            onLoadMore={() => void loadMore()}
            onRetry={() => void retry()}
            onOpenProfile={onOpenProfile}
            tail={{ room, serverId: serverId ?? null }}
          />
        </MessageTextContext.Provider>
      </MessageRowContext.Provider>
      <TypingIndicator names={typing.names} style={typing.style} />
      <DisappearingBanner seconds={disappearing} />
      <RulesGate serverId={serverId}>
        {topic?.notice}
        {topic?.readOnly ? null : (
          <CommandGate room={room} serverId={serverId} replying={composer.context ? `${composer.context.kind}:${composer.context.messageId}` : undefined}>
            <Composer label={label(title)} room={room} serverId={serverId} forbiddenNotice={FORBIDDEN[variant]} viewOnceAllowed={viewOnceAllowed} {...composer} />
          </CommandGate>
        )}
      </RulesGate>
      <SuperReactionBursts />
      <MessageActionsLayer actions={actions} meId={meId} permissions={permissions} serverId={target === 'channel' ? serverId : undefined} />
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary }
})
