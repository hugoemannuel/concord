import { useState, type ReactNode } from 'react'
import { MembersSheet } from '../../servers/components/MembersSheet'
import { useKnownNicknames } from '../../servers/hooks/useServerNicknames'
import { useServersStore } from '../../servers/store/serversStore'
import { IconButton } from '../../../shared/ui/IconButton'
import { SwipeAction } from '../../../shared/ui/SwipeAction'
import { PinnedMessageBar } from '../../pins/components/PinnedMessageBar'
import { PinnedMessagesSheet } from '../../pins/components/PinnedMessagesSheet'
import { useChannelPins } from '../../pins/hooks/useChannelPins'
import { SearchSheet } from '../../search/components/SearchSheet'
import type { SearchScope } from '../../search/api/search'
import { useConversationTop } from '../hooks/useConversationTop'
import { usePeerNameStyle } from '../hooks/usePeerNameStyle'
import { ChannelHeader } from './ChannelHeader'
import { ChannelOptionsSheet } from './ChannelOptionsSheet'
import { PluginsOption } from '../../plugins/components/channel/PluginsOption'
import { PluginsSheet } from '../../plugins/components/channel/PluginsSheet'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'

interface ChatTopProps {
  kind: 'channel' | 'conversation'
  id: string
  title: string
  prefix: string
  serverId?: string
  onBack: () => void
  onPressName?: () => void
  onCall?: () => void
  onOpenProfile?: (userId: string) => void
  /** Resultado da busca em outro canal do servidor: abre o canal. */
  onOpenChannel?: OpenChannel
  /** O relógio das mensagens temporárias (botão na conversa, selo no canal). */
  clock: ReactNode
  /** Posso desafixar (fixar mensagens no canal). */
  canPin: boolean
  jumpTo: (messageId: string) => void
  /** Botões a mais no cabeçalho (os detalhes do grupo). */
  tools?: ReactNode
  /** O chat é de um tópico: de onde ele saiu e as opções dele em "Mais opções". */
  topic?: TopicTop
}

/** O que o tópico muda no topo do chat. */
export interface TopicTop {
  subtitle?: string
  options: (close: () => void) => ReactNode
}

/** Abrir outro canal do servidor; `parentId`: é um tópico desse canal. */
export type OpenChannel = (channelId: string, name: string, parentId?: string | null) => void

type Panel = 'search' | 'pins' | 'members' | 'options' | 'plugins' | null

/** Onde a lupa busca: o servidor do canal ou a conversa (canal sem servidor não busca). */
export function searchScopeOf(kind: 'channel' | 'conversation', id: string, serverId?: string): SearchScope | null {
  if (kind === 'conversation') return { kind: 'conversation', id }
  return serverId ? { kind: 'server', id: serverId } : null
}

/** Só canal e tópico têm "Mais opções". */
function optionsLabelOf(kind: 'channel' | 'conversation', topic?: TopicTop): string | null {
  if (kind !== 'channel') return null
  return topic ? 'Mais opções do tópico' : 'Mais opções do canal'
}

/** Os botões extras do cabeçalho: o relógio, a lupa e, no canal, o "Mais opções" (fixadas, notificações). */
function HeaderTools({ clock, tools, canSearch, optionsLabel, open }: { clock: ReactNode; tools?: ReactNode; canSearch: boolean; optionsLabel: string | null; open: (panel: Panel) => void }) {
  return (
    <>
      {clock}
      {tools}
      {canSearch ? <IconButton icon="search" label="Buscar mensagens" onPress={() => open('search')} /> : null}
      {optionsLabel ? <IconButton icon="ellipsis-vertical" label={optionsLabel} onPress={() => open('options')} /> : null}
    </>
  )
}

interface ServerPanelsProps {
  place: { serverId: string; channelId: string; channelName: string }
  panel: Panel
  open: (panel: Panel) => void
  prefix: string
  pinCount: number
  topic?: TopicTop
  onOpenProfile?: (userId: string) => void
}

