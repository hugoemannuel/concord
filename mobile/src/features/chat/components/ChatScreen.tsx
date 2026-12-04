import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors } from '../../../shared/theme/tokens'
import { MembersSheet } from '../../servers/components/MembersSheet'
import { useChatActions } from '../hooks/useChatActions'
import { useRoomMessages, type ChatTarget } from '../hooks/useRoomMessages'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useUnreadStore } from '../store/unreadStore'
import { ChannelHeader } from './ChannelHeader'
import { Composer } from './Composer'
import { MessageActionsLayer } from './MessageActionsLayer'
import { MessageList } from './MessageList'
import { MessageRowContext } from './messageRowContext'
import { MessageTextContext } from './markdown/messageTextContext'
import { TypingIndicator } from './TypingIndicator'
import { useViewOnceAllowed } from '../../viewOnce/hooks/useViewOnceAllowed'
import { ChannelDisappearingMark } from '../../disappearing/components/ChannelDisappearingMark'
import { DisappearingBanner } from '../../disappearing/components/DisappearingBanner'
import { DisappearingButton } from '../../disappearing/components/DisappearingButton'
import { useHideExpired } from '../../disappearing/hooks/useHideExpired'
import { useRoomDisappearing } from '../../disappearing/hooks/useRoomDisappearing'

export type ChatVariant = 'channel' | 'dm' | 'group'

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
  /** Liga para a outra pessoa (só aparece na DM 1 a 1). */
  onCall?: () => void
  onBack: () => void
}

const NO_PERMISSION = 'Você não tem permissão para enviar mensagens neste canal.'

const PRESENTATION: Record<ChatVariant, { prefix: string; label: (title: string) => string; target: ChatTarget['kind'] }> = {
  channel: { prefix: '#', label: (t) => `Mensagem para #${t}`, target: 'channel' },
  dm: { prefix: '@', label: (t) => `Mensagem para @${t}`, target: 'conversation' },
  group: { prefix: '', label: () => 'Mensagem para o grupo', target: 'conversation' }
}

/** Chat em tela cheia de um canal de texto, de uma DM ou de um grupo: cabeçalho, histórico e campo de envio. */
export function ChatScreen({ variant, id, title, serverId, peerId, onOpenProfile, onCall, onBack }: ChatScreenProps) {
  const { prefix, label, target } = PRESENTATION[variant]

  // Chat aberto: as mensagens dele não contam como não lidas, e abrir zera o que já havia.
  useEffect(() => {
    useActiveRoomStore.getState().setActive({ kind: target, id })
    if (target === 'channel') useUnreadStore.getState().clearChannel(id, serverId)
    else useConversationsStore.getState().markRead(id)
    return () => useActiveRoomStore.getState().setActive(null)
  }, [target, id, serverId])

  const { messages, status, hasMore, loadMore, send, retry, patchMessage, dropMessage } = useRoomMessages({ kind: target, id })
  const { meId, permissions, actions, listRef, rowActions, textInfo, typingNames, composer } = useChatActions({ target: { kind: target, id }, serverId, messages, send, patchMessage, dropMessage })
  // O layout do app tem paddingTop (área segura): o KeyboardAvoidingView mede a posição relativa ao pai
  // e não a conta, então sem este deslocamento o campo de envio ficava atrás do teclado.
  const { top } = useSafeAreaInsets()
  // Membros do servidor (canal de servidor): o ícone no canto do cabeçalho abre a lista.
  const [membersOpen, setMembersOpen] = useState(false)
  const membersServer = variant === 'channel' ? serverId : undefined
  const room = `${target}:${id}`
  const viewOnceAllowed = useViewOnceAllowed(room, serverId)
  const disappearing = useRoomDisappearing(room, serverId)
  // O servidor apaga as vencidas no próximo ciclo; aqui elas somem na hora.
  const visibleMessages = useHideExpired(messages)
  const clock = target === 'conversation' ? <DisappearingButton conversationId={id} current={disappearing} /> : <ChannelDisappearingMark seconds={disappearing} />
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={top}
    >
      <ChannelHeader name={title} prefix={prefix} onBack={onBack} onPressName={peerId && onOpenProfile ? () => onOpenProfile(peerId) : undefined}
        onCall={variant === 'dm' ? onCall : undefined}
        onOpenMembers={membersServer ? () => setMembersOpen(true) : undefined}
        extra={clock}
      />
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
            maestro={target === 'channel' ? { room: `channel:${id}`, serverId: serverId ?? null } : undefined}
          />
        </MessageTextContext.Provider>
      </MessageRowContext.Provider>
      {membersOpen && membersServer ? (
        <MembersSheet
          serverId={membersServer}
          onClose={() => setMembersOpen(false)}
          onOpenProfile={(userId) => {
            setMembersOpen(false)
            onOpenProfile?.(userId)
          }}
        />
      ) : null}
      <TypingIndicator names={typingNames} />
      <DisappearingBanner seconds={disappearing} />
      <Composer
        label={label(title)}
        room={`${target}:${id}`}
        serverId={serverId}
        forbiddenNotice={variant === 'channel' ? NO_PERMISSION : undefined}
        viewOnceAllowed={viewOnceAllowed}
        {...composer}
      />
      <MessageActionsLayer actions={actions} meId={meId} permissions={permissions} />
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary }
})