/** As folhas que só existem num canal de servidor: mais opções, plugins e membros. */
function ServerPanels({ place, panel, open, prefix, pinCount, topic, onOpenProfile }: ServerPanelsProps) {
  const close = () => open(null)
  if (panel === 'plugins') return <PluginsSheet place={place} onClose={close} />
  if (panel === 'members') {
    return (
      <MembersSheet
        serverId={place.serverId}
        onClose={close}
        onOpenProfile={(userId) => {
          close()
          onOpenProfile?.(userId)
        }}
      />
    )
  }
  if (panel !== 'options') return null
  return (
    <ChannelOptionsSheet
      title={`${prefix}${place.channelName}`}
      pinCount={pinCount}
      onClose={close}
      onOpenPins={() => open('pins')}
      onOpenNotifications={() => {
        close()
        useNotifySettingsStore.getState().openModal({ serverId: place.serverId, channelId: place.channelId, name: place.channelName, kind: topic ? 'topic' : undefined })
      }}
    >
      <PluginsOption serverId={place.serverId} onPress={() => open('plugins')} />
      {topic?.options(close)}
    </ChannelOptionsSheet>
  )
}

/** Topo do chat: cabeçalho com busca, fixadas e membros, a barra da última fixada e as folhas que esses botões abrem. */
export function ChatTop({ kind, id, title, prefix, serverId, onBack, onPressName, onCall, onOpenProfile, onOpenChannel, clock, canPin, jumpTo, tools, topic }: ChatTopProps) {
  const [panel, setPanel] = useState<Panel>(null)
  const channelServer = kind === 'channel' ? serverId : undefined
  const { pins, loaded, unpin } = useChannelPins(kind === 'channel' ? id : null)
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === channelServer)?.name)
  const nicknames = useKnownNicknames(channelServer)
  const conversation = useConversationTop(kind === 'conversation' ? id : null, title)
  const nameLook = usePeerNameStyle(kind === 'conversation' ? id : null)
  const scope = searchScopeOf(kind, id, channelServer)
  const close = () => setPanel(null)
  const openMembers = channelServer ? () => setPanel('members') : undefined
  // Quem está aqui: os membros do canal ou do grupo, ou o perfil da pessoa. Na mensagem, esse lado já é responder.
  const openPeople = onPressName ?? openMembers
  const jump = (messageId: string) => {
    close()
    jumpTo(messageId)
  }
  return (
    <>
      <SwipeAction direction="left" icon="people" enabled={Boolean(openPeople)} onTrigger={() => openPeople?.()} testID="topo-lateral">
        <ChannelHeader
          name={title}
          nameLook={nameLook}
          prefix={prefix}
          avatar={conversation.avatar}
          subtitle={topic?.subtitle ?? conversation.subtitle}
          onBack={onBack}
          onPressName={openPeople}
          onCall={onCall}
          onOpenMembers={openMembers}
          extra={<HeaderTools clock={clock} tools={tools} canSearch={scope !== null} optionsLabel={optionsLabelOf(kind, topic)} open={setPanel} />}
        />
      </SwipeAction>
      <PinnedMessageBar pins={pins} nicknames={nicknames} onJump={jumpTo} onOpenList={() => setPanel('pins')} />
      {panel === 'search' && scope ? (
        <SearchSheet scope={scope} name={serverName ?? title} room={`${kind}:${id}`} onClose={close} onOpenChannel={(...target) => onOpenChannel?.(...target)} />
      ) : null}
      {panel === 'pins' ? <PinnedMessagesSheet pins={pins} nicknames={nicknames} loaded={loaded} canUnpin={canPin} onJump={jump} onUnpin={(messageId) => void unpin(messageId)} onClose={close} /> : null}
      {channelServer ? (
        <ServerPanels place={{ serverId: channelServer, channelId: id, channelName: title }} panel={panel} open={setPanel} prefix={prefix} pinCount={pins.length} topic={topic} onOpenProfile={onOpenProfile} />
      ) : null}
    </>
  )
}
